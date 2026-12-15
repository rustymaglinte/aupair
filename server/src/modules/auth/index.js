import { createWork } from '../../work.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { createAuth } from './auth.js';
import { authRouter } from './routes.js';
import { createAuthService } from './service.js';

// Comfortably longer than one password hash plus its queries.
const MIN_RESPONSE_MS = 600;

export function createAuthModule({ db, secret, origin, production, mail, logger, minResponseMs = MIN_RESPONSE_MS }) {
  const auth = createAuth({ db, secret, origin, production, mail, logger });
  const limiter = createRateLimiter({ db, secret });
  const work = createWork({ logger });
  const service = createAuthService({ auth, db, mail, secret });
  return { auth, settled: work.settled, router: authRouter({ auth, service, limiter, work, minResponseMs }) };
}
