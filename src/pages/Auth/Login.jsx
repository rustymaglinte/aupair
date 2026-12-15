import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import { validateLogin } from '@aupair/shared/validation';
import { safeNext, useSession } from '../../features/session/sessionContext';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

const Login = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('login.title'), t('login.metaDescription'));

  const { user, signIn } = useSession();
  const navigate = useNavigate();
  // Set by the screens that end here (a new password): only keys this page knows.
  const notice = useLocation().state?.notice === 'reset.done' ? 'reset.done' : null;
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await signIn(values);
      navigate(next, { replace: true });
    } catch (err) {
      setBusy(false);
      // One message whatever the reason: a different one would tell anyone who is a member.
      if (err?.status === 401) setErrors({ form: ['errors.wrongLogin'] });
      else setErrors({ form: authError(err) });
    }
  };

  // Already signed in: go straight on.
  if (user && !busy) return <Navigate to={next} replace />;

  const errorText = (key) => {
    const error = errors[key];
    if (!error) return undefined;
    return Array.isArray(error) ? t(...error) : t(error);
  };

  return (
    <AuthLayout heading={t('login.heading')} intro={t('login.intro')}>
      {notice && <p className={styles.notice} role="status">{t(notice)}</p>}
      <form noValidate onSubmit={handleSubmit} className={styles.form}>
        <Field label={t('login.email')} error={errorText('email')}>
          <Input type="email" name="email" autoComplete="email" value={values.email} onChange={handleChange} />
        </Field>
        <Field label={t('login.password')} error={errorText('password')}>
          <Input type="password" name="password" autoComplete="current-password" value={values.password} onChange={handleChange} />
        </Field>
        {errors.form && <p className={styles.roleError} role="alert">{errorText('form')}</p>}
        <Button type="submit" size="lg" fullWidth loading={busy}>{t('login.submit')}</Button>
      </form>
      <p className={styles.helpLinks}>
        <Link to="/forgot-password">{t('login.forgot')}</Link>
        <Link to="/check-email" state={values.email.trim() ? { email: values.email.trim() } : undefined}>{t('login.resend')}</Link>
      </p>
      <p className={styles.switch}>
        {t('login.noAccount')} <Link to={params.get('next') ? `/register?next=${encodeURIComponent(next)}` : '/register'}>{t('login.register')}</Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
