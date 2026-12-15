import { describe, expect, it, vi } from 'vitest';
import { createMailer } from '../src/email/mailer.js';
import { EMAIL_KINDS, renderEmail } from '../src/email/templates.js';
import { resendTransport } from '../src/email/transports.js';
import { createLogger } from '../src/logger.js';

const origin = 'https://rustymaglinte.com';
const user = { email: 'maria@example.com', language: 'en', name: 'PAY GCASH 0917', firstName: 'PAY GCASH 0917' };

describe('templates', () => {
  it.each(EMAIL_KINDS)('%s exists in both languages, with the link', (kind) => {
    const link = `${origin}/aupaircentral/x`;
    const en = renderEmail(kind, 'en', link);
    const fil = renderEmail(kind, 'fil', link);
    expect(en.text).toContain(link);
    expect(fil.text).toContain(link);
    expect(fil.subject).not.toBe(en.subject);
  });
});

describe('mailer', () => {
  it.each(EMAIL_KINDS)('%s repeats nothing the person typed', async (kind) => {
    const send = vi.fn(async () => {});
    const mailer = createMailer({ send, origin, logger: createLogger('silent') });
    mailer[kind](user, 'tok');
    await mailer.flush();
    const [[email]] = send.mock.calls;
    expect(email.to).toBe(user.email);
    expect(`${email.subject}${email.text}`).not.toContain('GCASH');
  });

  it('puts tokens after the # so no server sees them', async () => {
    const send = vi.fn(async () => {});
    const mailer = createMailer({ send, origin, logger: createLogger('silent') });
    mailer.verifyEmail(user, 'verify-token');
    mailer.resetPassword(user, 'reset-token');
    await mailer.flush();
    expect(send.mock.calls[0][0].text).toContain(`${origin}/aupaircentral/verify-email#token=verify-token`);
    expect(send.mock.calls[1][0].text).toContain(`${origin}/aupaircentral/reset-password#token=reset-token`);
  });

  it("doesn't wait for sending", () => {
    const mailer = createMailer({ send: () => new Promise(() => {}), origin, logger: createLogger('silent') });
    expect(mailer.verifyEmail(user, 'tok')).toBeUndefined();
  });

  it('logs a failure without the address or the link', async () => {
    const lines = [];
    const mailer = createMailer({
      send: async () => { throw new Error('rejected maria@example.com'); },
      origin,
      logger: createLogger('info', { write: (line) => lines.push(line) }),
    });
    mailer.resetPassword(user, 'secret-token');
    await mailer.flush();
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toMatch(/maria@|secret-token/);
  });
});

describe('Resend', () => {
  const email = { id: 'id-1', to: user.email, subject: 'Hi', text: 'Body' };
  const transport = (...statuses) => {
    const fetch = vi.fn(async () => {
      const status = statuses.shift();
      if (status === 0) throw new TypeError('fetch failed');
      return new Response('{}', { status });
    });
    return { fetch, send: resendTransport({ apiKey: 'test-key', from: 'APC <hello@example.com>', fetch, retryAfter: [1, 1] }) };
  };

  it('posts plain text with an idempotency key', async () => {
    const { fetch, send } = transport(200);
    await send(email);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({ authorization: 'Bearer test-key', 'idempotency-key': 'id-1' });
    expect(JSON.parse(init.body)).toEqual({ from: 'APC <hello@example.com>', to: [user.email], subject: 'Hi', text: 'Body' });
  });

  it('passes a reply-to address when there is one', async () => {
    const { fetch, send } = transport(200);
    await send({ ...email, replyTo: 'lorna@example.com' });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ reply_to: 'lorna@example.com' });
  });

  it('retries what may pass, under the same key', async () => {
    const { fetch, send } = transport(0, 503, 200);
    await send(email);
    expect(fetch.mock.calls.map(([, init]) => init.headers['idempotency-key'])).toEqual(['id-1', 'id-1', 'id-1']);
  });

  it('gives up at once on a refusal', async () => {
    const { fetch, send } = transport(403);
    await expect(send(email)).rejects.toMatchObject({ code: 'RESEND_403' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('gives up after the retries', async () => {
    const { fetch, send } = transport(500, 500, 500);
    await expect(send(email)).rejects.toMatchObject({ code: 'RESEND_500' });
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
