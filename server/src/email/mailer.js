import { randomUUID } from 'node:crypto';
import { BASE_PATH } from '../config.js';
import { renderEmail } from './templates.js';

// Tokens go after "#": browsers don't send that part, so it stays out of every server,
// Worker and CDN log, and out of Referer headers.
const LINKS = {
  verifyEmail: (token) => `verify-email#token=${encodeURIComponent(token)}`,
  alreadyRegistered: () => 'forgot-password',
  resetPassword: (token) => `reset-password#token=${encodeURIComponent(token)}`,
  finishSignUp: () => 'register',
  passwordChanged: () => 'forgot-password',
};

/**
 * One method per email. They return at once: a request must not take longer because an
 * email went out, as that would show which addresses have accounts. `flush()` waits for
 * the ones being sent (on shutdown).
 */
export function createMailer({ send, origin, logger }) {
  const sending = new Set();

  function deliver(kind, user, token) {
    const id = randomUUID();
    const link = `${origin}${BASE_PATH}/${LINKS[kind](token)}`;
    const email = { id, to: user.email, ...renderEmail(kind, user.language, link) };
    const job = Promise.resolve()
      .then(() => send(email))
      .catch((error) => logger.error({ err: error, email: kind, emailId: id }, 'Email not sent'))
      .finally(() => sending.delete(job));
    sending.add(job);
  }

  return {
    ...Object.fromEntries(Object.keys(LINKS).map((kind) => [kind, (user, token) => deliver(kind, user, token)])),
    flush: () => Promise.all([...sending]),
  };
}
