// The browser's profile and content clients against the real server, so they can't drift apart.
import { countries } from '@aupair/shared/countries';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import * as content from '../../src/api/http/countries.js';
import * as rates from '../../src/api/http/exchangeRates.js';
import * as myProfile from '../../src/api/http/myProfile.js';
import * as profiles from '../../src/api/http/profiles.js';
import * as stories from '../../src/api/http/stories.js';
import { fetchThrough, member, startAuthApp } from './authHarness.js';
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
  vi.stubGlobal('fetch', fetchThrough(() => browser, globalThis.fetch));
});
afterEach(() => vi.unstubAllGlobals());

const later = `${new Date().getFullYear() + 1}-03`;
const auPair = {
  role: 'aupair', firstName: 'Maria', lastInitial: 'S', age: '24', region: 'visayas', province: 'Cebu', languages: ['ceb', 'en'],
  experienceYears: '3', ageGroups: ['school'], skills: ['cooking'], education: 'college', availableFrom: later, durationMonths: 12,
  preferredCountries: ['denmark'], hasVideo: false, bio: 'I have looked after my three younger cousins for years.', bioLang: 'en',
};
const family = {
  role: 'family', name: 'The Jensen family', country: 'denmark', area: '', city: 'Aarhus', childrenAges: [3, 7], languages: ['da'],
  lookingFor: [], pocketMoney: { amount: '4600', currency: 'DKK', period: 'month' }, hoursPerWeek: '30', startDate: later,
  durationMonths: '12', pets: false, bio: 'We are a family of four in Aarhus who love the outdoors.', bioLang: 'en',
};

describe('the content clients', () => {
  it('get countries, one country, rates and stories', async () => {
    expect(await content.getCountries()).toEqual(countries);
    expect((await content.getCountry('norway')).slug).toBe('norway');
    await expect(content.getCountry('atlantis')).rejects.toMatchObject({ status: 404 });
    expect(await rates.getExchangeRates()).toEqual(exchangeRates);
    // Production serves no sample story.
    expect(await stories.getStories({ country: 'denmark' })).toEqual([]);
    expect(await stories.getStories()).toEqual([]);
    await expect(stories.getStory('ana-denmark')).rejects.toMatchObject({ status: 404 });
  });
});

describe('the profile clients', () => {
  it('save a draft, publish, browse, look up and suggest', async () => {
    const maria = await member(app);
    browser = maria.browser;
    const userId = maria.user.id;

    expect(await myProfile.getMyProfile()).toEqual({ draft: null, published: null });
    expect(await myProfile.saveDraft({ ...auPair, province: 'first' }, { userId })).toEqual({ persisted: true });
    expect(await myProfile.saveDraft({ ...auPair, province: 'second' }, { userId, keepalive: true })).toEqual({ persisted: true });
    expect((await myProfile.getMyProfile()).draft.province).toBe('second');
    await expect(myProfile.saveDraft(auPair, { userId: 'someone-else' })).rejects.toMatchObject({ status: 409 });

    await expect(myProfile.publishProfile({ ...auPair, age: '17' }, { userId })).rejects.toMatchObject({ status: 400, code: 'invalid', fields: ['age'] });
    const published = await myProfile.publishProfile(auPair, { userId });
    expect(published).toMatchObject({ isOwn: true, firstName: maria.firstName, age: 24 });
    expect((await myProfile.getMyProfile()).published).toEqual(published);

    const page = await profiles.getAuPairs({ country: 'denmark', region: '', sort: 'newest', page: 1 });
    expect(page).toMatchObject({ total: 1, page: 1, pageSize: 24, items: [published] });
    expect(await profiles.getAuPair(published.id)).toEqual(published);
    await expect(profiles.getAuPair('ap-001')).rejects.toMatchObject({ status: 404 });

    const jensen = await member(app, { role: 'family' });
    browser = jensen.browser;
    const ownFamily = await myProfile.publishProfile(family, { userId: jensen.user.id });
    expect(await profiles.getSuggestions()).toEqual([{ ...published, isOwn: false }]);
    expect((await profiles.getFamilies({ kids: 'school' })).items).toEqual([ownFamily]);
    expect(await profiles.getProfilesByIds({ aupairs: ['ap-001', published.id], families: [ownFamily.id] }))
      .toEqual({ aupairs: [{ ...published, isOwn: false }], families: [ownFamily] });

    browser = app.browser();
    await expect(profiles.getFamilies({ kids: 'school' })).rejects.toMatchObject({ status: 401, code: 'sign_in_required' });
    expect(await profiles.getFamily(ownFamily.id)).toMatchObject({ restricted: true, name: 'The Jensen family' });
    await expect(myProfile.getMyProfile()).rejects.toMatchObject({ status: 401 });
    await expect(profiles.getSuggestions()).rejects.toMatchObject({ status: 401 });
  });

  it('start the draft request before anything is awaited, so it survives the page closing', async () => {
    const maria = await member(app);
    browser = maria.browser;
    const calls = [];
    vi.stubGlobal('fetch', (url, init) => {
      calls.push(init);
      return new Promise(() => {});
    });
    myProfile.saveDraft(auPair, { userId: maria.user.id, keepalive: true });
    myProfile.saveDraft(auPair, { userId: maria.user.id, keepalive: true });
    expect(calls).toHaveLength(2);
    expect(calls[0].keepalive).toBe(true);
    const [first, second] = calls.map((init) => JSON.parse(init.body).editor);
    expect(second.id).toBe(first.id);
    expect(second.seq).toBe(first.seq + 1);
  });
});
