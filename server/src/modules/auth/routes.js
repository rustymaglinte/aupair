import { setTimeout as sleep } from 'node:timers/promises';
import { Router } from 'express';
import { ipBlockKey, ipKey } from '../../middleware/rateLimit.js';
import { LIMITS, mailboxKey } from './limits.js';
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
export function authRouter({ auth, service, limiter, work, minResponseMs }) {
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

  // By network, so one network's flood waits in its own line (see work.js).
  const place = (req, lane) => work.reserve(lane, ipBlockKey(req.clientIp));

  async function acceptThenDo(req, res, name, task) {
    place(req, 'later').inBackground(name, task); // 503 here if full, which is the same for any email.
    await sleep(minResponseMs);
    res.status(202).json(ACCEPTED);
  }

  const limit = (name, ...key) => limiter.consume([name, ...key], LIMITS[name]);
  const anonymous = (req) => authHeaders(req, { withCookie: false });

  router.post('/auth/register', async (req, res) => {
    const input = parse(schemas.register, req.body);
    await limit('registerIp', ipKey(req.clientIp));
    await limit('registerBlock', ipBlockKey(req.clientIp));
    await limit('registerMailbox', mailboxKey(input.email));
    const headers = anonymous(req);
    await acceptThenDo(req, res, 'register', () => service.register(input, headers));
  });

  router.post('/auth/verify-email', async (req, res) => {
    const { token, password } = parse(schemas.verifyEmail, req.body);
    await limit('verifyIp', ipKey(req.clientIp));
    const claim = await service.readVerificationToken(token);
    await limit('verifyUser', claim.userId);
    const { user, headers } = await place(req, 'now').run(() => service.verifyEmail(claim, password, anonymous(req)));
    passOnCookies(res, headers);
    res.json(user);
  });

  router.post('/auth/verify-email/resend', async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    await limit('resendIp', ipKey(req.clientIp));
    await limit('resendBlock', ipBlockKey(req.clientIp));
    await limit('resendMailbox', mailboxKey(email));
    await acceptThenDo(req, res, 'resend', () => service.resendVerification(email));
  });

  router.post('/auth/login', async (req, res) => {
    const input = parse(schemas.login, req.body);
    const ip = ipKey(req.clientIp);
    await limit('loginIp', ip);
    await limit('loginBlock', ipBlockKey(req.clientIp));
    await limit('loginEmailIp', input.email, ip);
    await limit('loginEmailBlock', input.email, ipBlockKey(req.clientIp));
    await limit('loginEmail', input.email);
    const { user, headers } = await evenTiming(() => place(req, 'now').run(() => service.signIn(input, anonymous(req))));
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
    await limit('forgotIp', ipKey(req.clientIp));
    await limit('forgotBlock', ipBlockKey(req.clientIp));
    const headers = anonymous(req);
    await acceptThenDo(req, res, 'forgot', () => service.forgotPassword(email, headers));
  });

  router.post('/auth/reset-password', async (req, res) => {
    const input = parse(schemas.resetPassword, req.body);
    await limit('resetIp', ipKey(req.clientIp));
    await place(req, 'now').run(() => service.resetPassword(input, anonymous(req)));
    res.status(204).end();
  });

  router.patch('/me', signedIn, async (req, res) => {
    const changes = parse(schemas.updateAccount, req.body);
    await limit('accountUser', req.user.id);
    res.json(await service.updateAccount(req.user, changes));
  });

  return router;
}
