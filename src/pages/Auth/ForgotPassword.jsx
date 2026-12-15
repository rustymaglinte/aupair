import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { forgotPassword } from '../../api/http/auth';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button, Field, Input } from '../../ui';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

/** Always the same answer, account or not: a different one would tell anyone who is a member. */
const ForgotPassword = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('forgot.title'));
  useNoIndex();
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim()) return setError(['errors.emailRequired']);
    setBusy(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (failure) {
      setError(failure?.status === 400 ? ['errors.emailInvalid'] : authError(failure));
    }
    setBusy(false);
    return undefined;
  };

  return (
    <AuthLayout heading={t('forgot.heading')} intro={sent ? undefined : t('forgot.intro')}>
      {sent ? (
        <p className={styles.notice} role="status">{t('forgot.sent')}</p>
      ) : (
        <form noValidate onSubmit={submit} className={styles.form}>
          <Field label={t('forgot.email')} error={error && t(...error)}>
            <Input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} />
          </Field>
          <Button type="submit" size="lg" fullWidth loading={busy}>{t('forgot.submit')}</Button>
        </form>
      )}
      <p className={styles.switch}><Link to="/login">{t('forgot.backToLogin')}</Link></p>
    </AuthLayout>
  );
};

export default ForgotPassword;
