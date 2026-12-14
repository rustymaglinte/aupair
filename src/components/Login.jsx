import { useState } from 'react';
import { Container, Form, Button, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { validateLogin, AUTH_UNAVAILABLE_MESSAGE } from '../utils/validation';
import "./Auth.css";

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
        <Container className="page">
            <div className="auth-card">
                <h1 className="h4 text-center mb-4">Sign in</h1>

                {submitted && <Alert variant="info">{AUTH_UNAVAILABLE_MESSAGE}</Alert>}

                <Form noValidate onSubmit={handleSubmit}>
                    <Form.Group className="mb-3" controlId="login-email">
                        <Form.Label>Email address</Form.Label>
                        <Form.Control
                            type="email" name="email" autoComplete="email"
                            value={values.email} onChange={handleChange} isInvalid={!!errors.email}
                        />
                        <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
                    </Form.Group>

                    <Form.Group className="mb-4" controlId="login-password">
                        <Form.Label>Password</Form.Label>
                        <Form.Control
                            type="password" name="password" autoComplete="current-password"
                            value={values.password} onChange={handleChange} isInvalid={!!errors.password}
                        />
                        <Form.Control.Feedback type="invalid">{errors.password}</Form.Control.Feedback>
                    </Form.Group>

                    <Button type="submit" className="mb-4 w-100 auth-button">Sign in</Button>
                </Form>

                <p className="text-center">
                    Not a member? <Link to="/register" className="auth-switch-link">Register</Link>
                </p>
                <p className="text-center">
                    <Link to="/">Back to Home</Link>
                </p>
            </div>
        </Container>
    );
}

export default Login;
