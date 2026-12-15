import { setTimeout as sleep } from 'node:timers/promises';

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 8000;
const RETRY_AFTER_MS = [500, 2000];

/** Sends through Resend's HTTP API. Retries what may pass, under one idempotency key. */
export function resendTransport({ apiKey, from, fetch = globalThis.fetch, retryAfter = RETRY_AFTER_MS }) {
  return async ({ id, to, replyTo, subject, text }) => {
    for (let attempt = 0; ; attempt += 1) {
      let status;
      try {
        const response = await fetch(RESEND_URL, {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', 'idempotency-key': id },
          body: JSON.stringify({ from, to: [to], subject, text, ...(replyTo && { reply_to: replyTo }) }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.ok) return;
        status = response.status;
      } catch {
        status = 0; // Network failure or timeout.
      }
      const mayPass = status === 0 || status === 429 || status >= 500;
      if (!mayPass || attempt >= retryAfter.length) {
        // Only the status: Resend's reply can quote the recipient.
        throw Object.assign(new Error('Sending email failed'), { code: `RESEND_${status}` });
      }
      await sleep(retryAfter[attempt]);
    }
  };
}

/** Development only: prints the email, link included, instead of sending it. */
export function consoleTransport({ write = (text) => process.stdout.write(text) } = {}) {
  return async ({ to, replyTo, subject, text }) => {
    write(`\n--- email (development, not sent) ---\nTo: ${to}\n${replyTo ? `Reply-To: ${replyTo}\n` : ''}Subject: ${subject}\n\n${text}---\n`);
  };
}
