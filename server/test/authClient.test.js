// The browser's fetch client against the real server, so the two can't drift apart.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import * as client from '../../src/api/http/auth.js';
import { API_BASE } from '../../src/api/http/request.js';
import { API_PATH } from '../src/config.js';
import { person, startAuthApp } from './authHarness.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let app;
let browser;

beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  app = await startAuthApp(database);
});
afterAll(async () => {
  await app?.close();
  await database?.drop();
});

beforeEach(() => {
  browser = app.browser();
  // Plays the browser's part: origin, cookies and the proxy in front.
  vi.stubGlobal('fetch', realFetchExceptTheApi(globalThis.fetch));
});
afterEach(() => vi.unstubAllGlobals());

function realFetchExceptTheApi(realFetch) {
  return async (url, init = {}) => {
    if (!String(url).startsWith(API_BASE)) return realFetch(url, init);
    const path = String(url).slice(API_BASE.length);
    const reply = init.method === 'GET'
      ? await browser.get(path, init.headers)
      : await browser[init.method.toLowerCase()](path, JSON.parse(init.body), init.headers);
    const body = reply.status === 204 ? null : JSON.stringify(reply.body);
    return new Response(body, { status: reply.status });
  };
}

it('uses the path the server serves', () => {
  expect(API_BASE).toBe(API_PATH);
});

describe('the auth client', () => {
  it('goes through sign-up, confirmation, changes, sign-out, reset and sign-in', async () => {
    const maria = person();
    expect(await client.getCurrentUser()).toBeNull();
    expect(await client.register(maria)).toEqual({ status: 'check_email' });
    await expect(client.login(maria)).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
    expect(await client.resendVerification(maria.email)).toEqual({ status: 'check_email' });

    const user = await client.verifyEmail({ token: await app.tokenFor(maria.email), password: maria.password });
    expect(await client.getCurrentUser()).toEqual(user);

    expect(await client.updateAccount({ firstName: 'Ria' }, { userId: user.id })).toMatchObject({ firstName: 'Ria', lastName: 'Santos' });
    await expect(client.updateAccount({ firstName: 'X' }, { userId: 'someone-else' })).rejects.toMatchObject({ status: 409 });

    expect(await client.logout()).toBe(true);
    expect(await client.getCurrentUser()).toBeNull();

    await client.forgotPassword(maria.email);
    await client.resetPassword({ token: await app.tokenFor(maria.email), password: 'a-new-password' });
    expect((await client.login({ email: maria.email, password: 'a-new-password' })).id).toBe(user.id);
  });

  it('passes on which fields were wrong', async () => {
    const error = await client.register(person({ email: 'nope', isAdult: false })).catch((e) => e);
    expect(error).toMatchObject({ name: 'ApiError', status: 400, code: 'invalid' });
    expect(error.fields.sort()).toEqual(['email', 'isAdult']);
  });

  it("copes with a reply that isn't ours", async () => {
    vi.stubGlobal('fetch', async () => new Response('<h1>Error 1027</h1>', { status: 429 }));
    await expect(client.getCurrentUser()).rejects.toMatchObject({ name: 'ApiError', status: 429 });
  });

  it("doesn't take a proxy's page for a signed-out member", async () => {
    vi.stubGlobal('fetch', async () => new Response('<html></html>', { status: 200 }));
    await expect(client.getCurrentUser()).rejects.toMatchObject({ status: 502 });
  });
});
