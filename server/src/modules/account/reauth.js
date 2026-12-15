import { HttpError } from '../../middleware/errors.js';
import { consumeAll, ipBlockKey, ipKey } from '../../middleware/rateLimit.js';
import { LIMITS } from './limits.js';

// Not 401, which the client takes for "your session ended".
export const wrongPassword = () => new HttpError(403, 'wrong_password', 'Wrong password');

const hashOf = (db, userId) => db.selectFrom('account').select('password')
  .where('userId', '=', userId).where('providerId', '=', 'credential');

/**
 * Inside the transaction that acts on a password checked earlier: locks the member's hash and
 * refuses if it changed since, so a reset that just happened wins over the older password.
 * `share` for one that only reads.
 */
export async function lockPassword(trx, userId, hash, { share = false } = {}) {
  const query = hashOf(trx, userId);
  const row = await (share ? query.forShare() : query.forUpdate()).executeTakeFirst();
  // Gone with an account deleted meanwhile: as for any request without one.
  if (!row) throw new HttpError(401, 'unauthorized', 'Not signed in');
  if (row.password !== hash) throw wrongPassword();
}

/**
 * The session alone is never enough to change the email or password, export or delete: the app
 * shares an origin with the portfolio. `withPassword(req, password, task, { limits })` checks the
 * password, then runs `task(hash)` in the same place in the work queue. The place is taken before
 * any limit, so a busy server answers 503 having spent nothing. `limits` are the operation's own:
 * they count only operations that went through, so guesses can't use them up.
 */
export function createReauth({ auth, db, limiter, work }) {
  return async function withPassword(req, password, task, { limits = [] } = {}) {
    const place = work.reserve('now', ipBlockKey(req.clientIp));
    try {
      const guesses = await consumeAll(limiter, [
        [['reauthUser', req.user.id], LIMITS.reauthUser],
        [['reauthIp', ipKey(req.clientIp)], LIMITS.reauthIp],
      ]);
      let operation;
      try {
        operation = await consumeAll(limiter, limits);
      } catch (error) {
        await guesses.refund();
        throw error;
      }
      let checked = false;
      try {
        return await place.run(async () => {
          const row = await hashOf(db, req.user.id).executeTakeFirst();
          const context = await auth.$context;
          if (!row?.password || !(await context.password.verify({ hash: row.password, password }))) throw wrongPassword();
          checked = true;
          await guesses.refund();
          return task(row.password);
        });
      } catch (error) {
        // A wrong password counts as a guess; nothing else that failed counts at all.
        if (!checked && error.code !== 'wrong_password') await guesses.refund();
        await operation.refund();
        throw error;
      }
    } finally {
      place.release();
    }
  };
}
