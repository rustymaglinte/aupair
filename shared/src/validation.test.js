import { describe, expect, it } from 'vitest';
import {
  MIN_MESSAGE_LENGTH, MIN_PASSWORD_LENGTH, validateContact, validateLogin, validateRegister, validateRole,
} from './validation.js';
import en from '../../src/i18n/en/auth.json';
import fil from '../../src/i18n/fil/auth.json';
import enContact from '../../src/i18n/en/contact.json';
import filContact from '../../src/i18n/fil/contact.json';

const validRegistration = {
  role: 'aupair',
  firstName: 'Maria',
  lastName: 'Santos',
  email: 'maria@example.com',
  password: 'kalamansi8',
  confirmPassword: 'kalamansi8',
};

// Resolves 'errors.emailInvalid' against a translation file.
const lookup = (strings, key) => key.split('.').reduce((obj, part) => obj?.[part], strings);

describe('validateLogin', () => {
  it('accepts a valid email and password', () => {
    expect(validateLogin({ email: 'maria@example.com', password: 'x' })).toEqual({});
  });

  it('requires both fields', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'errors.emailRequired',
      password: 'errors.passwordRequired',
    });
  });

  it('rejects malformed emails', () => {
    expect(validateLogin({ email: 'maria@', password: 'x' }).email).toBe('errors.emailInvalid');
  });
});

describe('validateRole', () => {
  it('accepts known roles only', () => {
    expect(validateRole({ role: 'family' })).toEqual({});
    expect(validateRole({ role: '' })).toEqual({ role: 'errors.role' });
    expect(validateRole({ role: 'admin' })).toEqual({ role: 'errors.role' });
  });
});

describe('validateRegister', () => {
  it('accepts a complete registration', () => {
    expect(validateRegister(validRegistration)).toEqual({});
  });

  it('treats whitespace-only names as empty', () => {
    const errors = validateRegister({ ...validRegistration, firstName: '  ', lastName: '\t' });
    expect(errors).toMatchObject({ firstName: 'errors.firstName', lastName: 'errors.lastName' });
  });

  it(`requires at least ${MIN_PASSWORD_LENGTH} password characters`, () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1);
    expect(validateRegister({ ...validRegistration, password: short, confirmPassword: short }).password)
      .toBe('errors.passwordLength');
  });

  it('requires matching passwords', () => {
    expect(validateRegister({ ...validRegistration, confirmPassword: 'different1' }).confirmPassword)
      .toBe('errors.passwordMatch');
  });
});

describe('validateContact', () => {
  const valid = { name: 'Maria', email: 'maria@example.com', topic: 'general', message: 'Hello, I have a question about Norway.' };

  it('accepts a complete message', () => {
    expect(validateContact(valid)).toEqual({});
  });

  it('flags each problem', () => {
    expect(validateContact({ name: ' ', email: 'x@', topic: 'spam', message: 'short' })).toEqual({
      name: 'errors.name',
      email: 'errors.emailInvalid',
      topic: 'errors.topic',
      message: 'errors.message',
    });
  });

  it(`requires at least ${MIN_MESSAGE_LENGTH} characters, ignoring surrounding spaces`, () => {
    const padded = `   ${'a'.repeat(MIN_MESSAGE_LENGTH - 1)}   `;
    expect(validateContact({ ...valid, message: padded }).message).toBe('errors.message');
  });
});

describe('every error key has English and Filipino text', () => {
  const empty = { role: '', firstName: '', lastName: '', email: 'x@', password: '', confirmPassword: 'x' };
  const authKeys = [
    ...Object.values(validateRegister(empty)),
    ...Object.values(validateLogin({ email: '', password: '' })),
  ];
  const contactKeys = [
    ...Object.values(validateContact({ name: '', email: '', topic: '', message: '' })),
    'errors.emailInvalid',
  ];

  it.each(authKeys)('auth: %s', (key) => {
    expect(lookup(en, key)).toEqual(expect.any(String));
    expect(lookup(fil, key)).toEqual(expect.any(String));
  });

  it.each(contactKeys)('contact: %s', (key) => {
    expect(lookup(enContact, key)).toEqual(expect.any(String));
    expect(lookup(filContact, key)).toEqual(expect.any(String));
  });
});
