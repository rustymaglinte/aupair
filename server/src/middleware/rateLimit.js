import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';
import { sql } from 'kysely';
import { HttpError } from './errors.js';

/**
 * The address to count by. IPv6 users get a whole /64, so that is one client;
 * IPv4 written as IPv6 is the IPv4 address.
 */
export function ipKey(ip) {
  if (!isIPv6(ip)) return ip;
  // The URL parser gives the one canonical spelling, with IPv4 tails turned into hex.
  const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right].map((group) => parseInt(group, 16));

  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.');
  }
  return `${groups.slice(0, 4).map((group) => group.toString(16)).join(':')}::/64`;
}

/**
 * Fixed-window limits in Postgres, so they hold across restarts and instances.
 * `consume([name, value], { max, seconds })` throws 429 once over the limit.
 * Keys are keyed hashes: the table holds no email or IP address.
 */
export function createRateLimiter({ db, secret }) {
  return {
    async consume(parts, { max, seconds }) {
      const key = createHmac('sha256', secret).update(`rate-limit:${JSON.stringify(parts)}`).digest('base64url');
      const { rows } = await sql`
        insert into rate_limit as r (key, count, reset_at)
        values (${key}, 1, now() + make_interval(secs => ${seconds}))
        on conflict (key) do update set
          count = case when r.reset_at <= now() then 1 else least(r.count + 1, ${max + 1}) end,
          reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
        returning count, ceil(extract(epoch from reset_at - now()))::int as wait
      `.execute(db);

      const { count, wait } = rows[0];
      if (count <= max) return;
      throw new HttpError(429, 'too_many_requests', 'Too many attempts. Try again later.', {
        retryAfter: Math.max(1, wait),
      });
    },
  };
}
