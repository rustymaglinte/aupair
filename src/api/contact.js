// The contact form, delivered by email and stored nowhere (D11).
import { request } from './request.js';

/**
 * Resolves once it was sent. `topic` is one of CONTACT_TOPICS. 502 not_sent when sending
 * failed: show the site's address instead. 429 after 5 an hour.
 */
export const sendContact = ({ name, email, topic, message }, { signal } = {}) =>
  request('POST', '/contact', { body: { name, email, topic, message }, signal });
