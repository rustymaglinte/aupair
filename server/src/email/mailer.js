import { randomUUID } from 'node:crypto';
import { BASE_PATH } from '../config.js';
import { renderEmail } from './templates.js';

// Sending this many means a bot, not members. Alert on the log line (Backend Phase 6).
const ALARM_PER_HOUR = 500;

// Tokens go after "#": browsers don't send that part, so it stays out of every server,
// Worker and CDN log, and out of Referer headers.
const LINKS = {
  verifyEmail: (token) => `verify-email#token=${encodeURIComponent(token)}`,
  alreadyRegistered: () => 'forgot-password',
  resetPassword: (token) => `reset-password#token=${encodeURIComponent(token)}`,
  finishSignUp: () => 'register',
  passwordChanged: () => 'forgot-password',
  confirmEmailChange: (token) => `confirm-email-change#token=${encodeURIComponent(token)}`,
  emailChangeRequested: () => 'forgot-password',
  emailChanged: () => 'contact',
  accountDeleted: () => 'contact',
};

/**
 * One method per email. They return at once: a request must not take longer because an
 * email went out, as that would show which addresses have accounts. `flush()` waits for
 * the ones being sent (on shutdown).
 */
export function createMailer({ send, origin, logger, alarmPerHour = ALARM_PER_HOUR }) {
  const sending = new Set();
  let hour = 0;
  let sentThisHour = 0;

  function watchVolume() {
    const now = Math.floor(Date.now() / 3600000);
    if (now !== hour) [hour, sentThisHour] = [now, 0];
    sentThisHour += 1;
    if (sentThisHour === alarmPerHour) logger.error({ sent: sentThisHour }, 'Unusually many emails this hour: possible abuse');
  }

  function deliver(kind, user, token) {
    watchVolume();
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
    /**
     * Sends one email and waits for it, unlike the account emails: for what isn't stored (the
     * contact form), a failure must reach the sender. Rejects with the transport's error.
     */
    async sendNow({ to, replyTo, subject, text }) {
      watchVolume();
      const id = randomUUID();
      try {
        await send({ id, to, replyTo, subject, text });
      } catch (error) {
        logger.error({ err: error, email: 'contact', emailId: id }, 'Email not sent');
        throw error;
      }
    },
    flush: () => Promise.all([...sending]),
  };
}
