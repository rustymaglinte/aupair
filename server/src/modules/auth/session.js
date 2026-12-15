import { isAPIError } from 'better-auth/api';
import { HttpError } from '../../middleware/errors.js';
import { AUTH_IP_HEADER, SESSION_MAX_SECONDS } from './auth.js';

export const EXPECTED_USER_HEADER = 'x-apc-user';

/** The only headers Better Auth sees. The client's own forwarding headers never get through. */
export function authHeaders(req, { withCookie = true } = {}) {
  const headers = new Headers({ [AUTH_IP_HEADER]: req.clientIp });
  if (withCookie && req.get('cookie')) headers.set('cookie', req.get('cookie'));
  if (req.get('user-agent')) headers.set('user-agent', req.get('user-agent').slice(0, 256));
  return headers;
}

export function passOnCookies(res, headers) {
  for (const cookie of headers?.getSetCookie() ?? []) res.append('Set-Cookie', cookie);
}

/** The User of docs/API_CONTRACT.md. The only shape of a user that leaves the server. */
export const toUser = (row) => ({
  id: row.id,
  role: row.accountType,
  firstName: row.firstName,
  lastName: row.lastName,
  email: row.email,
  createdAt: new Date(row.createdAt).toISOString(),
});

/** The signed-in member's row, or null. Extends the session when it is due. */
export async function loadUser(auth, req, res) {
  let result;
  try {
    result = await auth.api.getSession({ headers: authHeaders(req), returnHeaders: true });
  } catch (error) {
    // Sign-out or a reset ended it while it was being extended.
    if (isAPIError(error) && error.statusCode === 401) return null;
    throw error;
  }
  const { response, headers } = result;
  if (response) {
    const age = Date.now() - new Date(response.session.createdAt).getTime();
    // A suspended member is signed out everywhere, whatever their session.
    if (age > SESSION_MAX_SECONDS * 1000 || !response.user.emailVerified || response.user.suspendedAt) return null;
  }
  passOnCookies(res, headers);
  return response?.user ?? null;
}

/**
 * For routes that need an account: sets `req.user`.
 * A write names whose it is in X-APC-User, and gets 409 if someone else has signed in since.
 */
export function requireUser(auth) {
  return async (req, res, next) => {
    const user = await loadUser(auth, req, res);
    if (!user) throw new HttpError(401, 'unauthorized', 'Not signed in');

    const expected = req.get(EXPECTED_USER_HEADER);
    const write = req.method !== 'GET' && req.method !== 'HEAD';
    if (write && !expected) throw new HttpError(400, 'user_required', 'Name the account this change is for');
    if (expected && expected !== user.id) throw new HttpError(409, 'account_changed', 'A different account is signed in');

    req.user = user;
    next();
  };
}
