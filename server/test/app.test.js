import { Router } from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { API_PATH } from '../src/config.js';
import { HttpError } from '../src/middleware/errors.js';
import { ORIGIN, startApp } from './helpers.js';

let app;
afterEach(() => app?.close());

const postJson = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN }, body });

function probe() {
  const router = Router();
  router.post('/echo', (req, res) => { res.json(req.body); });
  router.get('/conflict', () => { throw new HttpError(409, 'conflict', 'Already exists'); });
  router.get('/crash/:id', async () => {
    throw Object.assign(new Error('duplicate key maria@example.com'), { code: '23505', detail: 'Key (email)=(maria@example.com)' });
  });
  return router;
}

describe('health', () => {
  it('is ready when the database answers', async () => {
    app = await startApp();
    const response = await app.request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('answers 503 without saying why when the database is down', async () => {
    app = await startApp({ checkDatabase: async () => { throw new Error('connect ECONNREFUSED 10.0.0.7'); } });
    const response = await app.request('/health');
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('10.0.0.7');
  });

  it('asks the database once, however often it is called', async () => {
    let calls = 0;
    app = await startApp({ checkDatabase: async () => { calls += 1; } });
    await Promise.all(Array.from({ length: 30 }, () => app.request('/health')));
    expect(calls).toBe(1);
  });

  it('answers 503 when the check hangs, and tries again afresh', async () => {
    let calls = 0;
    app = await startApp({ readyTimeoutMs: 100, checkDatabase: () => { calls += 1; return new Promise(() => {}); } });
    const first = await app.request('/health', { signal: AbortSignal.timeout(2000) });
    expect(first.status).toBe(503);
    await new Promise((resolve) => { setTimeout(resolve, 1100); });
    expect((await app.request('/health', { signal: AbortSignal.timeout(2000) })).status).toBe(503);
    expect(calls).toBe(2);
  });

  it('has a public liveness check under the base path that skips the database', async () => {
    app = await startApp({ checkDatabase: async () => { throw new Error('down'); } });
    expect((await app.request(`${API_PATH}/health`)).status).toBe(200);
  });
});

describe('responses', () => {
  it('sets security headers and never caches the API', async () => {
    app = await startApp();
    const { headers } = await app.request(`${API_PATH}/health`);
    expect(headers.get('x-powered-by')).toBeNull();
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(headers.get('cache-control')).toBe('no-store');
    expect(headers.get('x-request-id')).toMatch(/^[\da-f-]{36}$/);
  });

  it('does not accept a request id from the client', async () => {
    app = await startApp();
    const { headers } = await app.request(`${API_PATH}/health`, { headers: { 'x-request-id': 'forged' } });
    expect(headers.get('x-request-id')).not.toBe('forged');
  });

  it.each(['/nope', `${API_PATH}/nope`, '/api/health'])('answers 404 as JSON for %s', async (path) => {
    app = await startApp();
    const response = await app.request(path);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: 'not_found', message: 'Not found' } });
  });

  it('passes on errors meant for the client', async () => {
    app = await startApp({ routers: [probe()] });
    const response = await app.request(`${API_PATH}/conflict`);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: 'conflict', message: 'Already exists' } });
  });

  it('hides unexpected errors, including rejected promises', async () => {
    app = await startApp({ routers: [probe()] });
    const response = await app.request(`${API_PATH}/crash/1`);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: 'internal', message: 'Something went wrong' } });
  });

  it('rejects unreadable and oversized bodies', async () => {
    app = await startApp({ routers: [probe()] });
    const broken = await app.request(`${API_PATH}/echo`, postJson('{"email":"maria@example.com"'));
    expect(broken.status).toBe(400);
    expect(await broken.text()).not.toContain('maria');
    const huge = await app.request(`${API_PATH}/echo`, postJson(JSON.stringify({ text: 'x'.repeat(70 * 1024) })));
    expect(huge.status).toBe(413);
  });
});

describe('logs', () => {
  it('keep personal data and secrets out', async () => {
    app = await startApp({ routers: [probe()] });
    await app.request(`${API_PATH}/crash/private-id?token=secret-token`, {
      headers: { cookie: 'session=secret-cookie', authorization: 'Bearer secret-auth', 'x-forwarded-for': '203.0.113.9' },
    });
    await app.request(`${API_PATH}/echo`, postJson('{"password":"secret-body"'));
    // The log line is written when the response finishes.
    await expect.poll(() => app.logs.length).toBe(2);

    const text = app.logs.join('\n');
    for (const secret of ['secret-', 'private-id', 'maria@example.com', '203.0.113.9']) {
      expect(text).not.toContain(secret);
    }
    const crash = JSON.parse(app.logs[0]);
    expect(crash).toMatchObject({ route: `${API_PATH}/crash/:id`, res: { status: 500 }, err: { code: '23505' } });
    expect(crash.err.stack).toContain('app.test.js');
  });
});
