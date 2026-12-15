import { Router } from 'express';
import { parse } from '../../middleware/validate.js';
import { authHeaders, passOnCookies, requireUser } from '../auth/session.js';
import { schemas } from './schemas.js';

/** The member's own account. Each change that could hand it over asks for the password again. */
export function accountRouter({ auth, service, withPassword, devices }) {
  const router = Router();
  const signedIn = requireUser(auth);

  router.post('/me/password', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    const { password, newPassword } = parse(schemas.changePassword, req.body);
    const { user, headers } = await withPassword(req, password, (hash) =>
      service.changePassword(req.user, newPassword, hash, authHeaders(req, { withCookie: false })));
    passOnCookies(res, headers);
    // The old device cookie was tied to the old password.
    await devices.remember(req, res, user.email);
    res.json(user);
  });

  return router;
}
