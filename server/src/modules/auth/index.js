import { createWork } from '../../work.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { createAuth } from './auth.js';
import { authRouter } from './routes.js';
import { createAuthService } from './service.js';

// Comfortably longer than one password hash plus its queries.
const MIN_RESPONSE_MS = 600;

export function createAuthModule({ db, secret, origin, production, mail, logger, minResponseMs = MIN_RESPONSE_MS, workOptions }) {
  const limiter = createRateLimiter({ db, secret });
  const work = createWork({ logger, ...workOptions });
  // Whoever ran up the guesses or the requests, the member has now proven the inbox is theirs,
  // and the reset voided every link they were sent.
  const afterPasswordReset = (user) => Promise.all([['loginEmail', user.email], ['forgotEmail', user.email]].map((key) => limiter.clear(key)))
    .catch((error) => logger.error({ err: error }, 'Could not clear the limits after a reset'));
  const auth = createAuth({ db, secret, origin, production, mail, logger, afterPasswordReset });
  const service = createAuthService({ auth, db, mail, secret, limiter });
  return { auth, settled: work.settled, router: authRouter({ auth, service, limiter, work, minResponseMs }) };
}
