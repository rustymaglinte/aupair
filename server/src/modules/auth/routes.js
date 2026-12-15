import { setTimeout as sleep } from 'node:timers/promises';
import { Router } from 'express';
import { ipKey } from '../../middleware/rateLimit.js';
import { LIMITS } from './limits.js';
import { parse, schemas } from './schemas.js';
import { authHeaders, loadUser, passOnCookies, requireUser, toUser } from './session.js';

const ACCEPTED = { status: 'check_email' };

/**
 * Every auth endpoint there is.
 *
 * Those that could reveal whether an email has an account take at least `minResponseMs`,
 * however they end, so the timing doesn't tell either.
 */
export function authRouter({ auth, service, limiter, minResponseMs }) {
  const router = Router();
  const signedIn = requireUser(auth);

  async function evenTiming(work) {
    const floor = sleep(minResponseMs);
    try {
      return await work();
    } finally {
      await floor;
    }
  }

  const limit = (name, ...key) => limiter.consume([name, ...key], LIMITS[name]);
  const anonymous = (req) => authHeaders(req, { withCookie: false });

  async function limitEmail(req, email) {
    await limit('emailIp', ipKey(req.clientIp));
    await limit('emailTo', email);
  }

  router.post('/auth/register', async (req, res) => {
    const input = parse(schemas.register, req.body);
    await limit('registerIp', ipKey(req.clientIp));
    await limit('emailTo', input.email);
    await evenTiming(() => service.register(input, anonymous(req)));
    res.status(202).json(ACCEPTED);
  });

  router.post('/auth/verify-email', async (req, res) => {
    const { token, password } = parse(schemas.verifyEmail, req.body);
    await limit('verifyIp', ipKey(req.clientIp));
    const claim = await service.readVerificationToken(token);
    await limit('verifyUser', claim.userId);
    const { user, headers } = await service.verifyEmail(claim, password, anonymous(req));
    passOnCookies(res, headers);
    res.json(user);
  });

  router.post('/auth/verify-email/resend', async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    await limitEmail(req, email);
    await evenTiming(() => service.resendVerification(email, anonymous(req)));
    res.status(202).json(ACCEPTED);
  });

  router.post('/auth/login', async (req, res) => {
    const input = parse(schemas.login, req.body);
    const ip = ipKey(req.clientIp);
    await limit('loginIp', ip);
    await limit('loginEmailIp', input.email, ip);
    await limit('loginEmail', input.email);
    const { user, headers } = await evenTiming(() => service.signIn(input, anonymous(req)));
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
    await limitEmail(req, email);
    await evenTiming(() => service.forgotPassword(email, anonymous(req)));
    res.status(202).json(ACCEPTED);
  });

  router.post('/auth/reset-password', async (req, res) => {
    const input = parse(schemas.resetPassword, req.body);
    await limit('resetIp', ipKey(req.clientIp));
    await service.resetPassword(input, anonymous(req));
    res.status(204).end();
  });

  router.patch('/me', signedIn, async (req, res) => {
    const changes = parse(schemas.updateAccount, req.body);
    await limit('accountUser', req.user.id);
    res.json(await service.updateAccount(req.user, changes));
  });

  return router;
}
