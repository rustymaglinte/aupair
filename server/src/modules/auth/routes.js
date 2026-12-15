import { setTimeout as sleep } from 'node:timers/promises';
import { Router } from 'express';
import { ipBlockKey, ipKey } from '../../middleware/rateLimit.js';
import { LIMITS } from './limits.js';
import { parse } from '../../middleware/validate.js';
import { schemas } from './schemas.js';
import { authHeaders, loadUser, passOnCookies, requireUser, toUser } from './session.js';

const ACCEPTED = { status: 'check_email' };

/**
 * Every auth endpoint there is.
 *
 * Those that could reveal whether an email has an account:
 * - sign-up, resend and forgot answer at `minResponseMs` and do the work separately,
 *   so a busy server doesn't make the work visible in the timing;
 * - sign-in does equal work either way, and takes at least that long.
 */
export function authRouter({ auth, service, limiter, work, devices, minResponseMs, limits = LIMITS }) {
  const router = Router();
  const signedIn = requireUser(auth);

  async function evenTiming(task) {
    const floor = sleep(minResponseMs);
    try {
      return await task();
    } finally {
      await floor;
    }
  }

  /**
   * Runs `task` holding a place in the work queue, taken before anything else. A busy server
   * answers 503 before any of the caller's limits is spent, so a short burst of 503s can't
   * turn into an hour of 429s. By network, so one network's flood waits in its own line.
   */
  async function withPlace(req, lane, task) {
    const place = work.reserve(lane, ipBlockKey(req.clientIp));
    try {
      return await task(place);
    } finally {
      place.release();
    }
  }

  async function acceptThenDo(res, place, name, task) {
    place.inBackground(name, task);
    await sleep(minResponseMs);
    res.status(202).json(ACCEPTED);
  }

  const limit = (name, ...key) => limiter.consume([name, ...key], limits[name]);
  const anonymous = (req) => authHeaders(req, { withCookie: false });

  router.post('/auth/register', async (req, res) => {
    const input = parse(schemas.register, req.body);
    await withPlace(req, 'later', async (place) => {
      await limit('registerIp', ipKey(req.clientIp));
      await limit('registerBlock', ipBlockKey(req.clientIp));
      await limit('signUpEmailBlock', input.email, ipBlockKey(req.clientIp));
      const headers = anonymous(req);
      await acceptThenDo(res, place, 'register', () => service.register(input, headers));
    });
  });

  router.post('/auth/verify-email', async (req, res) => {
    const { token, password } = parse(schemas.verifyEmail, req.body);
    const { user, headers } = await withPlace(req, 'now', async (place) => {
      await limit('verifyIp', ipKey(req.clientIp));
      const claim = await service.readVerificationToken(token);
      await limit('verifyUser', claim.userId);
      return place.run(() => service.verifyEmail(claim, password, anonymous(req)));
    });
    passOnCookies(res, headers);
    await devices.remember(req, res, user.email);
    res.json(user);
  });

  router.post('/auth/verify-email/resend', async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    await withPlace(req, 'later', async (place) => {
      await limit('resendIp', ipKey(req.clientIp));
      await limit('resendBlock', ipBlockKey(req.clientIp));
      await limit('signUpEmailBlock', email, ipBlockKey(req.clientIp));
      await acceptThenDo(res, place, 'resend', () => service.resendVerification(email));
    });
  });

  router.post('/auth/login', async (req, res) => {
    const input = parse(schemas.login, req.body);
    const { user, headers } = await withPlace(req, 'now', async (place) => {
      const ip = ipKey(req.clientIp);
      await limit('loginIp', ip);
      await limit('loginBlock', ipBlockKey(req.clientIp));

      // Counted before the password is checked, so attempts at once can't slip past the count,
      // and given back unless it was wrong: a member signing in, or a turn refused, costs nothing.
      const counted = [];
      let wrong = false;
      try {
        counted.push([['loginEmailIp', input.email, ip], await limit('loginEmailIp', input.email, ip)]);
        const block = ['loginEmailBlock', input.email, ipBlockKey(req.clientIp)];
        counted.push([block, await limit(...block)]);
        const { count: failures, window } = await limiter.tally(['loginFailures', input.email], limits.loginFailures);
        counted.push([['loginFailures', input.email], window]);
        // The same for every email, with an account or not, so it reveals nothing.
        if (failures > limits.loginFailures.max) {
          const device = await devices.recognize(req, input.email);
          if (device) counted.push([device.key, device.window]);
          else await limiter.pace(['loginPace', input.email], limits.loginPace);
        }
        return await evenTiming(() => place.run(() => service.signIn(input, anonymous(req))));
      } catch (error) {
        wrong = error.code === 'invalid_credentials';
        throw error;
      } finally {
        if (!wrong) {
          await Promise.all(counted.map(([key, counting]) => limiter.refund(key, counting)))
            .catch((error) => req.log.error({ err: error }, 'Could not give back the sign-in limits'));
        }
      }
    });
    passOnCookies(res, headers);
    await devices.remember(req, res, input.email);
    res.json(user);
  });

  router.post('/auth/logout', async (req, res) => {
    parse(schemas.logout, req.body);
    const { email, headers } = await service.signOut(authHeaders(req));
    passOnCookies(res, headers);
    await devices.forget(req, res, email);
    res.status(204).end();
  });

  router.get('/auth/me', async (req, res) => {
    const user = await loadUser(auth, req, res);
    res.json(user ? toUser(user) : null);
  });

  router.post('/auth/forgot-password', async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    await withPlace(req, 'later', async (place) => {
      await limit('forgotIp', ipKey(req.clientIp));
      await limit('forgotBlock', ipBlockKey(req.clientIp));
      const headers = anonymous(req);
      await acceptThenDo(res, place, 'forgot', () => service.forgotPassword(email, headers));
    });
  });

  router.post('/auth/reset-password', async (req, res) => {
    const input = parse(schemas.resetPassword, req.body);
    await withPlace(req, 'now', async (place) => {
      await limit('resetIp', ipKey(req.clientIp));
      await place.run(() => service.resetPassword(input, anonymous(req)));
    });
    res.status(204).end();
  });

  router.patch('/me', signedIn, async (req, res) => {
    const changes = parse(schemas.updateAccount, req.body);
    await limit('accountUser', req.user.id);
    res.json(await service.updateAccount(req.user, changes));
  });

  return router;
}
