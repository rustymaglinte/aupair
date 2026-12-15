// The Worker with a stubbed fetch: what reaches the origin, and what is left alone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const env = { ORIGIN_URL: 'https://aupair-app.up.railway.app', PROXY_SECRET: 'the-real-secret' };
let sent;

beforeEach(() => {
  sent = [];
  vi.stubGlobal('fetch', vi.fn(async (request) => {
    sent.push(request);
    return new Response('from upstream', { status: 200 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

const visit = (path, init = {}) => worker.fetch(new Request(`https://rustymaglinte.com${path}`, init), env);

describe('the Worker', () => {
  it.each(['/', '/aupaircentralX', '/aupaircentral-old/page', '/blog/aupaircentral/'])('leaves the portfolio\'s %s alone', async (path) => {
    await visit(path, { headers: { 'X-APC-Proxy-Secret': 'guess' } });
    expect(sent).toHaveLength(1);
    expect(new URL(sent[0].url).host).toBe('rustymaglinte.com');
    expect(sent[0].headers.get('X-APC-Proxy-Secret')).toBe('guess');
  });

  it.each(['/aupaircentral', '/aupaircentral/', '/aupaircentral/browse?page=2', '/aupaircentral/api/health'])('forwards %s to the origin, keeping the path and query', async (path) => {
    await visit(path);
    const target = new URL(sent[0].url);
    expect(target.origin).toBe(env.ORIGIN_URL);
    expect(`${target.pathname}${target.search}`).toBe(path);
  });

  it('replaces the proxy headers a visitor sent, and keeps theirs otherwise', async () => {
    await visit('/aupaircentral/api/me', {
      headers: {
        'X-APC-Proxy-Secret': 'forged', 'X-APC-Client-IP': '1.2.3.4', 'CF-Connecting-IP': '203.0.113.7',
        'X-APC-User': 'user-1', Cookie: 'apc.session_token=abc', 'X-Forwarded-For': '9.9.9.9',
      },
    });
    const headers = sent[0].headers;
    expect(headers.get('X-APC-Proxy-Secret')).toBe('the-real-secret');
    expect(headers.get('X-APC-Client-IP')).toBe('203.0.113.7');
    expect(headers.get('X-APC-User')).toBe('user-1');
    expect(headers.get('Cookie')).toBe('apc.session_token=abc');
    // Passed on, but the server never reads it: it uses X-APC-Client-IP only.
    expect(headers.get('X-Forwarded-For')).toBe('9.9.9.9');
  });

  it('sends an empty address when Cloudflare gave none, which the server refuses', async () => {
    await visit('/aupaircentral/api/health', { headers: { 'X-APC-Client-IP': '1.2.3.4' } });
    expect(sent[0].headers.get('X-APC-Client-IP')).toBe('');
  });

  it('never lets the path choose the host', async () => {
    for (const path of ['/aupaircentral//evil.example/x', '/aupaircentral/..%2F..%2F/evil', '/aupaircentral/@evil.example']) {
      sent = [];
      await visit(path);
      expect(new URL(sent[0].url).host).toBe('aupair-app.up.railway.app');
    }
  });

  it('forwards a POST body as it came', async () => {
    await visit('/aupaircentral/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"email":"a@b.c","password":"x"}',
    });
    expect(sent[0].method).toBe('POST');
    expect(await sent[0].text()).toBe('{"email":"a@b.c","password":"x"}');
    expect(sent[0].headers.get('content-type')).toBe('application/json');
  });

  it("doesn't follow redirects: they go back to the browser with their cookies", async () => {
    vi.stubGlobal('fetch', vi.fn(async (request) => {
      sent.push(request);
      return new Response(null, { status: 308, headers: { location: 'aupaircentral/', 'set-cookie': 'x=1' } });
    }));
    const response = await visit('/aupaircentral');
    expect(sent[0].redirect).toBe('manual');
    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('aupaircentral/');
    expect(response.headers.get('set-cookie')).toBe('x=1');
  });

  it('answers 503 for the app, and leaves the portfolio alone, in maintenance', async () => {
    const offline = { ...env, MAINTENANCE: 'on' };
    const page = await worker.fetch(new Request('https://rustymaglinte.com/aupaircentral/browse'), offline);
    expect(page.status).toBe(503);
    expect(page.headers.get('retry-after')).toBe('600');
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(sent).toHaveLength(0);
    await worker.fetch(new Request('https://rustymaglinte.com/'), offline);
    expect(sent).toHaveLength(1);
  });
});
