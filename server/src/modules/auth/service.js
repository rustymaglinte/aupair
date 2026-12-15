import { createEmailVerificationToken, isAPIError } from 'better-auth/api';
import { verifyJWT } from 'better-auth/crypto';
import { HttpError } from '../../middleware/errors.js';
import { VERIFY_SECONDS } from './auth.js';
import { LIMITS, mailboxKey } from './limits.js';
import { toUser } from './session.js';

const invalidToken = () => new HttpError(400, 'invalid_token', 'This link is invalid or has expired');
const wrongLogin = () => new HttpError(401, 'invalid_credentials', 'Wrong email or password, or the email is not confirmed yet');
const DEADLOCK = '40P01';
const hasCode = (error, ...codes) => isAPIError(error) && codes.includes(error.body?.code);

export function createAuthService({ auth, db, mail, secret, limiter }) {
  const findByEmail = (email) =>
    db.selectFrom('user').selectAll().where('email', '=', email).executeTakeFirst();

  const passwordHash = (email) => db.selectFrom('account')
    .innerJoin('user', 'user.id', 'account.userId')
    .select('account.password')
    .where('user.email', '=', email)
    .where('account.providerId', '=', 'credential');

  async function signIn({ email, password }, headers) {
    const before = await passwordHash(email).executeTakeFirst();
    let result;
    try {
      result = await auth.api.signInEmail({ body: { email, password }, headers, returnHeaders: true });
    } catch (error) {
      // "Not confirmed" answers the same: anyone can sign up with someone's email and a password
      // of their own, then learn from a different answer whether that person is a member.
      if (hasCode(error, 'INVALID_EMAIL_OR_PASSWORD', 'EMAIL_NOT_VERIFIED')) throw wrongLogin();
      throw error;
    }

    // A reset may have committed while the old password was being hashed. The share lock waits
    // for one that is committing; one that comes later deletes this session itself.
    const after = await passwordHash(email).forShare('account').executeTakeFirst();
    if (!after || after.password !== before?.password) {
      await db.deleteFrom('session').where('token', '=', result.response.token).execute();
      throw wrongLogin();
    }
    return { user: toUser(result.response.user), headers: result.headers };
  }

  return {
    signIn,

    /**
     * Always ends the same way, whether the email is new, waiting to be confirmed or taken.
     *
     * An unconfirmed sign-up is replaced, not kept: anyone can make one with someone else's
     * email, and the owner of that inbox must not inherit their password, name or role.
     */
    async register({ role, firstName, lastName, email, password, language }, headers) {
      await db.deleteFrom('user').where('email', '=', email).where('emailVerified', '=', false).execute();
      try {
        await auth.api.signUpEmail({
          headers,
          body: { email, password, name: `${firstName} ${lastName}`, firstName, lastName, accountType: role, language },
        });
      } catch (error) {
        // Two sign-ups at once: one wins on the unique email, the other answers the same.
        if (hasCode(error, 'FAILED_TO_CREATE_USER') && (await findByEmail(email))) return;
        throw error;
      }
    },

    /** Who a confirmation link is for, or a 400. */
    async readVerificationToken(token) {
      const claims = await verifyJWT(token, secret);
      const valid = typeof claims?.userId === 'string' && typeof claims.email === 'string'
        && !claims.updateTo && !claims.requestType;
      if (!valid) throw invalidToken();
      return { userId: claims.userId, email: claims.email };
    },

    /**
     * Confirming takes the password as well as the link, then signs in.
     * - Someone who signed up with your email can't get you to activate their password.
     * - Mail scanners that open links can't confirm anything.
     */
    async verifyEmail({ userId, email }, password, headers) {
      const context = await auth.$context;
      const found = await context.internalAdapter.findUserByEmail(email, { includeAccounts: true });
      if (found?.user.id !== userId) throw invalidToken();

      const hash = found.accounts.find((account) => account.providerId === 'credential')?.password;
      if (!hash || !(await context.password.verify({ hash, password }))) {
        throw new HttpError(401, 'invalid_credentials', 'Wrong password');
      }
      // By id, so a sign-up that replaced this one meanwhile isn't confirmed instead.
      const updated = await db.updateTable('user')
        .set({ emailVerified: true, updatedAt: new Date() })
        .where('id', '=', userId)
        .where('email', '=', email)
        .returning('id')
        .executeTakeFirst();
      if (!updated) throw invalidToken();

      return signIn({ email, password }, headers);
    },

    /**
     * Ours, not Better Auth's: its version sleeps out a 500 ms floor while holding a work slot.
     * This runs after the answer went out, so its timing shows nothing anyway.
     */
    async resendVerification(email) {
      const user = await findByEmail(email);
      if (!user || user.emailVerified) return;
      const token = await createEmailVerificationToken(secret, email, undefined, VERIFY_SECONDS, { userId: user.id });
      mail.verifyEmail(user, token);
    },

    async forgotPassword(email, headers) {
      const user = await findByEmail(email);
      if (!user) return;
      // Resetting an unconfirmed sign-up would hand over whatever role and name its creator chose.
      if (!user.emailVerified) {
        if (await limiter.allow(['finishSignUpMailbox', mailboxKey(email)], LIMITS.finishSignUpMailbox)) mail.finishSignUp(user);
        return;
      }
      // Counted only now, so nobody can use up a member's resets with requests that send nothing.
      if (await limiter.allow(['forgotEmail', email], LIMITS.forgotEmail)) {
        await auth.api.requestPasswordReset({ body: { email }, headers });
      }
    },

    async resetPassword({ token, password }, headers) {
      const reset = () => auth.api.resetPassword({ body: { token, newPassword: password }, headers });
      try {
        try {
          await reset();
        } catch (error) {
          // Two of a member's links used at once: Postgres rolls one back, whose link is then void.
          if ((error?.code ?? error?.cause?.code) !== DEADLOCK) throw error;
          await reset();
        }
      } catch (error) {
        if (hasCode(error, 'INVALID_TOKEN', 'USER_NOT_FOUND')) throw invalidToken();
        throw error;
      }
    },

    /** Better Auth's sign-out reports success when the delete fails, so delete it first ourselves. */
    async signOut(headers) {
      const session = await auth.api.getSession({ headers, query: { disableRefresh: true } });
      if (session) await db.deleteFrom('session').where('token', '=', session.session.token).execute();
      const result = await auth.api.signOut({ headers, returnHeaders: true });
      return result.headers;
    },

    async updateAccount(user, changes) {
      // In one statement, so two changes at once can't leave `name` out of step.
      const row = await db.updateTable('user')
        .set((eb) => {
          const first = changes.firstName === undefined ? eb.ref('firstName') : eb.val(changes.firstName);
          const last = changes.lastName === undefined ? eb.ref('lastName') : eb.val(changes.lastName);
          return { firstName: first, lastName: last, name: eb.fn('concat_ws', [eb.cast(eb.val(' '), 'text'), eb.cast(first, 'text'), eb.cast(last, 'text')]), updatedAt: new Date() };
        })
        .where('id', '=', user.id)
        .returningAll()
        .executeTakeFirst();
      if (!row) throw new HttpError(401, 'unauthorized', 'Not signed in');
      return toUser(row);
    },
  };
}
