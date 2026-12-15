import { createRateLimiter } from '../../middleware/rateLimit.js';
import { safetyRouter } from './routes.js';
import { createSafetyService } from './service.js';

export function createSafetyModule({ db, auth, secret }) {
  const limiter = createRateLimiter({ db, secret });
  return { router: safetyRouter({ auth, service: createSafetyService({ db, limiter }) }) };
}
