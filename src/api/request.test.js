import { afterEach, describe, expect, it, vi } from 'vitest';
import { request } from './request.js';

afterEach(() => vi.unstubAllGlobals());
const reply = (body, status) => vi.stubGlobal('fetch', async () => new Response(body, { status }));

describe('request', () => {
  it('resolves JSON, and nothing for 204 or an empty 202', async () => {
    reply('{"a":1}', 200);
    expect(await request('GET', '/x')).toEqual({ a: 1 });
    reply(null, 204);
    expect(await request('POST', '/x')).toBeUndefined();
    reply('', 202);
    expect(await request('POST', '/x')).toBeUndefined();
  });

  it("rejects an empty or unreadable success: it isn't from our server", async () => {
    reply('', 200);
    await expect(request('GET', '/x')).rejects.toMatchObject({ status: 502 });
    reply('<html>Wi-Fi login</html>', 200);
    await expect(request('GET', '/x')).rejects.toMatchObject({ status: 502 });
  });

  it('rejects an error with its status, code and fields', async () => {
    reply('{"error":{"code":"invalid","message":"Bad","fields":["age"]}}', 400);
    await expect(request('POST', '/x')).rejects.toMatchObject({ status: 400, code: 'invalid', fields: ['age'] });
  });

  it('passes on how long to wait', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"error":{"code":"rate_limited"}}', { status: 429, headers: { 'retry-after': '90' } }));
    await expect(request('POST', '/x')).rejects.toMatchObject({ status: 429, retryAfter: 90 });
  });
});
