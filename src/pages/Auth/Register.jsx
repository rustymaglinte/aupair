import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPersonWalkingLuggage, faHouseChimneyUser } from '@fortawesome/free-solid-svg-icons';
import { Button, Field, Input } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import { MIN_PASSWORD_LENGTH, ROLES, validateRegister, validateRole } from '@aupair/shared/validation';
import { safeNext, useSession } from '../../features/session/sessionContext';
import AuthLayout from './AuthLayout';
import styles from './Auth.module.css';

const ROLE_ICONS = { aupair: faPersonWalkingLuggage, family: faHouseChimneyUser };
const TOTAL_STEPS = 2;

const Register = () => {
  const { t } = useTranslation('auth');
  usePageMeta(t('register.title'), t('register.metaDescription'));

  const { user, signUp } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  // ?role=aupair or ?role=family skips the role step.
  const [params] = useSearchParams();
  // New accounts go to the profile builder unless they were on their way somewhere.
  const next = safeNext(params.get('next'), '/profile/edit?welcome=1');
  const loginPath = params.get('next') ? `/login?next=${encodeURIComponent(safeNext(params.get('next')))}` : '/login';
  const urlRole = ROLES.includes(params.get('role')) ? params.get('role') : '';

  const [step, setStep] = useState(urlRole ? 2 : 1);
  const [values, setValues] = useState({
    role: urlRole, firstName: '', lastName: '', email: '', password: '', confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const stepRef = useRef(null);

  // Moving between steps replaces the form, so put focus on the step label
  // to tell keyboard and screen-reader users where they are.
  const goTo = (next) => {
    setStep(next);
    setErrors({});
    requestAnimationFrame(() => stepRef.current?.focus());
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  const handleContinue = (e) => {
    e.preventDefault();
    const found = validateRole(values);
    if (Object.keys(found).length) setErrors(found);
    else goTo(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await signUp(values);
      navigate(next, { replace: true });
    } catch (err) {
      setBusy(false);
      if (err?.status === 409) setErrors({ email: 'errors.emailTaken' });
      else setErrors({ form: 'errors.failed' });
    }
  };

  if (user && !busy) return <Navigate to={safeNext(params.get('next'))} replace />;

  const errorText = (key) => (errors[key] ? t(errors[key]) : undefined);

  return (
    <AuthLayout heading={t('register.heading')}>
      <p ref={stepRef} tabIndex={-1} className={styles.step}>
        {t('register.stepOf', { step, total: TOTAL_STEPS })}
      </p>
      <div className={styles.progress} aria-hidden="true">
        <span style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
      </div>

      {step === 1 ? (
        <form noValidate onSubmit={handleContinue} className={styles.form}>
          <fieldset
            className={styles.roles}
            aria-describedby={errors.role ? 'register-role-error' : undefined}
          >
            <legend className={styles.roleLegend}>{t('register.roleLegend')}</legend>
            {ROLES.map((role) => (
              <label key={role} className={styles.roleCard}>
                <span className={styles.roleIcon} aria-hidden="true"><FontAwesomeIcon icon={ROLE_ICONS[role]} /></span>
                <span className={styles.roleText}>
                  <strong>{t(`register.roles.${role}.title`)}</strong>
                  <span>{t(`register.roles.${role}.text`)}</span>
                </span>
                <input
                  type="radio" name="role" value={role} aria-label={t(`roleNames.${role}`)}
                  checked={values.role === role} onChange={handleChange}
                />
              </label>
            ))}
            {errors.role && <p id="register-role-error" className={styles.roleError}>{errorText('role')}</p>}
          </fieldset>
          <Button type="submit" size="lg" fullWidth>{t('register.continue')}</Button>
        </form>
      ) : (
        <>
          {errors.email === 'errors.emailTaken' && (
            <p className={styles.notice}>
              <Link to={loginPath}>{t('signInInstead')}</Link>
            </p>
          )}
          <form noValidate onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.summary}>
              <p>{t('register.signingUpAs')} <strong>{t(`roleNames.${values.role}`)}</strong></p>
              <Button variant="ghost" size="sm" onClick={() => goTo(1)}>{t('register.change')}</Button>
            </div>
            <div className={styles.row}>
              <Field label={t('register.firstName')} error={errorText('firstName')}>
                <Input name="firstName" autoComplete="given-name" value={values.firstName} onChange={handleChange} />
              </Field>
              <Field label={t('register.lastName')} error={errorText('lastName')}>
                <Input name="lastName" autoComplete="family-name" value={values.lastName} onChange={handleChange} />
              </Field>
            </div>
            <Field label={t('register.email')} error={errorText('email')}>
              <Input type="email" name="email" autoComplete="email" value={values.email} onChange={handleChange} />
            </Field>
            <Field
              label={t('register.password')}
              hint={t('register.passwordHint', { min: MIN_PASSWORD_LENGTH })}
              error={errorText('password')}
            >
              <Input type="password" name="password" autoComplete="new-password" value={values.password} onChange={handleChange} />
            </Field>
            <Field label={t('register.confirmPassword')} error={errorText('confirmPassword')}>
              <Input type="password" name="confirmPassword" autoComplete="new-password" value={values.confirmPassword} onChange={handleChange} />
            </Field>
            {errors.form && <p className={styles.roleError} role="alert">{errorText('form')}</p>}
            <Button type="submit" size="lg" fullWidth loading={busy}>{t('register.submit')}</Button>
          </form>
        </>
      )}

      <p className={styles.demoNote}>{t('demoNote')}</p>
      <p className={styles.switch}>
        {t('register.haveAccount')} <Link to={loginPath}>{t('register.login')}</Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
