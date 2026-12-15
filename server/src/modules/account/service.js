import { createHash, randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { mailboxKey } from '../auth/limits.js';
import { LIMITS } from './limits.js';
import { lockPassword } from './reauth.js';

const invalidToken = () => new HttpError(400, 'invalid_token', 'This link is invalid or has expired');
const UNIQUE = '23505';
const sha256 = (text) => createHash('sha256').update(text).digest('base64url');

export function createAccountService({ auth, db, mail, authService, limiter, logger }) {
  /** Sends `kind` to an address that may not be a member's, within what one inbox may receive. */
  async function capped(kind, to, token) {
    try {
      const inbox = mailboxKey(to.email);
      const [name, key] = to.email === inbox ? ['changeEmailAddress', inbox] : ['changeEmailMailbox', inbox];
      if (await limiter.allow([name, key], LIMITS[name])) mail[kind](to, token);
    } catch (error) {
      logger?.error({ err: error, email: kind }, 'Could not check the limit, so the email was not sent');
    }
  }

  return {
    /**
     * Sets a new password if `hash` is still the current one. The database then ends every
     * session and reset link (migration 0003), so this browser signs in again with it.
     */
    async changePassword(user, newPassword, hash, headers) {
      // Hashed before the transaction: it holds a connection while it runs.
      const next = await (await auth.$context).password.hash(newPassword);
      await db.transaction().execute(async (trx) => {
        await lockPassword(trx, user.id, hash);
        await trx.updateTable('account').set({ password: next, updatedAt: new Date() })
          .where('userId', '=', user.id).where('providerId', '=', 'credential').execute();
      });
      mail.passwordChanged(user);
      return authService.signIn({ email: user.email, password: newPassword }, headers);
    },

    /**
     * After the answer went out, so whether `newEmail` is taken shows in nothing. Taken by a
     * member: they are told, and nothing is stored. Otherwise a link goes to the new address,
     * replacing any earlier request. The old address hears of it either way, without the new one.
     */
    async requestEmailChange(user, newEmail, hash) {
      mail.emailChangeRequested(user);
      const to = { email: newEmail, language: user.language };
      const taken = await db.selectFrom('user').select('emailVerified').where('email', '=', newEmail).executeTakeFirst();
      if (taken?.emailVerified) {
        await capped('alreadyRegistered', to);
        return;
      }
      const token = randomBytes(32).toString('base64url');
      const stored = await db.transaction().execute(async (trx) => {
        // A reset since the password was checked voids the request (and, later, any it stored).
        try {
          await lockPassword(trx, user.id, hash);
        } catch {
          return false;
        }
        const values = { new_email: newEmail, token_hash: sha256(token), expires_at: sql`now() + interval '1 hour'`, created_at: sql`now()` };
        await trx.insertInto('email_change').values({ user_id: user.id, ...values })
          .onConflict((conflict) => conflict.column('user_id').doUpdateSet(values)).execute();
        return true;
      });
      if (stored) await capped('confirmEmailChange', to, token);
    },

    /** The pending change a link is for, or a 400. */
    async findEmailChange(token) {
      const change = await db.selectFrom('email_change').select(['user_id', 'token_hash'])
        .where('token_hash', '=', sha256(token)).where('expires_at', '>', sql`now()`).executeTakeFirst();
      if (!change) throw invalidToken();
      return change;
    },

    /**
     * Needs the link and the password: the link may open in another browser, so there is no
     * session to rely on, and a link alone (a forwarded email) must not be enough. An unconfirmed
     * sign-up holding the new address is removed: anyone can make one with any address.
     */
    async confirmEmailChange(change, password) {
      const account = await db.selectFrom('account').select('password')
        .where('userId', '=', change.user_id).where('providerId', '=', 'credential').executeTakeFirst();
      const context = await auth.$context;
      if (!account?.password || !(await context.password.verify({ hash: account.password, password }))) {
        throw new HttpError(401, 'invalid_credentials', 'Wrong password');
      }
      let changed;
      try {
        changed = await db.transaction().execute(async (trx) => {
          const user = await trx.selectFrom('user').select(['email', 'language', 'suspendedAt'])
            .where('id', '=', change.user_id).forUpdate().executeTakeFirst();
          const pending = await trx.selectFrom('email_change').select('new_email')
            .where('token_hash', '=', change.token_hash).where('expires_at', '>', sql`now()`).forUpdate().executeTakeFirst();
          if (!user || user.suspendedAt || !pending) throw invalidToken();
          await lockPassword(trx, change.user_id, account.password).catch(() => { throw invalidToken(); });
          await trx.deleteFrom('user').where('email', '=', pending.new_email).where('emailVerified', '=', false).execute();
          // The trigger from migration 0007 ends every session and link, and this change.
          await trx.updateTable('user').set({ email: pending.new_email, updatedAt: new Date() }).where('id', '=', change.user_id).execute();
          return { before: user.email, after: pending.new_email, language: user.language };
        });
      } catch (error) {
        // Someone confirmed that address first.
        if (error.code === UNIQUE) throw invalidToken();
        throw error;
      }
      mail.emailChanged({ email: changed.before, language: changed.language });
      mail.emailChanged({ email: changed.after, language: changed.language });
    },
  };
}
