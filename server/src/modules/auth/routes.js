import { setTimeout as sleep } from 'node:timers/promises';
import { Router } from 'express';
import { ipBlockKey, ipKey } from '../../middleware/rateLimit.js';
import { LIMITS } from './limits.js';
import { parse, schemas } from './schemas.js';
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
export function authRouter({ auth, service, limiter, work, minResponseMs, limits = LIMITS }) {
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
      await limit('registerEmail', input.email);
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
    res.json(user);
  });

  router.post('/auth/verify-email/resend', async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    await withPlace(req, 'later', async (place) => {
      await limit('resendIp', ipKey(req.clientIp));
      await limit('resendBlock', ipBlockKey(req.clientIp));
      await limit('resendEmail', email);
      await acceptThenDo(res, place, 'resend', () => service.resendVerification(email));
    });
  });

  router.post('/auth/login', async (req, res) => {
    const input = parse(schemas.login, req.body);
    const { user, headers } = await withPlace(req, 'now', async (place) => {
      const ip = ipKey(req.clientIp);
      await limit('loginIp', ip);
      await limit('loginBlock', ipBlockKey(req.clientIp));
      await limit('loginEmailIp', input.email, ip);
      await limit('loginEmailBlock', input.email, ipBlockKey(req.clientIp));
      // The same for every email, with an account or not, so it reveals nothing.
      if (await limiter.count(['loginFailures', input.email]) > limits.loginFailures.max) {
        await sleep(await limiter.pace(['loginPace', input.email], limits.loginPace));
      }
      try {
        return await evenTiming(() => place.run(() => service.signIn(input, anonymous(req))));
      } catch (error) {
        if (error.code === 'invalid_credentials') await limiter.allow(['loginFailures', input.email], limits.loginFailures);
        throw error;
      }
    });
    passOnCookies(res, headers);
    res.json(user);
  });

  router.post('/auth/logout', async (req, res) => {
    parse(schemas.logout, req.body);
    passOnCookies(res, await service.signOut(authHeaders(req)));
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
