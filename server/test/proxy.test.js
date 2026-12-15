import { Router } from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { API_PATH } from '../src/config.js';
import { ORIGIN, startApp } from './helpers.js';

const SECRET = 'proxy-test-secret-proxy-test-secret-0001';
const proven = { 'x-apc-proxy-secret': SECRET, 'x-apc-client-ip': '203.0.113.9' };

function whoami() {
  const router = Router();
  router.get('/ip', (req, res) => { res.json(req.clientIp); });
  router.post('/write', (_req, res) => { res.json(true); });
  return router;
}

let app;
afterEach(() => app?.close());
const start = async (proxySecret) => { app = await startApp({ proxySecret, routers: [whoami()] }); };
const ip = (headers) => app.request(`${API_PATH}/ip`, { headers });

describe('behind the proxy', () => {
  it("takes the client's address from the proven proxy", async () => {
    await start(SECRET);
    expect(await (await ip(proven)).json()).toBe('203.0.113.9');
  });

  it('accepts IPv6', async () => {
    await start(SECRET);
    expect(await (await ip({ ...proven, 'x-apc-client-ip': '2001:db8::1' })).json()).toBe('2001:db8::1');
  });

  it.each([
    ['nothing', {}],
    ['a wrong secret', { ...proven, 'x-apc-proxy-secret': 'x'.repeat(SECRET.length) }],
    ['a shorter secret', { ...proven, 'x-apc-proxy-secret': 'x' }],
    ['no address', { 'x-apc-proxy-secret': SECRET }],
    ['a list of addresses', { ...proven, 'x-apc-client-ip': '1.1.1.1, 203.0.113.9' }],
    ['junk as the address', { ...proven, 'x-apc-client-ip': 'localhost' }],
    ['a zone id', { ...proven, 'x-apc-client-ip': 'fe80::1%eth0' }],
    ['only forwarded headers', { 'x-forwarded-for': '203.0.113.9', 'cf-connecting-ip': '203.0.113.9' }],
  ])('refuses a request with %s', async (_name, headers) => {
    await start(SECRET);
    expect((await ip(headers)).status).toBe(403);
  });

  it('ignores forwarded headers next to the proven address', async () => {
    await start(SECRET);
    const response = await ip({ ...proven, 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '6.6.6.6' });
    expect(await response.json()).toBe('203.0.113.9');
  });

  it("lets Railway's health check through, and nothing else", async () => {
    await start(SECRET);
    expect((await app.request('/health')).status).toBe(200);
    expect((await app.request(`${API_PATH}/health`)).status).toBe(403);
  });
});

describe('without a proxy, in development', () => {
  it('uses the socket and no header', async () => {
    await start();
    const response = await ip({ 'x-apc-client-ip': '6.6.6.6', 'x-forwarded-for': '6.6.6.6' });
    expect(await response.json()).toBe('127.0.0.1');
  });
});

describe('writes', () => {
  const write = (headers) => app.request(`${API_PATH}/write`, { method: 'POST', headers, body: '{}' });
  const json = 'application/json';

  it('are accepted from this site, as JSON', async () => {
    await start();
    expect((await write({ origin: ORIGIN, 'content-type': `${json}; charset=utf-8` })).status).toBe(200);
  });

  it.each([
    ['another site', 'https://evil.example'],
    ['a null origin', 'null'],
    ['a sibling domain', 'https://www.rustymaglinte.com'],
    ['plain http', 'http://rustymaglinte.com'],
    ['a look-alike', `${ORIGIN}.evil.example`],
    ['no origin', undefined],
  ])('are refused from %s', async (_name, origin) => {
    await start();
    const response = await write({ 'content-type': json, ...(origin && { origin }) });
    expect(response.status).toBe(403);
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/jsonx'])('are refused as %s', async (type) => {
    await start();
    expect((await write({ origin: ORIGIN, 'content-type': type })).status).toBe(415);
  });
});
