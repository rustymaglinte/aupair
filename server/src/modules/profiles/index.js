import { createRateLimiter } from '../../middleware/rateLimit.js';
import { profilesRouter } from './routes.js';
import { createProfilesService } from './service.js';

/** `auth` is the auth module's Better Auth instance, for sessions. */
export function createProfilesModule({ db, auth, secret }) {
  const limiter = createRateLimiter({ db, secret });
  const service = createProfilesService({ db });
  return { router: profilesRouter({ auth, service, limiter }) };
}
