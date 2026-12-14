import { useState } from 'react';
import { Container, Form, Button, Alert, Row, Col } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import {
  validateRegister, ROLES, MIN_PASSWORD_LENGTH, AUTH_UNAVAILABLE_MESSAGE,
} from '../utils/validation';
import "./Auth.css";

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
    <Container className="page">
      <div className="auth-card">
        <h1 className="h4 text-center mb-4">Sign up</h1>

        {submitted && <Alert variant="info">{AUTH_UNAVAILABLE_MESSAGE}</Alert>}

        <Form noValidate onSubmit={handleSubmit}>
          <Form.Group className="mb-3">
            <Form.Label as="legend" className="fs-6">I am a…</Form.Label>
            <div>
              {Object.entries(ROLES).map(([value, label]) => (
                <Form.Check
                  key={value} inline type="radio" name="role" id={`role-${value}`}
                  value={value} label={label}
                  checked={values.role === value} onChange={handleChange} isInvalid={!!errors.role}
                />
              ))}
            </div>
            {errors.role && <div className="invalid-feedback d-block">{errors.role}</div>}
          </Form.Group>

          <Row>
            <Form.Group as={Col} sm={6} className="mb-3" controlId="register-firstName">
              <Form.Label>First Name</Form.Label>
              <Form.Control
                name="firstName" autoComplete="given-name"
                value={values.firstName} onChange={handleChange} isInvalid={!!errors.firstName}
              />
              <Form.Control.Feedback type="invalid">{errors.firstName}</Form.Control.Feedback>
            </Form.Group>
            <Form.Group as={Col} sm={6} className="mb-3" controlId="register-lastName">
              <Form.Label>Last Name</Form.Label>
              <Form.Control
                name="lastName" autoComplete="family-name"
                value={values.lastName} onChange={handleChange} isInvalid={!!errors.lastName}
              />
              <Form.Control.Feedback type="invalid">{errors.lastName}</Form.Control.Feedback>
            </Form.Group>
          </Row>

          {TEXT_FIELDS.map(({ name, label, type, autoComplete, hint }) => (
            <Form.Group key={name} className="mb-3" controlId={`register-${name}`}>
              <Form.Label>{label}</Form.Label>
              <Form.Control
                type={type} name={name} autoComplete={autoComplete}
                value={values[name]} onChange={handleChange} isInvalid={!!errors[name]}
              />
              {hint && !errors[name] && <Form.Text muted>{hint}</Form.Text>}
              <Form.Control.Feedback type="invalid">{errors[name]}</Form.Control.Feedback>
            </Form.Group>
          ))}

          <Button type="submit" className="mt-2 mb-4 w-100 auth-button">Sign up</Button>
        </Form>

        <p className="text-center">
          Already a member? <Link to="/login" className="auth-switch-link">Login</Link>
        </p>
        <p className="text-center">
          <Link to="/">Back to Home</Link>
        </p>
      </div>
    </Container>
  );
}

export default Register;
