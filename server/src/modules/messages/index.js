import { createRateLimiter } from '../../middleware/rateLimit.js';
import { messagesRouter } from './routes.js';
import { createMessagesService } from './service.js';

export function createMessagesModule({ db, auth, secret }) {
  const limiter = createRateLimiter({ db, secret });
  const service = createMessagesService({ db, limiter });
  return { router: messagesRouter({ auth, service }) };
}
