import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, validateLogin, validateRegister } from './validation';

const validRegistration = {
  role: 'aupair',
  firstName: 'Maria',
  lastName: 'Santos',
  email: 'maria@example.com',
  password: 'kalamansi8',
  confirmPassword: 'kalamansi8',
};

describe('validateLogin', () => {
  it('accepts a valid email and password', () => {
    expect(validateLogin({ email: 'maria@example.com', password: 'x' })).toEqual({});
  });

  it('requires both fields', () => {
    expect(Object.keys(validateLogin({ email: '', password: '' }))).toEqual(['email', 'password']);
  });

  it('rejects malformed emails', () => {
    expect(validateLogin({ email: 'maria@', password: 'x' }).email).toMatch(/valid email/);
  });
});

describe('validateRegister', () => {
  it('accepts a complete registration', () => {
    expect(validateRegister(validRegistration)).toEqual({});
  });

  it('requires a known role', () => {
    expect(validateRegister({ ...validRegistration, role: '' }).role).toBeDefined();
    expect(validateRegister({ ...validRegistration, role: 'admin' }).role).toBeDefined();
  });

  it('treats whitespace-only names as empty', () => {
    const errors = validateRegister({ ...validRegistration, firstName: '  ', lastName: '\t' });
    expect(errors).toHaveProperty('firstName');
    expect(errors).toHaveProperty('lastName');
  });

  it(`requires at least ${MIN_PASSWORD_LENGTH} password characters`, () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1);
    const errors = validateRegister({ ...validRegistration, password: short, confirmPassword: short });
    expect(errors.password).toBeDefined();
  });

  it('requires matching passwords', () => {
    expect(validateRegister({ ...validRegistration, confirmPassword: 'different1' }).confirmPassword).toBeDefined();
  });
});
