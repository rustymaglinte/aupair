import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { API_PATH } from '../../config.js';

const YEAR = 365 * 24 * 60 * 60;
const PATH = `${API_PATH}/auth/login`;

/**
 * Remembers that a browser has signed in to an email before, so that guessing at that email
 * from elsewhere can't keep it out (the pace in routes.js doesn't apply to it). It proves no
 * more than that: the password is still checked, and every other limit still applies.
 * Sent only to sign-in, and tied to one email by an HMAC, so it can't be made for another.
 */
export function deviceCookies({ secret, production }) {
  const name = production ? '__Secure-apc.device' : 'apc.device';
  const mac = (email, id) => createHmac('sha256', secret).update(`device:${email}:${id}`).digest('base64url');

  return {
    knows(req, email) {
      const value = req.get('cookie')?.split(';').map((pair) => pair.trim())
        .find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
      const [id, given, extra] = value?.split('.') ?? [];
      if (!id || !given || extra !== undefined) return false;
      const expected = Buffer.from(mac(email, id));
      const actual = Buffer.from(given);
      return actual.length === expected.length && timingSafeEqual(actual, expected);
    },

    remember(res, email) {
      const id = randomBytes(16).toString('base64url');
      res.cookie(name, `${id}.${mac(email, id)}`, {
        path: PATH, httpOnly: true, secure: production, sameSite: 'lax', maxAge: YEAR * 1000,
      });
    },
  };
}
