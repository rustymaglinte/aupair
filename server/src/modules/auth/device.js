import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { API_PATH } from '../../config.js';

const YEAR = 365 * 24 * 60 * 60;
const PATH = `${API_PATH}/auth/login`;
// Wrong passwords a cookie may carry before it stops counting: it is meant for the member.
const FAILURES = { max: 5, seconds: 24 * 60 * 60 };

/**
 * Remembers that a browser has signed in to an email, so that guessing at that email from
 * elsewhere can't keep it out (the pace in routes.js doesn't apply to it). It proves no more
 * than that: the password is still checked, and every other limit still applies.
 *
 * Sent only to sign-in. Tied by an HMAC to the email and the current password hash, so it
 * can't be made for another email and a new password voids it. A few wrong passwords void it
 * too, so whoever copies one gets only a few guesses past the pace.
 */
export function deviceCookies({ db, secret, production, limiter }) {
  const name = production ? '__Secure-apc.device' : 'apc.device';
  const mac = (email, id, hash) => createHmac('sha256', secret).update(`device:${email}:${id}:${hash}`).digest('base64url');
  const hashOf = async (email) => (await db.selectFrom('account')
    .innerJoin('user', 'user.id', 'account.userId')
    .select('account.password')
    .where('user.email', '=', email)
    .where('account.providerId', '=', 'credential')
    .executeTakeFirst())?.password;

  return {
    /** The id of this browser's cookie if it is good for `email`, otherwise null. */
    async recognize(req, email) {
      const value = req.get('cookie')?.split(';').map((pair) => pair.trim())
        .find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
      const [id, given, extra] = value?.split('.') ?? [];
      if (!id || !given || extra !== undefined) return null;
      const hash = await hashOf(email);
      if (!hash) return null;
      const expected = Buffer.from(mac(email, id, hash));
      const actual = Buffer.from(given);
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
      const used = await limiter.tally(['deviceFailures', id], FAILURES);
      await limiter.refund(['deviceFailures', id], used.window);
      return used.count > FAILURES.max ? null : id;
    },

    async failed(id) {
      await limiter.allow(['deviceFailures', id], FAILURES);
    },

    async remember(res, email) {
      const hash = await hashOf(email);
      if (!hash) return;
      const id = randomBytes(16).toString('base64url');
      res.cookie(name, `${id}.${mac(email, id, hash)}`, {
        path: PATH, httpOnly: true, secure: production, sameSite: 'lax', maxAge: YEAR * 1000,
      });
    },

    /** On a shared computer, signing out should leave nothing behind. */
    forget(res) {
      res.clearCookie(name, { path: PATH, httpOnly: true, secure: production, sameSite: 'lax' });
    },
  };
}
