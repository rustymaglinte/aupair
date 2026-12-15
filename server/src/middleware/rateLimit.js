import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';
import { sql } from 'kysely';
import { HttpError } from './errors.js';

/**
 * The address to count by. IPv6 users get a whole /64, so that is one client;
 * IPv4 written as IPv6 is the IPv4 address.
 */
export function ipKey(ip) {
  return networkKey(ip, 4);
}

/** One provider can give a person a whole /48: 65,536 of the /64s that ipKey counts. */
export function ipBlockKey(ip) {
  return networkKey(ip, 3);
}

function networkKey(ip, size) {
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
  return `${groups.slice(0, size).map((group) => group.toString(16)).join(':')}::/${size * 16}`;
}

/**
 * Spends several limits, `[[parts, rule], …]`, in order. If one refuses, those already spent
 * are given back before the 429 goes out. Resolves to `{ refund }`, which gives them all back.
 */
export async function consumeAll(limiter, entries) {
  const spent = [];
  const refund = () => Promise.all(spent.map(([parts, window]) => limiter.refund(parts, window)));
  try {
    for (const [parts, rule] of entries) spent.push([parts, await limiter.consume(parts, rule)]);
  } catch (error) {
    await refund();
    throw error;
  }
  return { refund };
}

/**
 * Fixed-window limits in Postgres, so they hold across restarts and instances.
 * `consume([name, value], { max, seconds })` throws 429 once over the limit;
 * `allow` resolves false instead; `clear` starts a key again.
 * `tally` and `refund` count what may be given back; `pace` spaces out what is let through.
 * Keys are keyed hashes: the table holds no email or IP address.
 */
export function createRateLimiter({ db, secret }) {
  const keyFor = (parts) => createHmac('sha256', secret).update(`rate-limit:${JSON.stringify(parts)}`).digest('base64url');

  async function add(parts, { max, seconds }) {
    const { rows } = await sql`
      insert into rate_limit as r (key, count, reset_at)
      values (${keyFor(parts)}, 1, now() + make_interval(secs => ${seconds}))
      on conflict (key) do update set
        count = case when r.reset_at <= now() then 1 else least(r.count + 1, ${max + 1}) end,
        reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
      returning count, ceil(extract(epoch from reset_at - now()))::int as wait, reset_at::text as window
    `.execute(db);
    return rows[0];
  }

  return {
    /** Resolves to the window it was counted in (for `refund`). */
    async consume(parts, rule) {
      const { count: used, wait, window } = await add(parts, rule);
      if (used <= rule.max) return window;
      throw new HttpError(429, 'too_many_requests', 'Too many attempts. Try again later.', {
        retryAfter: Math.max(1, wait),
      });
    },

    async allow(parts, rule) {
      return (await add(parts, rule)).count <= rule.max;
    },

    /**
     * Counts one without a cap, so that `refund` keeps the count exact, and resolves to
     * `{ count, window }`. For counts given back when the attempt turns out not to count.
     */
    async tally(parts, { seconds }) {
      const { count, window } = await add(parts, { max: 2 ** 30, seconds });
      return { count, window };
    },

    /** Uses a key up for `seconds`, from now. */
    async exhaust(parts, { max, seconds }) {
      await sql`
        insert into rate_limit as r (key, count, reset_at)
        values (${keyFor(parts)}, ${max + 1}, now() + make_interval(secs => ${seconds}))
        on conflict (key) do update set count = excluded.count, reset_at = excluded.reset_at
      `.execute(db);
    },

    /** Takes back one counted in `window`: never from the next one, if that has started. */
    async refund(parts, window) {
      await sql`
        update rate_limit set count = count - 1
        where key = ${keyFor(parts)} and reset_at = ${window}::timestamptz and count > 0
      `.execute(db);
    },

    /**
     * Lets one through every `every` seconds, whoever asks; the rest get 429 with the time to
     * the next turn. Nobody waits holding anything, and a refusal takes no turn.
     */
    async pace(parts, { every }) {
      const key = keyFor(parts);
      const { rows } = await sql`
        insert into rate_limit as r (key, count, reset_at)
        values (${key}, 1, now() + make_interval(secs => ${every}))
        on conflict (key) do update set count = r.count + 1, reset_at = excluded.reset_at
        where r.reset_at <= now()
        returning 1 as admitted
      `.execute(db);
      if (rows.length) return;
      const { rows: [next] } = await sql`
        select ceil(extract(epoch from reset_at - now()))::int as wait from rate_limit where key = ${key}
      `.execute(db);
      throw new HttpError(429, 'too_many_requests', 'Too many attempts. Try again shortly.', {
        retryAfter: Math.max(1, next?.wait ?? every),
      });
    },

    async clear(parts) {
      await sql`delete from rate_limit where key = ${keyFor(parts)}`.execute(db);
    },
  };
}
