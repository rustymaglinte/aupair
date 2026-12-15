import { createRateLimiter } from '../../middleware/rateLimit.js';
import { contactRouter } from './routes.js';

export function createContactModule({ db, secret, mail, contactEmail, logger }) {
  const limiter = createRateLimiter({ db, secret });
  return { router: contactRouter({ mail, limiter, contactEmail, logger }) };
}
