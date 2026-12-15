import { createHash, randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { retryingTransaction } from '../../db/retry.js';
import { HttpError } from '../../middleware/errors.js';
import { mailboxKey } from '../auth/limits.js';
import { lockMember } from '../messages/queries.js';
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
     * After the answer went out, so whether `newEmail` is taken shows in nothing. Stored the same
     * either way, replacing any earlier request, so neither that earlier link nor the export can
     * tell: a free address is sent the link, a taken one's owner is told instead, and its link is
     * never sent (it would fail anyway, as the address is taken). The old address hears of it
     * either way, without the new one.
     */
    async requestEmailChange(user, newEmail, hash) {
      mail.emailChangeRequested(user);
      const to = { email: newEmail, language: user.language };
      const taken = await db.selectFrom('user').select('emailVerified').where('email', '=', newEmail).executeTakeFirst();
      const token = randomBytes(32).toString('base64url');
      const stored = await db.transaction().execute(async (trx) => {
        // The member's row before the password's, in the order deletion takes them. Deleted or
        // reset since the password was checked: nothing is stored.
        try {
          await lockMember(trx, user.id);
          await lockPassword(trx, user.id, hash);
        } catch (error) {
          if (error.status === 401 || error.code === 'wrong_password') return false;
          throw error;
        }
        const values = { new_email: newEmail, token_hash: sha256(token), expires_at: sql`now() + interval '1 hour'`, created_at: sql`now()` };
        await trx.insertInto('email_change').values({ user_id: user.id, ...values })
          .onConflict((conflict) => conflict.column('user_id').doUpdateSet(values)).execute();
        return true;
      });
      if (!stored) return;
      if (taken?.emailVerified) await capped('alreadyRegistered', to);
      else await capped('confirmEmailChange', to, token);
    },

    /**
     * Deletes the member in one transaction, if `hash` is still their password (D9): the
     * messages they sent are erased, the other person keeps the thread with "Former member",
     * and cascades and set-nulls do the rest. Report evidence is a snapshot and stays (D10).
     * The confirmation is rendered from values read before the row was gone.
     */
    async deleteAccount(user, hash) {
      const me = user.id;
      // Retried after a deadlock with a reset or another deletion: see db/retry.js.
      const gone = await retryingTransaction(db, async (trx) => {
        const row = await trx.selectFrom('user').select(['email', 'language']).where('id', '=', me).forUpdate().executeTakeFirst();
        if (!row) throw new HttpError(401, 'unauthorized', 'Not signed in');
        await lockPassword(trx, me, hash);
        const threads = (await trx.selectFrom('participant').select('conversation_id').where('user_id', '=', me).execute())
          .map((participant) => participant.conversation_id);
        await trx.updateTable('message').set({ body: null, erased_at: sql`coalesce(erased_at, now())`, risks: sql`'{}'` })
          .where('sender_id', '=', me).execute();
        // Their side of each conversation cleared in one statement, before the cascade would do it
        // column by column: as the starter of a conversation they are in two of its columns, and
        // the second set-null checks the other member's key, which deadlocks with that member
        // deleting their own account at the same moment.
        await sql`
          update conversation set member_low = nullif(member_low, ${me}), member_high = nullif(member_high, ${me}),
            created_by = nullif(created_by, ${me})
          where ${me} in (member_low, member_high, created_by)
        `.execute(trx);
        // Reset links hold the user id with no foreign key.
        await trx.deleteFrom('verification').where('value', '=', me).execute();
        await trx.deleteFrom('user').where('id', '=', me).execute();
        if (threads.length) {
          await trx.deleteFrom('conversation').where('id', 'in', threads)
            .where(({ not, exists, selectFrom }) => not(exists(selectFrom('participant').select('participant.user_id').whereRef('participant.conversation_id', '=', 'conversation.id'))))
            .execute();
        }
        await trx.insertInto('audit_log').values({ actor: 'member', event: 'account.deleted', subject_id: me }).execute();
        return row;
      });
      mail.accountDeleted(gone);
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
        changed = await retryingTransaction(db, async (trx) => {
          // The member, then the password, then the change: a password change's order (its trigger
          // reaches the change last). A reset's isn't ours to choose and can still deadlock with
          // this; the retry then finds the link void (400).
          const user = await trx.selectFrom('user').select(['email', 'language', 'suspendedAt'])
            .where('id', '=', change.user_id).forUpdate().executeTakeFirst();
          if (!user || user.suspendedAt) throw invalidToken();
          await lockPassword(trx, change.user_id, account.password).catch((error) => {
            if (error.status === 401 || error.code === 'wrong_password') throw invalidToken();
            throw error;
          });
          const pending = await trx.selectFrom('email_change').select('new_email')
            .where('token_hash', '=', change.token_hash).where('expires_at', '>', sql`now()`).forUpdate().executeTakeFirst();
          if (!pending) throw invalidToken();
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
