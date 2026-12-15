import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { HttpError } from './errors.js';

export const SECRET_HEADER = 'x-apc-proxy-secret';
export const CLIENT_IP_HEADER = 'x-apc-client-ip';

const digest = (text) => createHash('sha256').update(text).digest();

/**
 * Sets `req.clientIp`, the only client address the app may use.
 *
 * In production the Cloudflare Worker proves itself with the secret and passes the
 * address on. Anything else (someone calling the railway.app address directly, with
 * headers of their choice) is refused. Without a secret, in development, it is the socket's.
 */
export function trustProxy(secret) {
  const expected = secret ? digest(secret) : null;

  return (req, _res, next) => {
    if (!expected) {
      req.clientIp = req.socket.remoteAddress;
      return next();
    }
    const given = req.get(SECRET_HEADER);
    if (!given || !timingSafeEqual(digest(given), expected)) throw new HttpError(403, 'forbidden', 'Forbidden');

    const ip = req.get(CLIENT_IP_HEADER) ?? '';
    // A missing address would put everyone in one rate limit, so refuse it.
    if (!isIP(ip) || ip.includes('%')) throw new HttpError(403, 'forbidden', 'Forbidden');
    req.clientIp = ip;
    return next();
  };
}
