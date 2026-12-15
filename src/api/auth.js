/**
 * Demo accounts, saved in this browser until a real backend exists.
 *
 * ⚠️ Not real authentication. Passwords are validated by the form but never
 * stored or checked: any password signs in to a registered email. A real
 * backend must replace this module (see docs/API_CONTRACT.md); the functions
 * keep the same shapes and error statuses a server would return.
 */
import { ApiError, mockRequest } from './client';
import { ACCOUNTS_KEY, readAccounts, requireUser, sessionUser, setSession } from './demoSession';
import { writeStored } from '../utils/storage';

const normalizeEmail = (email) => email.trim().toLowerCase();

/** Resolves with the signed-in user, or null. Quick, because the app asks once at start-up. */
export const getCurrentUser = (options) => mockRequest(() => sessionUser(), { delay: 0, ...options });

/**
 * Calls `listener` when the session may have changed elsewhere (another tab).
 * Returns a function that stops listening.
 */
export function onSessionChange(listener) {
  const handle = (event) => {
    if (event.key === null || event.key === 'apc-session' || event.key === ACCOUNTS_KEY) listener();
  };
  window.addEventListener('storage', handle);
  return () => window.removeEventListener('storage', handle);
}

/** Creates an account and signs it in. Rejects with 409 if the email is taken. */
export function register({ role, firstName, lastName, email }, options) {
  return mockRequest(() => {
    const list = readAccounts();
    const normalized = normalizeEmail(email);
    if (list.some((a) => a.email === normalized)) throw new ApiError('Email already registered', 409);
    const user = {
      id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      role,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalized,
      createdAt: new Date().toISOString(),
    };
    writeStored(ACCOUNTS_KEY, [...list, user]);
    setSession(user.id);
    return user;
  }, options);
}

/** Signs in to an existing account. Rejects with 401 if no account has this email. */
export function login({ email }, options) {
  return mockRequest(() => {
    const user = readAccounts().find((a) => a.email === normalizeEmail(email));
    if (!user) throw new ApiError('No account with this email', 401);
    setSession(user.id);
    return user;
  }, options);
}

export function logout(options) {
  // Forget the session on this device immediately, not after the (simulated) server reply.
  setSession(null);
  return mockRequest(() => true, options);
}

/** Updates the signed-in user's account fields (name, role). */
export function updateAccount(changes, options) {
  return mockRequest(() => {
    const current = requireUser();
    const updated = { ...current, ...changes, id: current.id, email: current.email };
    writeStored(ACCOUNTS_KEY, readAccounts().map((a) => (a.id === current.id ? updated : a)));
    return updated;
  }, options);
}
