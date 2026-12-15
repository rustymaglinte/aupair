import { randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { API_PATH } from '../../config.js';

const DAY = 24 * 60 * 60;
export const SESSION_SECONDS = 7 * DAY;
/** However much it's used, a session ends after this. */
export const SESSION_MAX_SECONDS = 30 * DAY;
export const VERIFY_SECONDS = DAY;
export const RESET_SECONDS = 60 * 60;
export const MAX_PASSWORD_LENGTH = 128;
export const MIN_PASSWORD_LENGTH = 8;

/** The header routes.js uses to pass on the address that middleware/proxy.js established. */
export const AUTH_IP_HEADER = 'x-apc-verified-ip';

/**
 * Better Auth does the hashing, tokens, sessions and cookies. Its HTTP handler is
 * deliberately never mounted: routes.js exposes only the flows we use, so endpoints
 * like /update-user, and any added by an upgrade, can't be reached.
 */
export function authOptions({ db, secret, origin, production, mail, logger, afterPasswordReset }) {
  return {
    appName: 'Au Pair Central',
    secret,
    baseURL: origin,
    basePath: `${API_PATH}/auth`,
    database: { db, type: 'postgres', transaction: true },
    telemetry: { enabled: false },
    // Its messages can quote email addresses (a duplicate sign-up does), so never log their text.
    logger: {
      level: 'error',
      log: (level) => logger?.[level === 'error' ? 'error' : 'warn']({ source: 'better-auth' }, 'Better Auth reported a problem'),
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: RESET_SECONDS,
      revokeSessionsOnPasswordReset: true,
      // None of these waits for the email to be sent: how long that takes would reveal who has
      // an account. Some wait for the check of the inbox's limit (index.js).
      sendResetPassword: async ({ user, token }) => { mail?.resetPassword(user, token); },
      // An unconfirmed one is found only when two sign-ups race (service.js replaces it
      // otherwise), and its owner has no account to be told about.
      onExistingUserSignUp: async ({ user }) => { if (user.emailVerified) await mail?.alreadyRegistered(user); },
      // The database has already ended their sessions and links (migration 0003).
      onPasswordReset: async ({ user }) => {
        mail?.passwordChanged(user);
        await afterPasswordReset?.(user);
      },
    },
    emailVerification: {
      expiresIn: VERIFY_SECONDS,
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, token }) => { await mail?.verifyEmail(user, token); },
    },
    // Reset tokens are stored hashed.
    verification: { storeIdentifier: 'hashed' },
    user: {
      additionalFields: {
        // The enum isn't enforced by Better Auth: schemas.js and the database do that.
        accountType: { type: 'string', required: true },
        firstName: { type: 'string', required: true },
        lastName: { type: 'string', required: true },
        language: { type: 'string', required: true },
        adultConfirmedAt: { type: 'date', required: true, input: false, defaultValue: () => new Date() },
        // Set only by the moderation command. Read fresh with every session.
        suspendedAt: { type: 'date', required: false, input: false },
      },
    },
    session: { expiresIn: SESSION_SECONDS, updateAge: DAY },
    // middleware/rateLimit.js does this: Better Auth's doesn't run for server-side calls.
    rateLimit: { enabled: false },
    advanced: {
      cookiePrefix: 'apc',
      useSecureCookies: production,
      disableOriginCheck: false,
      defaultCookieAttributes: { path: API_PATH, httpOnly: true, sameSite: 'lax', secure: production },
      ipAddress: { ipAddressHeaders: [AUTH_IP_HEADER] },
      // Not 'uuid': on Postgres that omits the id and expects a column default.
      database: { generateId: () => randomUUID() },
    },
  };
}

export const createAuth = (options) => betterAuth(authOptions(options));
