import { setTimeout as sleep } from 'node:timers/promises';
import { Router } from 'express';
import { HttpError } from '../../middleware/errors.js';
import { ipBlockKey, ipKey } from '../../middleware/rateLimit.js';
import { parse } from '../../middleware/validate.js';
import { authHeaders, passOnCookies, requireUser } from '../auth/session.js';
import { LIMITS } from './limits.js';
import { schemas } from './schemas.js';

/** The member's own account. Each change that could hand it over asks for the password again. */
export function accountRouter({ auth, service, withPassword, devices, work, limiter, minResponseMs }) {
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

  /**
   * 202 whether or not the address is taken, at the same time either way: the work happens
   * after the answer, in a place of the 'later' lane taken once the password was right.
   */
  router.post('/me/email', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    const { password, newEmail } = parse(schemas.changeEmail, req.body);
    if (newEmail === req.user.email) throw new HttpError(400, 'invalid', 'Some fields are not valid', { fields: ['newEmail'] });
    const hash = await withPassword(req, password, async (checked) => checked, {
      limits: [
        [['changeEmailUser', req.user.id], LIMITS.changeEmailUser],
        [['changeEmailBlock', newEmail, ipBlockKey(req.clientIp)], LIMITS.changeEmailBlock],
      ],
    });
    const place = work.reserve('later', ipBlockKey(req.clientIp));
    try {
      place.inBackground('changeEmail', () => service.requestEmailChange(req.user, newEmail, hash));
      await sleep(minResponseMs);
    } finally {
      place.release();
    }
    res.status(202).json({ status: 'check_email' });
  });

  // No session: the link may be opened in another browser. The password stands in for it.
  router.post('/auth/confirm-email-change', async (req, res) => {
    parse(schemas.noQuery, req.query);
    const { token, password } = parse(schemas.confirmEmailChange, req.body);
    const place = work.reserve('now', ipBlockKey(req.clientIp));
    try {
      await limiter.consume(['confirmEmailChangeIp', ipKey(req.clientIp)], LIMITS.confirmEmailChangeIp);
      const change = await service.findEmailChange(token);
      await limiter.consume(['confirmEmailChangeUser', change.user_id], LIMITS.confirmEmailChangeUser);
      await place.run(() => service.confirmEmailChange(change, password));
    } finally {
      place.release();
    }
    res.status(204).end();
  });

  return router;
}
