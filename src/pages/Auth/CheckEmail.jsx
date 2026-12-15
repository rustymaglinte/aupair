import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { resendVerification } from '../../api/http/auth';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button } from '../../ui';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

// Seconds before the link can be sent again: the first may simply not have arrived yet.
const COOLDOWN = 60;

/** After sign-up. The email comes in router state, never in the address, where it would be logged and shared. */
const CheckEmail = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('checkEmail.title'));
  useNoIndex();
  const email = useLocation().state?.email;
  const [wait, setWait] = useState(COOLDOWN);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setWait(COOLDOWN);
    setResult(null);
    try {
      await resendVerification(email);
      setResult({ ok: true, message: ['checkEmail.resent'] });
    } catch (error) {
      setResult({ ok: false, message: authError(error) });
    }
  };

  return (
    <AuthLayout heading={t('checkEmail.heading')} intro={email ? t('checkEmail.intro', { email }) : t('checkEmail.introNoEmail')}>
      <p className={styles.notice}>{t('checkEmail.spam')}</p>
      {email && (
        <Button variant="secondary" fullWidth disabled={wait > 0} onClick={resend}>
          {wait > 0 ? t('checkEmail.resendIn', { seconds: wait }) : t('checkEmail.resend')}
        </Button>
      )}
      {result && <p className={result.ok ? styles.done : styles.roleError} role={result.ok ? 'status' : 'alert'}>{t(...result.message)}</p>}
      <p className={styles.switch}><Link to="/login">{t('checkEmail.signIn')}</Link></p>
    </AuthLayout>
  );
};

export default CheckEmail;
