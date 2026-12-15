import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MIN_PASSWORD_LENGTH } from '@aupair/shared/validation';
import { resetPassword } from '../../api/http/auth';
import { useLinkToken } from '../../hooks/useLinkToken';
import { useNoIndex } from '../../hooks/useNoIndex';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button, Field, Input } from '../../ui';
import { authError } from './authErrors';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

/** The link from the reset email. Every device is signed out; then the member signs in. */
const ResetPassword = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('reset.title'));
  useNoIndex();
  const token = useLinkToken();
  const navigate = useNavigate();
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    if (values.password.length < MIN_PASSWORD_LENGTH) return setErrors({ password: ['errors.passwordLength'] });
    if (values.confirm !== values.password) return setErrors({ confirm: ['errors.passwordMatch'] });
    setBusy(true);
    try {
      await resetPassword({ token, password: values.password });
      navigate('/login', { replace: true, state: { notice: 'reset.done' } });
    } catch (failure) {
      setBusy(false);
      setErrors({ form: failure?.code === 'invalid' ? ['errors.passwordLength'] : authError(failure) });
    }
    return undefined;
  };

  if (!token) {
    return (
      <AuthLayout heading={t('reset.heading')}>
        <p className={styles.notice}>{t('reset.noToken')}</p>
        <p className={styles.switch}><Link to="/forgot-password">{t('reset.newLink')}</Link></p>
      </AuthLayout>
    );
  }

  const show = (key) => errors[key] && t(...errors[key]);
  return (
    <AuthLayout heading={t('reset.heading')} intro={t('reset.intro')}>
      <form noValidate onSubmit={submit} className={styles.form}>
        <Field label={t('reset.password')} hint={t('register.passwordHint', { min: MIN_PASSWORD_LENGTH })} error={show('password')}>
          <Input type="password" name="password" autoComplete="new-password" value={values.password} onChange={change} />
        </Field>
        <Field label={t('reset.confirm')} error={show('confirm')}>
          <Input type="password" name="confirm" autoComplete="new-password" value={values.confirm} onChange={change} />
        </Field>
        {errors.form && (
          <p className={styles.roleError} role="alert">
            {show('form')} {errors.form[0] === 'errors.invalidLink' && <Link to="/forgot-password">{t('reset.newLink')}</Link>}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={busy}>{t('reset.submit')}</Button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
