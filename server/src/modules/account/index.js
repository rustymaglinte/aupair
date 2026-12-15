import { createRateLimiter } from '../../middleware/rateLimit.js';
import { createReauth } from './reauth.js';
import { accountRouter } from './routes.js';
import { createAccountService } from './service.js';

/**
 * `authModule` is what createAuthModule returned: its work queue, sign-in, device cookies and
 * timing floor, so account work waits in the same lines as sign-in.
 */
export function createAccountModule({ db, authModule, secret, mail, logger }) {
  const { auth, work, service: authService, devices, minResponseMs } = authModule;
  const limiter = createRateLimiter({ db, secret });
  const withPassword = createReauth({ auth, db, limiter, work });
  const service = createAccountService({ auth, db, mail, authService, limiter, logger });
  return { router: accountRouter({ auth, db, service, withPassword, devices, work, limiter, minResponseMs }) };
}
