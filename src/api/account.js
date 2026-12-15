/*
 * The member's own account, on the server (Backend Phase 4). Each of these asks for the
 * password again: a wrong one is 403 wrong_password, not 401, so the session isn't lost.
 */
import { announce } from './auth.js';
import { request } from './request.js';

/** Signs out every other device; this one stays signed in. Resolves with the User. */
export async function changePassword({ password, newPassword }, { userId, signal } = {}) {
  const user = await request('POST', '/me/password', { body: { password, newPassword }, userId, signal });
  announce();
  return user;
}

/**
 * Sends a link to the new address; nothing changes until it is opened with the password.
 * Resolves { status: 'check_email' } whether or not the address is taken.
 */
export const requestEmailChange = ({ password, newEmail }, { userId, signal } = {}) =>
  request('POST', '/me/email', { body: { password, newEmail }, userId, signal });

/**
 * From the link's #token. Needs no session, and signs out every device. 400 invalid_token;
 * 401 invalid_credentials for a wrong password, as when confirming a sign-up.
 */
export async function confirmEmailChange({ token, password }, { signal } = {}) {
  await request('POST', '/auth/confirm-email-change', { body: { token, password }, signal });
  announce();
}

/** Everything the server holds about the member, as an object to save as a file. 5 a day. */
export const exportData = ({ password }, { userId, signal } = {}) =>
  request('POST', '/me/export', { body: { password }, userId, signal });

/**
 * Deletes the account for good and signs out. Reports others made keep their evidence (D10).
 * Doesn't tell other tabs: this tab hears it too, so the caller leaves the account pages first,
 * then calls `announce()` from ./auth.js.
 */
export const deleteAccount = ({ password }, { userId, signal } = {}) => request('DELETE', '/me', { body: { password }, userId, signal });
