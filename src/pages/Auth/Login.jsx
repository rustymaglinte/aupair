import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import { validateLogin } from '../../utils/validation';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

const Login = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('login.title'), t('login.metaDescription'));

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setSubmitted(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    // TODO: call the auth API here once a backend exists.
    setSubmitted(Object.keys(found).length === 0);
  };

  const errorText = (key) => (errors[key] ? t(errors[key]) : undefined);

  return (
    <AuthLayout heading={t('login.heading')} intro={t('login.intro')}>
      {submitted && <div role="status" className={styles.notice}>{t('notAvailable')}</div>}
      <form noValidate onSubmit={handleSubmit} className={styles.form}>
        <Field label={t('login.email')} error={errorText('email')}>
          <Input type="email" name="email" autoComplete="email" value={values.email} onChange={handleChange} />
        </Field>
        <Field label={t('login.password')} error={errorText('password')}>
          <Input type="password" name="password" autoComplete="current-password" value={values.password} onChange={handleChange} />
        </Field>
        <Button type="submit" size="lg" fullWidth>{t('login.submit')}</Button>
      </form>
      <p className={styles.switch}>
        {t('login.noAccount')} <Link to="/register">{t('login.register')}</Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
