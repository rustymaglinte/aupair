import { randomInt } from 'node:crypto';
import { createMailer } from '../src/email/mailer.js';
import { createLogger } from '../src/logger.js';
import { API_PATH } from '../src/config.js';
import { createAccountModule } from '../src/modules/account/index.js';
import { createAuthModule } from '../src/modules/auth/index.js';
import { createContactModule } from '../src/modules/contact/index.js';
import { createContentModule } from '../src/modules/content/index.js';
import { createMessagesModule } from '../src/modules/messages/index.js';
import { createProfilesModule } from '../src/modules/profiles/index.js';
import { createSafetyModule } from '../src/modules/safety/index.js';
import { API_BASE } from '../../src/api/http/request.js';
import { ORIGIN, startApp } from './helpers.js';

export const SECRET = 'auth-test-secret-Zq8vW3nR6tY1uI4oP7aS0dF2';
export const PROXY_SECRET = 'proxy-test-secret-Lk5jH8gF1dS4aP7oI0uY3tR6';
export const CONTACT_EMAIL = 'owner@example.com';

/** The real app as in production (proxy, secure cookies, restricted database role), with email captured. */
export async function startAuthApp(database, { minResponseMs = 0, send, db = database.app, workOptions, limits } = {}) {
  const inbox = [];
  const logs = [];
  const logger = createLogger('info', { write: (line) => logs.push(line) });
  const mail = createMailer({ origin: ORIGIN, logger, send: send ?? (async (email) => { inbox.push(email); }) });
  const authModule = createAuthModule({ db, secret: SECRET, origin: ORIGIN, production: true, mail, logger, minResponseMs, workOptions, limits });
  const { auth, router, settled } = authModule;
  const profiles = createProfilesModule({ db, auth, secret: SECRET });
  const content = createContentModule({ production: true });
  const messages = createMessagesModule({ db, auth, secret: SECRET, logger });
  const app = await startApp({ proxySecret: PROXY_SECRET, routers: [router, profiles.router, content.router, messages.router, createSafetyModule({ db, auth, secret: SECRET }).router,
    createAccountModule({ db, authModule, secret: SECRET, mail, logger }).router,
    createContactModule({ db, secret: SECRET, mail, contactEmail: CONTACT_EMAIL, logger }).router] });

  /** One browser: an address and a cookie jar. */
  function browser({ ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`, headers: extra = {} } = {}) {
    const jar = new Map();
    async function request(method, path, body, headers = {}) {
      const response = await app.request(`${API_PATH}${path}`, {
        method,
        headers: {
          'x-apc-proxy-secret': PROXY_SECRET,
          'x-apc-client-ip': ip,
          ...(method !== 'GET' && { origin: ORIGIN, 'content-type': 'application/json' }),
          ...(jar.size && { cookie: [...jar].map((pair) => pair.join('=')).join('; ') }),
          ...extra,
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const cookies = response.headers.getSetCookie();
      for (const cookie of cookies) {
        const [, name, value] = cookie.match(/^([^=]+)=([^;]*)/);
        if (!value || /max-age=0/i.test(cookie)) jar.delete(name);
        else jar.set(name, value);
      }
      const text = await response.text();
      return { status: response.status, headers: response.headers, cookies, body: text ? JSON.parse(text) : undefined };
    }
    return {
      jar,
      get: (path, headers) => request('GET', path, undefined, headers),
      // Lets background work finish, so tests can look at the result.
      post: async (path, body = {}, headers) => {
        const reply = await request('POST', path, body, headers);
        await settled();
        return reply;
      },
      // As a client sees it: just the response.
      postOnly: (path, body = {}, headers) => request('POST', path, body, headers),
      patch: (path, body, headers) => request('PATCH', path, body, headers),
      put: (path, body, headers) => request('PUT', path, body, headers),
      delete: (path, body, headers) => request('DELETE', path, body, headers),
    };
  }

  async function emailsTo(address) {
    await mail.flush();
    return inbox.filter((email) => email.to === address);
  }

  async function tokenFor(address) {
    const email = (await emailsTo(address)).findLast((item) => item.text.includes('#token='));
    return decodeURIComponent(email.text.match(/#token=(\S+)/)[1]);
  }

  return {
    auth,
    db,
    browser,
    emailsTo,
    tokenFor,
    allEmails: async () => {
      await mail.flush();
      return [...inbox];
    },
    allLogs: () => [...logs, ...app.logs].join('\n'),
    close: async () => {
      await app.close();
      await settled();
      await mail.flush();
    },
  };
}

let count = 0;
export function person(change = {}) {
  count += 1;
  return {
    role: 'aupair',
    firstName: 'Maria',
    lastName: 'Santos',
    email: `maria${count}.${randomInt(1e9)}@example.com`,
    password: 'kalamansi8',
    language: 'en',
    isAdult: true,
    ...change,
  };
}

/** Signs up and confirms, returning the signed-in browser. */
export async function member(app, change) {
  const details = person(change);
  const browser = app.browser();
  await browser.post('/auth/register', details);
  const token = await app.tokenFor(details.email);
  const { body: user } = await browser.post('/auth/verify-email', { token, password: details.password });
  return { ...details, user, browser };
}

/**
 * A fetch that plays the browser's part for requests to the API (origin, cookies, the proxy
 * in front), through `currentBrowser()`, and passes anything else to `realFetch`.
 */
export function fetchThrough(currentBrowser, realFetch) {
  return async (url, init = {}) => {
    if (!String(url).startsWith(API_BASE)) return realFetch(url, init);
    const path = String(url).slice(API_BASE.length);
    const browser = currentBrowser();
    const reply = init.method === 'GET'
      ? await browser.get(path, init.headers)
      : await browser[init.method.toLowerCase()](path, JSON.parse(init.body), init.headers);
    const body = reply.status === 204 ? null : JSON.stringify(reply.body);
    return new Response(body, { status: reply.status });
  };
}
