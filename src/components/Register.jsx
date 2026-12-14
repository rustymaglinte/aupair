import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  validateRegister, ROLES, MIN_PASSWORD_LENGTH, AUTH_UNAVAILABLE_MESSAGE,
} from '../utils/validation';
import AuthField from './AuthField';
import styles from './Auth.module.css';

const TEXT_FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password',
    hint: `At least ${MIN_PASSWORD_LENGTH} characters.`,
  },
  { name: 'confirmPassword', label: 'Confirm Password', type: 'password', autoComplete: 'new-password' },
];

const Register = () => {
  // ?role=aupair or ?role=family pre-selects the role (set by the "Find" buttons).
  const [searchParams] = useSearchParams();
  const initialRole = ROLES[searchParams.get('role')] ? searchParams.get('role') : '';

  const [values, setValues] = useState({
    role: initialRole, firstName: '', lastName: '', email: '', password: '', confirmPassword: '',
  });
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
    const found = validateRegister(values);
    setErrors(found);
    // TODO: call the sign-up API here once a backend exists.
    setSubmitted(Object.keys(found).length === 0);
  };

  return (
    <div className="page container">
      <div className={styles.card}>
        <h1 className={styles.title}>Sign up</h1>

        {submitted && <div role="status" className={styles.alert}>{AUTH_UNAVAILABLE_MESSAGE}</div>}

        <form noValidate onSubmit={handleSubmit}>
          <fieldset
            className={styles.field}
            aria-invalid={errors.role ? 'true' : undefined}
            aria-describedby={errors.role ? 'register-role-error' : undefined}
          >
            <legend className={styles.label}>I am a…</legend>
            <div className={styles.radios}>
              {Object.entries(ROLES).map(([value, label]) => (
                <label key={value} className={styles.radio}>
                  <input
                    type="radio" name="role" id={`role-${value}`} value={value}
                    checked={values.role === value} onChange={handleChange}
                  />
                  {label}
                </label>
              ))}
            </div>
            {errors.role && <small id="register-role-error" className={styles.error}>{errors.role}</small>}
          </fieldset>

          <div className={styles.nameRow}>
            <AuthField
              id="register-firstName" label="First Name" name="firstName" autoComplete="given-name"
              value={values.firstName} onChange={handleChange} error={errors.firstName}
            />
            <AuthField
              id="register-lastName" label="Last Name" name="lastName" autoComplete="family-name"
              value={values.lastName} onChange={handleChange} error={errors.lastName}
            />
          </div>

          {TEXT_FIELDS.map(({ name, ...field }) => (
            <AuthField
              key={name} id={`register-${name}`} name={name} {...field}
              value={values[name]} onChange={handleChange} error={errors[name]}
            />
          ))}

          <button type="submit" className={styles.submit}>Sign up</button>
        </form>

        <p className={styles.footerText}>
          Already a member? <Link to="/login" className={styles.switchLink}>Login</Link>
        </p>
        <p className={styles.footerText}>
          <Link to="/">Back to Home</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
