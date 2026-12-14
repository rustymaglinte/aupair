import { useState } from 'react';
import { Link } from 'react-router';
import { validateLogin, AUTH_UNAVAILABLE_MESSAGE } from '../utils/validation';
import AuthField from './AuthField';
import styles from './Auth.module.css';

const Login = () => {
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

    return (
        <div className="page container">
            <div className={styles.card}>
                <h1 className={styles.title}>Sign in</h1>

                {submitted && <div role="status" className={styles.alert}>{AUTH_UNAVAILABLE_MESSAGE}</div>}

                <form noValidate onSubmit={handleSubmit}>
                    <AuthField
                        id="login-email" label="Email address" type="email" name="email" autoComplete="email"
                        value={values.email} onChange={handleChange} error={errors.email}
                    />
                    <AuthField
                        id="login-password" label="Password" type="password" name="password" autoComplete="current-password"
                        value={values.password} onChange={handleChange} error={errors.password}
                    />
                    <button type="submit" className={styles.submit}>Sign in</button>
                </form>

                <p className={styles.footerText}>
                    Not a member? <Link to="/register" className={styles.switchLink}>Register</Link>
                </p>
                <p className={styles.footerText}>
                    <Link to="/">Back to Home</Link>
                </p>
            </div>
        </div>
    );
}

export default Login;
