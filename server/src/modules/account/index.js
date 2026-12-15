import { createRateLimiter } from '../../middleware/rateLimit.js';
import { createReauth } from './reauth.js';
import { accountRouter } from './routes.js';
import { createAccountService } from './service.js';

/** `authModule` is what createAuthModule returned: its work queue, sign-in and device cookies. */
export function createAccountModule({ db, authModule, secret, mail }) {
  const { auth, work, service: authService, devices } = authModule;
  const limiter = createRateLimiter({ db, secret });
  const withPassword = createReauth({ auth, db, limiter, work });
  const service = createAccountService({ auth, db, mail, authService });
  return { router: accountRouter({ auth, service, withPassword, devices }) };
}
