import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { verifyEmail } from '../../api/http/auth';
import { claimGuestData } from '../../features/session/memberData';
import { useSession } from '../../features/session/sessionContext';
import { useLinkToken } from '../../hooks/useLinkToken';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button, Field, Input } from '../../ui';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

/**
 * The link from the sign-up email. Confirming takes the password too, so someone who signed up
 * with another person's address can't have them activate it. Opening the page sends nothing.
 */
const VerifyEmail = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('verify.title'));
  useNoIndex();
  const token = useLinkToken();
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!password) return setError(['errors.passwordRequired']);
    setBusy(true);
    try {
      const user = await verifyEmail({ token, password });
      // Only a new account takes what was saved before signing up: never an ordinary sign-in.
      claimGuestData(user);
      await refresh();
      navigate('/profile/edit?welcome=1', { replace: true });
    } catch (failure) {
      setBusy(false);
      setError(authError(failure));
    }
    return undefined;
  };

  if (!token) {
    return (
      <AuthLayout heading={t('verify.heading')}>
        <p className={styles.notice}>{t('verify.noToken')}</p>
        <p className={styles.switch}><Link to="/login">{t('verify.resendLink')}</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout heading={t('verify.heading')} intro={t('verify.intro')}>
      <form noValidate onSubmit={submit} className={styles.form}>
        <Field label={t('verify.password')} error={error && t(...error)}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
        </Field>
        <Button type="submit" size="lg" fullWidth loading={busy}>{t('verify.submit')}</Button>
      </form>
    </AuthLayout>
  );
};

export default VerifyEmail;
