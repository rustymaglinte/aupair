import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { API_PATH } from '../../config.js';

const YEAR = 365 * 24 * 60 * 60;
const PATH = `${API_PATH}/auth/login`;
// Wrong passwords a cookie may carry before it stops counting: it is meant for the member.
const FAILURES = { max: 5, seconds: 24 * 60 * 60 };
// New cookies per member a day. Each one revokes the last and stores a row, so beyond this a
// sign-in keeps the cookie the browser has: signing in again and again can't fill the table.
const ISSUED = { max: 20, seconds: 24 * 60 * 60 };

/**
 * Remembers that a browser has signed in to an email, so that guessing at that email from
 * elsewhere can't keep it out (the pace in routes.js doesn't apply to it). It proves no more
 * than that: the password is still checked, and every other limit still applies.
 *
 * Sent only to sign-in. Tied by an HMAC to the email and the current password hash, so it
 * can't be made for another email and a new password voids it. A few wrong passwords void it
 * too, so whoever copies one gets only a few guesses past the pace, and signing out voids it
 * everywhere.
 */
export function deviceCookies({ db, secret, production, limiter }) {
  const name = production ? '__Secure-apc.device' : 'apc.device';
  const options = { path: PATH, httpOnly: true, secure: production, sameSite: 'lax' };
  const mac = (email, id, hash) => createHmac('sha256', secret).update(`device:${email}:${id}:${hash}`).digest('base64url');
  const read = (req) => {
    const value = req.get('cookie')?.split(';').map((pair) => pair.trim())
      .find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
    const [id, given, extra] = value?.split('.') ?? [];
    return id && given && extra === undefined ? { id, given } : null;
  };
  const hashOf = async (email) => (await db.selectFrom('account')
    .innerJoin('user', 'user.id', 'account.userId')
    .select('account.password')
    .where('user.email', '=', email)
    .where('account.providerId', '=', 'credential')
    .executeTakeFirst())?.password;

  /** The id of this browser's cookie if it was made for `email` and its current password. */
  async function validId(req, email) {
    const cookie = read(req);
    if (!cookie) return null;
    const hash = await hashOf(email);
    if (!hash) return null;
    const expected = Buffer.from(mac(email, cookie.id, hash));
    const actual = Buffer.from(cookie.given);
    return actual.length === expected.length && timingSafeEqual(actual, expected) ? cookie.id : null;
  }

  // Only for a cookie that checked out, so nobody can write rows with made-up ones.
  const revoke = (id) => limiter.exhaust(['deviceFailures', id], { max: FAILURES.max, seconds: YEAR });

  return {
    /**
     * If this browser's cookie is good for `email`, counts the attempt against it before the
     * password is checked (so guesses sent at once can't all pass) and resolves to
     * `{ key, window }`, which the caller refunds unless the password was wrong. Otherwise null.
     */
    async recognize(req, email) {
      const id = await validId(req, email);
      if (!id) return null;
      const key = ['deviceFailures', id];
      const { count, window } = await limiter.tally(key, FAILURES);
      if (count <= FAILURES.max) return { key, window };
      await limiter.refund(key, window);
      return null;
    },

    /** Gives the browser a new cookie, voiding the one it had, so no older copy outlives it. */
    async remember(req, res, email) {
      if (!(await limiter.allow(['deviceIssued', email], ISSUED))) return;
      const previous = await validId(req, email);
      if (previous) await revoke(previous);
      const hash = await hashOf(email);
      if (!hash) return;
      const id = randomBytes(16).toString('base64url');
      res.cookie(name, `${id}.${mac(email, id, hash)}`, { ...options, maxAge: YEAR * 1000 });
    },

    /**
     * On a shared computer, signing out should leave nothing behind, nor a copy that works.
     * `email` is the signed-in member's, if any.
     */
    async forget(req, res, email) {
      const id = email && await validId(req, email);
      if (id) await revoke(id);
      res.clearCookie(name, options);
    },
  };
}
