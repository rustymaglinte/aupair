import { createWork } from '../../work.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { createAuth } from './auth.js';
import { deviceCookies } from './device.js';
import { authRouter } from './routes.js';
import { LIMITS, mailboxKey } from './limits.js';
import { createAuthService } from './service.js';

// Comfortably longer than one password hash plus its queries.
const MIN_RESPONSE_MS = 600;

export function createAuthModule({ db, secret, origin, production, mail, logger, minResponseMs = MIN_RESPONSE_MS, workOptions, limits }) {
  const limiter = createRateLimiter({ db, secret });
  const work = createWork({ logger, ...workOptions });
  // Whoever ran up the guesses or the requests, the member has now proven the inbox is theirs,
  // and the reset voided every link they were sent.
  const afterPasswordReset = (user) => Promise.all(['loginFailures', 'loginPace', 'forgotEmail'].map((name) => limiter.clear([name, user.email])))
    .catch((error) => logger.error({ err: error }, 'Could not clear the limits after a reset'));
  // Sign-up emails to one inbox are capped when they are sent (limits.js).
  const capped = (kind) => async (user, token) => {
    try {
      const inbox = mailboxKey(user.email);
      const [name, key] = user.email === inbox ? ['signUpAddress', inbox] : ['signUpMailbox', inbox];
      if (await limiter.allow([name, key], LIMITS[name])) mail[kind](user, token);
    } catch (error) {
      logger.error({ err: error, email: kind }, 'Could not check the limit, so the email was not sent');
    }
  };
  const mailer = { ...mail, verifyEmail: capped('verifyEmail'), alreadyRegistered: capped('alreadyRegistered') };
  const auth = createAuth({ db, secret, origin, production, mail: mailer, logger, afterPasswordReset });
  const service = createAuthService({ auth, db, mail: mailer, secret, limiter });
  const devices = deviceCookies({ db, secret, production, limiter });
  return {
    auth,
    // For the account module: the same work queue, sign-in and device cookies.
    work,
    service,
    devices,
    minResponseMs,
    settled: work.settled,
    stop: work.stop,
    router: authRouter({ auth, service, limiter, work, devices, minResponseMs, limits: { ...LIMITS, ...limits } }),
  };
}
