import { Router } from 'express';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { API_PATH } from '../src/config.js';
import { consumeAll, createRateLimiter, ipKey } from '../src/middleware/rateLimit.js';
import { startApp } from './helpers.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let limiter;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  limiter = createRateLimiter({ db: database.app, secret: 'rate-limit-test-secret' });
});
afterAll(() => database?.drop());

describe('ipKey', () => {
  it.each([
    ['203.0.113.9', '203.0.113.9'],
    ['::ffff:203.0.113.9', '203.0.113.9'],
    ['::ffff:cb00:7109', '203.0.113.9'],
    ['0:0:0:0:0:FFFF:203.0.113.9', '203.0.113.9'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
  ])('%s counts as %s', (ip, key) => {
    expect(ipKey(ip)).toBe(key);
  });
});

describe('pace', () => {
  const rule = { every: 1 };

  it('lets one through, and tells the rest when the next turn is', async () => {
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => limiter.pace(['paced'], rule)));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected').reason).toMatchObject({ status: 429, retryAfter: 1 });
  });

  it("doesn't let refusals push the next turn away", async () => {
    await limiter.pace(['refused'], rule);
    for (let i = 0; i < 20; i += 1) await expect(limiter.pace(['refused'], rule)).rejects.toMatchObject({ status: 429 });
    await new Promise((resolve) => { setTimeout(resolve, 1100); });
    await expect(limiter.pace(['refused'], rule)).resolves.toBeUndefined();
  });
});

describe('tally', () => {
  it('counts exactly, past any limit, and gives back what is refunded', async () => {
    const rule = { seconds: 60 };
    const tallies = await Promise.all(Array.from({ length: 30 }, () => limiter.tally(['tallied'], rule)));
    expect(tallies.map(({ count }) => count).sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    await Promise.all(tallies.slice(0, 10).map(({ window }) => limiter.refund(['tallied'], window)));
    expect((await limiter.tally(['tallied'], rule)).count).toBe(21);
  });

  it('never refunds below zero', async () => {
    const { window } = await limiter.tally(['once'], { seconds: 60 });
    await limiter.refund(['once'], window);
    await limiter.refund(['once'], window);
    expect((await limiter.tally(['once'], { seconds: 60 })).count).toBe(1);
  });

  it('never refunds into the next window', async () => {
    const rule = { seconds: 1 };
    const { window } = await limiter.tally(['edge'], rule);
    await new Promise((resolve) => { setTimeout(resolve, 1100); });
    await limiter.tally(['edge'], rule);
    await limiter.refund(['edge'], window);
    expect((await limiter.tally(['edge'], rule)).count).toBe(2);
  });
});

describe('limits', () => {
  const rule = { max: 3, seconds: 60 };

  it('allow exactly the limit, even when requests arrive together', async () => {
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => limiter.consume(['burst'], rule)));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
    expect(results.find((result) => result.status === 'rejected').reason).toMatchObject({ status: 429, code: 'too_many_requests' });
  });

  it('count each key separately', async () => {
    for (let i = 0; i < 3; i += 1) await limiter.consume(['a', 'x'], rule);
    await expect(limiter.consume(['a', 'x'], rule)).rejects.toMatchObject({ status: 429 });
    await expect(limiter.consume(['a', 'y'], rule)).resolves.toEqual(expect.any(String));
    // Joined strings would make these two the same key.
    await expect(limiter.consume(['a,x'], rule)).resolves.toEqual(expect.any(String));
  });

  it('start again after the window', async () => {
    const once = { max: 1, seconds: 60 };
    await limiter.consume(['window'], once);
    await expect(limiter.consume(['window'], once)).rejects.toThrow();
    await sql`update rate_limit set reset_at = now() - interval '1 second'`.execute(database.app);
    await expect(limiter.consume(['window'], once)).resolves.toEqual(expect.any(String));
  });

  it('store no email or address', async () => {
    await limiter.consume(['sign-in', 'maria@example.com', '203.0.113.9'], rule);
    const { rows } = await sql`select * from rate_limit`.execute(database.app);
    expect(JSON.stringify(rows)).not.toMatch(/maria|203\.0\.113/);
  });

  it('tell the client when to retry', async () => {
    const router = Router();
    router.get('/limited', async (_req, res) => {
      await limiter.consume(['retry'], { max: 1, seconds: 120 });
      res.json(true);
    });
    const app = await startApp({ routers: [router] });
    await app.request(`${API_PATH}/limited`);
    const response = await app.request(`${API_PATH}/limited`);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(100);
    await app.close();
  });
});

describe('consumeAll', () => {
  it('gives back what it spent when a later limit refuses', async () => {
    const refunded = [];
    const fake = {
      consume: async (parts) => {
        if (parts[0] === 'second') throw Object.assign(new Error('Too many'), { status: 429 });
        return `window-${parts[0]}`;
      },
      refund: async (parts, window) => { refunded.push([parts[0], window]); },
    };
    await expect(consumeAll(fake, [[['first'], {}], [['second'], {}], [['third'], {}]])).rejects.toMatchObject({ status: 429 });
    expect(refunded).toEqual([['first', 'window-first']]);
  });

  it('gives everything back on request', async () => {
    const refunded = [];
    const fake = { consume: async (parts) => `w-${parts[0]}`, refund: async (parts, window) => { refunded.push(window); } };
    const { refund } = await consumeAll(fake, [[['a'], {}], [['b'], {}]]);
    await refund();
    expect(refunded).toEqual(['w-a', 'w-b']);
  });
});
