import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MIN_PASSWORD_LENGTH } from '@aupair/shared/validation';
import { changePassword, deleteAccount, exportData, requestEmailChange } from '../../api/account';
import { announce } from '../../api/auth';
import { getMyProfile, unpublishProfile } from '../../api/myProfile';
import { getBlocks, unblockConversation } from '../../api/safety';
import PageHeader from '../../components/PageHeader';
import LoadError from '../../components/LoadError';
import { useSession } from '../../features/session/sessionContext';
import { useApi } from '../../hooks/useApi';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { authError } from '../Auth/authErrors';
import { Button, Card, Field, Input, Modal, Skeleton, useToast } from '../../ui';
import styles from './Settings.module.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An error for a form: a key with its values. 409 means another account signed in meanwhile. */
function failed(error, refresh) {
  if (error?.status === 409) {
    refresh();
    return ['settings:errors.accountChanged'];
  }
  const [key, values] = authError(error);
  return [`auth:${key}`, values];
}

const Section = ({ title, intro, children, danger }) => (
  <Card as="section" padding="lg" className={danger ? styles.danger : undefined} aria-label={title}>
    <h2 className={styles.heading}>{title}</h2>
    {intro && <p className={styles.intro}>{intro}</p>}
    {children}
  </Card>
);

/** A small form whose `submit(values)` may throw: its error shows under the form. */
function useForm(initial, submit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors({});
    setDone(null);
  };
  const onSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await submit(values, { setErrors, setValues });
      if (result) setDone(result);
    } finally {
      setBusy(false);
    }
  };
  return { values, errors, setErrors, busy, done, change, onSubmit };
}

const Names = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, updateUser, refresh } = useSession();
  const form = useForm({ firstName: user.firstName, lastName: user.lastName }, async (values, { setErrors }) => {
    if (!values.firstName.trim()) return setErrors({ firstName: ['settings:errors.name'] });
    if (!values.lastName.trim()) return setErrors({ lastName: ['settings:errors.name'] });
    try {
      await updateUser({ firstName: values.firstName.trim(), lastName: values.lastName.trim() });
      return 'settings:names.saved';
    } catch (error) {
      if (error?.status === 400) return setErrors({ [error.fields?.[0] ?? 'firstName']: ['settings:errors.name'] });
      return setErrors({ form: failed(error, refresh) });
    }
  });
  const show = (name) => form.errors[name] && t(...form.errors[name]);
  return (
    <Section title={t('names.heading')}>
      <form noValidate onSubmit={form.onSubmit} className={styles.form}>
        <div className={styles.row}>
          <Field label={t('names.firstName')} error={show('firstName')}>
            <Input name="firstName" autoComplete="given-name" value={form.values.firstName} onChange={form.change} />
          </Field>
          <Field label={t('names.lastName')} error={show('lastName')}>
            <Input name="lastName" autoComplete="family-name" value={form.values.lastName} onChange={form.change} />
          </Field>
        </div>
        <Outcome form={form} />
        <Button type="submit" loading={form.busy}>{t('names.submit')}</Button>
      </form>
    </Section>
  );
};

/** What a form says after submitting: done (polite), or an error not tied to one field. */
const Outcome = ({ form }) => {
  const { t } = useTranslation(['settings', 'auth']);
  if (form.errors.form) return <p className={styles.error} role="alert">{t(...form.errors.form)}</p>;
  if (form.done) return <p className={styles.done} role="status">{typeof form.done === 'string' ? t(form.done) : t(...form.done)}</p>;
  return null;
};

const PasswordField = ({ form, name = 'password', label }) => {
  const { t } = useTranslation(['settings', 'auth']);
  return (
    <Field label={label ?? t('passwordLabel')} error={form.errors[name] && t(...form.errors[name])}>
      <Input type="password" name={name} autoComplete={name === 'password' ? 'current-password' : 'new-password'} value={form.values[name]} onChange={form.change} />
    </Field>
  );
};

/** Wrong password: under the field. Anything else: under the form. */
const passwordOrForm = (error, refresh) => (error?.code === 'wrong_password' ? { password: failed(error, refresh) } : { form: failed(error, refresh) });

const Password = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, refresh } = useSession();
  const form = useForm({ password: '', newPassword: '', confirm: '' }, async (values, { setErrors, setValues }) => {
    if (!values.password) return setErrors({ password: ['settings:errors.required'] });
    if (values.newPassword.length < MIN_PASSWORD_LENGTH) return setErrors({ newPassword: ['settings:errors.passwordLength', { min: MIN_PASSWORD_LENGTH }] });
    if (values.confirm !== values.newPassword) return setErrors({ confirm: ['settings:errors.passwordMatch'] });
    try {
      await changePassword({ password: values.password, newPassword: values.newPassword }, { userId: user.id });
      setValues({ password: '', newPassword: '', confirm: '' });
      return 'settings:password.saved';
    } catch (error) {
      if (error?.code === 'invalid') return setErrors({ newPassword: ['settings:errors.passwordLength', { min: MIN_PASSWORD_LENGTH }] });
      return setErrors(passwordOrForm(error, refresh));
    }
  });
  return (
    <Section title={t('password.heading')} intro={t('password.intro')}>
      <form noValidate onSubmit={form.onSubmit} className={styles.form}>
        <PasswordField form={form} />
        <PasswordField form={form} name="newPassword" label={t('password.newPassword')} />
        <PasswordField form={form} name="confirm" label={t('password.confirm')} />
        <Outcome form={form} />
        <Button type="submit" loading={form.busy}>{t('password.submit')}</Button>
      </form>
    </Section>
  );
};

const Email = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, refresh } = useSession();
  const form = useForm({ password: '', newEmail: '' }, async (values, { setErrors, setValues }) => {
    const newEmail = values.newEmail.trim().toLowerCase();
    if (!EMAIL.test(newEmail)) return setErrors({ newEmail: ['settings:errors.emailInvalid'] });
    if (newEmail === user.email) return setErrors({ newEmail: ['settings:errors.sameEmail'] });
    if (!values.password) return setErrors({ password: ['settings:errors.required'] });
    try {
      await requestEmailChange({ password: values.password, newEmail }, { userId: user.id });
      setValues({ password: '', newEmail: '' });
      return ['settings:email.sent', { email: newEmail }];
    } catch (error) {
      if (error?.code === 'invalid') return setErrors({ newEmail: ['settings:errors.emailInvalid'] });
      return setErrors(passwordOrForm(error, refresh));
    }
  });
  return (
    <Section title={t('email.heading')} intro={t('email.current', { email: user.email })}>
      <form noValidate onSubmit={form.onSubmit} className={styles.form}>
        <Field label={t('email.newEmail')} error={form.errors.newEmail && t(...form.errors.newEmail)}>
          <Input type="email" name="newEmail" autoComplete="email" value={form.values.newEmail} onChange={form.change} />
        </Field>
        <PasswordField form={form} />
        <Outcome form={form} />
        <Button type="submit" loading={form.busy}>{t('email.submit')}</Button>
      </form>
    </Section>
  );
};

const Blocks = () => {
  const { t, i18n } = useTranslation(['settings', 'auth']);
  const { user, refresh } = useSession();
  const toast = useToast();
  const blocks = useApi((signal) => getBlocks({ signal }), [user.id]);
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const date = (at) => new Date(at).toLocaleDateString(i18n.resolvedLanguage === 'fil' ? 'fil-PH' : 'en-GB', { dateStyle: 'medium' });

  const unblock = async () => {
    setBusy(true);
    try {
      await unblockConversation(asking.conversationId, { userId: user.id });
      toast({ title: t('blocks.unblocked'), tone: 'success' });
      blocks.reload();
    } catch (error) {
      toast({ title: t(...failed(error, refresh)), tone: 'danger' });
    }
    setBusy(false);
    setAsking(null);
  };

  let body;
  if (blocks.error) body = <LoadError onRetry={blocks.reload} />;
  else if (!blocks.data) body = <Skeleton shape="rect" height="3rem" />;
  else if (!blocks.data.length) body = <p className={styles.muted}>{t('blocks.none')}</p>;
  else {
    body = (
      <ul className={styles.list}>
        {blocks.data.map((block) => (
          <li key={block.conversationId} className={styles.listItem}>
            <span>
              <strong>{block.name ?? t('blocks.formerMember')}</strong>
              <span className={styles.muted}>{t('blocks.since', { date: date(block.at) })}</span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => setAsking(block)}>{t('blocks.unblock')}</Button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Section title={t('blocks.heading')}>
      {body}
      <Modal
        open={Boolean(asking)}
        onOpenChange={(open) => { if (!open) setAsking(null); }}
        title={asking ? t('blocks.unblockTitle', { name: asking.name ?? t('blocks.formerMember') }) : ''}
        description={t('blocks.unblockText')}
        closeLabel={t('cancel')}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setAsking(null)}>{t('cancel')}</Button>
            <Button loading={busy} onClick={unblock}>{t('blocks.unblock')}</Button>
          </>
        )}
      />
    </Section>
  );
};

/** Saves `data` as a JSON file. */
function download(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'aupair-central-data.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const Export = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, refresh } = useSession();
  const form = useForm({ password: '' }, async (values, { setErrors, setValues }) => {
    if (!values.password) return setErrors({ password: ['settings:errors.required'] });
    try {
      download(await exportData({ password: values.password }, { userId: user.id }));
      setValues({ password: '' });
      return null;
    } catch (error) {
      return setErrors(passwordOrForm(error, refresh));
    }
  });
  return (
    <Section title={t('export.heading')} intro={t('export.intro')}>
      <form noValidate onSubmit={form.onSubmit} className={styles.form}>
        <PasswordField form={form} />
        <Outcome form={form} />
        <Button type="submit" variant="secondary" loading={form.busy}>{t('export.submit')}</Button>
      </form>
    </Section>
  );
};

const Unpublish = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, refresh } = useSession();
  const toast = useToast();
  const mine = useApi((signal) => getMyProfile({ signal }), [user.id]);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await unpublishProfile({ userId: user.id });
      toast({ title: t('unpublish.done'), tone: 'success' });
      mine.reload();
    } catch (error) {
      toast({ title: t(...failed(error, refresh)), tone: 'danger' });
    }
    setBusy(false);
    setAsking(false);
  };

  let body;
  if (mine.error) body = <LoadError onRetry={mine.reload} />;
  else if (!mine.data) body = <Skeleton shape="rect" height="2.5rem" />;
  else if (!mine.data.published) body = <p className={styles.muted}>{t('unpublish.notPublished')}</p>;
  else body = <Button variant="secondary" onClick={() => setAsking(true)}>{t('unpublish.submit')}</Button>;
  return (
    <Section title={t('unpublish.heading')} intro={t('unpublish.intro')}>
      {body}
      <Modal
        open={asking}
        onOpenChange={setAsking}
        title={t('unpublish.confirmTitle')}
        description={t('unpublish.intro')}
        closeLabel={t('cancel')}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>{t('cancel')}</Button>
            <Button loading={busy} onClick={confirm}>{t('unpublish.submit')}</Button>
          </>
        )}
      />
    </Section>
  );
};

const Delete = () => {
  const { t } = useTranslation(['settings', 'auth']);
  const { user, refresh, endSession } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm({ confirmEmail: '', password: '' }, async (values, { setErrors }) => {
    if (values.confirmEmail.trim().toLowerCase() !== user.email) return setErrors({ confirmEmail: ['settings:delete.mismatch'] });
    if (!values.password) return setErrors({ password: ['settings:errors.required'] });
    try {
      await deleteAccount({ password: values.password }, { userId: user.id });
    } catch (error) {
      return setErrors(passwordOrForm(error, refresh));
    }
    navigate('/', { replace: true });
    toast({ title: t('delete.done'), tone: 'success' });
    // Ended on purpose: account pages still on screen go home, not to sign in.
    endSession();
    announce();
    return null;
  });
  return (
    <Section title={t('delete.heading')} intro={t('delete.intro')} danger>
      <form noValidate onSubmit={form.onSubmit} className={styles.form}>
        <Field label={t('delete.typeEmail')} hint={user.email} error={form.errors.confirmEmail && t(...form.errors.confirmEmail)}>
          <Input type="email" name="confirmEmail" autoComplete="off" value={form.values.confirmEmail} onChange={form.change} />
        </Field>
        <PasswordField form={form} />
        <Outcome form={form} />
        <Button type="submit" variant="danger" loading={form.busy}>{t('delete.submit')}</Button>
      </form>
    </Section>
  );
};

/** The member's account: names, password, email, blocks, their data, hiding and deleting. */
const Settings = () => {
  const { t } = useTranslation('settings');
  usePageMeta(t('title'));
  useNoIndex();
  return (
    <>
      <PageHeader title={t('title')} intro={t('intro')} />
      <div className={`container ${styles.page}`}>
        <Names />
        <Password />
        <Email />
        <Blocks />
        <Export />
        <Unpublish />
        <Delete />
      </div>
    </>
  );
};

export default Settings;
