/**
 * Demo accounts, saved in this browser until a real backend exists.
 *
 * ⚠️ Not real authentication. Passwords are validated by the form but never
 * stored or checked: any password signs in to a registered email. A real
 * backend must replace this module (see docs/API_CONTRACT.md); the functions
 * keep the same shapes and error statuses a server would return.
 */
import { ApiError, mockRequest } from './client';

const ACCOUNTS_KEY = 'apc-accounts';
const SESSION_KEY = 'apc-session';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage unavailable: the session lasts until the page closes */ }
};

const normalizeEmail = (email) => email.trim().toLowerCase();
const accounts = () => {
  const list = read(ACCOUNTS_KEY, []);
  return Array.isArray(list) ? list : [];
};

/** The signed-in user, or null. Synchronous so pages can render immediately. */
export function getCurrentUser() {
  const session = read(SESSION_KEY, null);
  if (!session?.userId) return null;
  return accounts().find((a) => a.id === session.userId) ?? null;
}

/** Creates an account and signs it in. Rejects with 409 if the email is taken. */
export function register({ role, firstName, lastName, email }, options) {
  return mockRequest(() => {
    const list = accounts();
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
    write(ACCOUNTS_KEY, [...list, user]);
    write(SESSION_KEY, { userId: user.id });
    return user;
  }, options);
}

/** Signs in to an existing account. Rejects with 401 if no account has this email. */
export function login({ email }, options) {
  return mockRequest(() => {
    const user = accounts().find((a) => a.email === normalizeEmail(email));
    if (!user) throw new ApiError('No account with this email', 401);
    write(SESSION_KEY, { userId: user.id });
    return user;
  }, options);
}

export function logout(options) {
  // Forget the session on this device immediately, not after the (simulated) server reply.
  write(SESSION_KEY, null);
  return mockRequest(() => true, options);
}

/** Updates the signed-in user's account fields (name, role). */
export function updateAccount(changes, options) {
  return mockRequest(() => {
    const current = getCurrentUser();
    if (!current) throw new ApiError('Not signed in', 401);
    const updated = { ...current, ...changes, id: current.id, email: current.email };
    write(ACCOUNTS_KEY, accounts().map((a) => (a.id === current.id ? updated : a)));
    return updated;
  }, options);
}
