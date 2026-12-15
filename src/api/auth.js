/*
 * Accounts and the session (docs/API_CONTRACT.md). Registering doesn't sign in: confirming the
 * emailed link does, so there are also functions to confirm and to reset.
 */
import { request } from './request.js';

const CHANNEL = 'apc-session';

// Other tabs can't see an HttpOnly cookie change, so tell them. Only that it changed, never who.
export function announce() {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage('changed');
  channel.close();
}

/** Resolves with the signed-in user, or null. */
export const getCurrentUser = ({ signal } = {}) => request('GET', '/auth/me', { signal });

/**
 * Calls `listener` when the session may have changed: in another tab, or while this one
 * was hidden (it can expire). Returns a function that stops listening.
 */
export function onSessionChange(listener) {
  const onVisible = () => {
    if (document.visibilityState === 'visible') listener();
  };
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
  if (channel) channel.onmessage = () => listener();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    channel?.close();
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** Resolves { status: 'check_email' }, also when the email is taken. Doesn't sign in. */
export const register = ({ role, firstName, lastName, email, password, language, isAdult }, { signal } = {}) =>
  request('POST', '/auth/register', { body: { role, firstName, lastName, email, password, language, isAdult }, signal });

/** Confirms the email from the link and signs in. 400 for a bad link, 401 for a wrong password. */
export async function verifyEmail({ token, password }, { signal } = {}) {
  const user = await request('POST', '/auth/verify-email', { body: { token, password }, signal });
  announce();
  return user;
}

export const resendVerification = (email, { signal } = {}) =>
  request('POST', '/auth/verify-email/resend', { body: { email }, signal });

/** 401 for a wrong email or password, and the same until the email is confirmed: offer to resend the link. */
export async function login({ email, password }, { signal } = {}) {
  const user = await request('POST', '/auth/login', { body: { email, password }, signal });
  announce();
  return user;
}

export async function logout({ signal } = {}) {
  await request('POST', '/auth/logout', { signal });
  announce();
  return true;
}

export const forgotPassword = (email, { signal } = {}) =>
  request('POST', '/auth/forgot-password', { body: { email }, signal });

/** Signs out every device. 400 for a bad link. */
export async function resetPassword({ token, password }, { signal } = {}) {
  await request('POST', '/auth/reset-password', { body: { token, password }, signal });
  announce();
}

/** Changes names only. The role and email can't change here. */
export async function updateAccount({ firstName, lastName }, { userId, signal } = {}) {
  const user = await request('PATCH', '/me', { body: { firstName, lastName }, userId, signal });
  announce();
  return user;
}
