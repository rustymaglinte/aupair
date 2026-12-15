/*
 * Fixtures for end-to-end tests on the real server (tests/e2e/server.js). Accounts are made the
 * way members make them: sign-up, the emailed link, confirmation. Nothing is seeded into storage.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { MAIL_PORT, PORT, PROXY_SECRET } from './server.js';

export { expect };
export const ORIGIN = `http://localhost:${PORT}`;
const API = `${ORIGIN}/aupaircentral/api`;

/** What the proxy in front adds: the secret, and a client address of its own. */
export const clientHeaders = () => ({ 'x-apc-proxy-secret': PROXY_SECRET, 'x-apc-client-ip': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });

export const test = base.extend({
  // A client address per test: tests run in parallel and would otherwise share per-address limits.
  // Playwright reads a fixture's dependencies from this pattern, so it must be written out, empty.
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, provide) => {
    await provide(clientHeaders());
  },
});

/** Another member's browser, for the API only: `await api.dispose()` when done. */
export const newApi = (playwright) => playwright.request.newContext({ baseURL: `${ORIGIN}/aupaircentral/`, extraHTTPHeaders: clientHeaders() });

/** A unique address: tests share one database. */
export const uniqueEmail = (name = 'member') => `${name}.${randomUUID().slice(0, 8)}@example.com`;

/** The emails the server sent to `address`, oldest first. */
export async function emailsTo(address) {
  return (await fetch(`http://127.0.0.1:${MAIL_PORT}/?to=${encodeURIComponent(address)}`)).json();
}

/** The token in the newest email to `address` that has one, waiting for it to be sent. */
export async function tokenFor(address) {
  let token;
  await expect.poll(async () => {
    const email = (await emailsTo(address)).findLast((item) => item.text.includes('#token='));
    token = email && decodeURIComponent(email.text.match(/#token=(\S+)/)[1]);
    return token;
  }, { timeout: 10_000 }).toBeTruthy();
  return token;
}

const write = (request, method, path, data, userId) => request.fetch(`${API}${path}`, {
  method,
  data,
  headers: { origin: ORIGIN, ...(userId && { 'x-apc-user': userId }) },
});

/**
 * Signs up, confirms from the email, and leaves `request` signed in. Pass `page.request` to sign
 * the page's browser in.
 */
export async function createMember(request, { role = 'aupair', language = 'en', firstName = 'Maria', lastName = 'Santos', email = uniqueEmail(firstName.toLowerCase()) } = {}) {
  const password = 'kalamansi8';
  expect((await write(request, 'POST', '/auth/register', { role, firstName, lastName, email, password, language, isAdult: true })).status()).toBe(202);
  const confirmed = await write(request, 'POST', '/auth/verify-email', { token: await tokenFor(email), password });
  expect(confirmed.status()).toBe(200);
  return { role, email, password, firstName, lastName, user: await confirmed.json() };
}

const nextYear = () => `${new Date().getFullYear() + 1}-03`;

/** Publishes a complete profile through the API. Returns it, with its public `id`. */
export async function publishProfile(request, member, change = {}) {
  const profile = member.role === 'family'
    ? {
      name: `The ${member.lastName} family`, country: 'denmark', area: '', city: 'Aarhus', childrenAges: [4], languages: ['en'],
      lookingFor: [], pocketMoney: { amount: 4600, currency: 'DKK', period: 'month' }, hoursPerWeek: 30, startDate: nextYear(),
      durationMonths: 12, pets: false, bio: 'We are a family of three in Aarhus who love cooking.', bioLang: 'en',
    }
    : {
      age: 24, region: 'visayas', province: 'Cebu', languages: ['en'], experienceYears: 2, ageGroups: ['school'], skills: [],
      education: 'college', availableFrom: nextYear(), durationMonths: 12, preferredCountries: ['denmark'],
      bio: 'I have looked after my cousins for years and love it.', bioLang: 'en',
    };
  const response = await write(request, 'POST', '/me/profile/publish', { ...profile, ...change }, member.user.id);
  expect(response.status()).toBe(200);
  return response.json();
}
