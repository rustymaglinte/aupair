import { validateContact } from '@aupair/shared/validation';
import { Router } from 'express';
import { HttpError } from '../../middleware/errors.js';
import { ipBlockKey } from '../../middleware/rateLimit.js';
import { parse } from '../../middleware/validate.js';
import { schemas } from './schemas.js';

const HOUR = 60 * 60;

/*
 * Nothing goes to the address typed, so a limit keyed by it would protect no one and would let
 * anyone use up someone else's. The overall cap protects the email quota; anyone can use it up
 * too, so reaching it is logged as an error: that is the alarm.
 */
export const LIMITS = {
  contactBlock: { max: 5, seconds: HOUR },
  contactAll: { max: 100, seconds: 24 * HOUR },
};

/**
 * The contact form (D11): delivered to the site's address, stored nowhere. Sent before the
 * answer, so a failure reaches the visitor (502), and the page can show the address instead.
 * No copy goes to the typed address: that would relay mail to strangers.
 */
export function contactRouter({ mail, limiter, contactEmail, logger }) {
  const router = Router();

  router.post('/contact', async (req, res) => {
    parse(schemas.noQuery, req.query);
    const form = parse(schemas.contact, req.body);
    const errors = validateContact(form);
    if (Object.keys(errors).length) throw new HttpError(400, 'invalid', 'Some fields are not valid', { fields: Object.keys(errors) });

    const block = ['contactBlock', ipBlockKey(req.clientIp)];
    const blockWindow = await limiter.consume(block, LIMITS.contactBlock);
    let allWindow;
    try {
      allWindow = await limiter.consume(['contactAll'], LIMITS.contactAll);
    } catch (error) {
      await limiter.refund(block, blockWindow);
      if (error.status === 429) logger?.error('The contact form reached its daily cap');
      throw error;
    }
    // From the topic code only: what someone typed never reaches a subject line.
    const subject = form.topic === 'safety' ? 'Safety: contact form' : `Contact form: ${form.topic}`;
    const text = `Topic: ${form.topic}\nName: ${form.name}\nEmail: ${form.email}\n\n${form.message}\n`;
    try {
      await mail.sendNow({ to: contactEmail, replyTo: form.email, subject, text });
    } catch {
      await Promise.all([limiter.refund(block, blockWindow), limiter.refund(['contactAll'], allWindow)]);
      throw new HttpError(502, 'not_sent', 'The message could not be sent');
    }
    res.status(202).end();
  });

  return router;
}
