import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { confirmEmailChange } from '../../api/http/account';
import { useSession } from '../../features/session/sessionContext';
import { useLinkToken } from '../../hooks/useLinkToken';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button, Field, Input } from '../../ui';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

/**
 * The link sent to a new address. It may open in another browser, so it needs no session, but
 * it needs the password: a forwarded email alone mustn't move the account.
 */
const ConfirmEmailChange = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('confirmChange.title'));
  useNoIndex();
  const token = useLinkToken();
  const { refresh } = useSession();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!password) return setError(['errors.passwordRequired']);
    setBusy(true);
    try {
      await confirmEmailChange({ token, password });
      setDone(true);
      // Every session ended, this browser's too.
      refresh();
    } catch (failure) {
      setError(authError(failure));
    }
    setBusy(false);
    return undefined;
  };

  if (done) {
    return (
      <AuthLayout heading={t('confirmChange.doneHeading')}>
        <p className={styles.notice} role="status">{t('confirmChange.done')}</p>
        <Button as={Link} to="/login" size="lg" fullWidth>{t('confirmChange.signIn')}</Button>
      </AuthLayout>
    );
  }
  if (!token) {
    return (
      <AuthLayout heading={t('confirmChange.heading')}>
        <p className={styles.notice}>{t('confirmChange.noToken')}</p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout heading={t('confirmChange.heading')} intro={t('confirmChange.intro')}>
      <form noValidate onSubmit={submit} className={styles.form}>
        <Field label={t('confirmChange.password')} error={error && t(...error)}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
        </Field>
        <Button type="submit" size="lg" fullWidth loading={busy}>{t('confirmChange.submit')}</Button>
      </form>
    </AuthLayout>
  );
};

export default ConfirmEmailChange;
