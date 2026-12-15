import { randomUUID } from 'node:crypto';
import {
  AGE_BANDS, AU_PAIR_LANGUAGES, KID_GROUPS, REGIONS, searchAuPairs, searchFamilies, suggestAuPairs, suggestFamilies,
} from '@aupair/shared/browse';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { SKILLS } from '@aupair/shared/profileModel';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { member, startAuthApp } from './authHarness.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let app;
let viewer;
const ids = { aupair: [], family: [] };

// The same "random" fixture every run.
let seed = 7;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const some = (list, min = 1) => {
  const chosen = list.filter(() => random() < 0.3);
  return chosen.length >= min ? chosen : list.slice(0, min);
};
const COUNTRIES = ['denmark', 'sweden', 'belgium', 'iceland', 'austria', 'united-states'];
const MONTHS = ['2027-01', '2027-02', '2027-04', '2027-07', '2027-10', '2028-01'];
// Noon in UTC, so each profile joins on its own day in Manila.
const joinedOn = (n) => new Date(Date.UTC(2026, 0, 1 + n, 4));

async function addMember(accountType, { lastName = 'Reyes', verified = true } = {}) {
  const id = randomUUID();
  await database.app.insertInto('user').values({
    id, name: `Ana ${lastName}`, email: `${id}@example.com`, emailVerified: verified, accountType,
    firstName: 'Ana', lastName, language: 'en', adultConfirmedAt: new Date(),
  }).execute();
  return id;
}

async function seedAuPair(n, change = {}, account = {}) {
  const userId = await addMember('aupair', account);
  const row = {
    user_id: userId, age: 18 + Math.floor(random() * 15), region: pick(REGIONS), province: 'Cebu',
    languages: some(AU_PAIR_LANGUAGES), experience_years: Math.floor(random() * 8), age_groups: some(KID_GROUPS),
    skills: some(SKILLS, 0), education: 'college', available_from: pick(MONTHS), duration_months: 12,
    preferred_countries: some(COUNTRIES), bio: 'I have cared for my cousins for years and love it.', bio_lang: 'en',
    joined_at: joinedOn(n), ...change,
  };
  const [{ id }] = await database.app.insertInto('au_pair_profile').values(row).returning('id').execute();
  return { id, userId };
}

async function seedFamily(n, change = {}, account = {}) {
  const userId = await addMember('family', account);
  const [currency, period] = pick([['DKK', 'month'], ['EUR', 'month'], ['ISK', 'week'], ['USD', 'week'], ['XYZ', 'month']]);
  const row = {
    user_id: userId, name: `Family ${n}`, country: pick(COUNTRIES), city: 'Aarhus',
    children_ages: Array.from({ length: 1 + Math.floor(random() * 3) }, () => Math.floor(random() * 18)),
    languages: ['en'], looking_for: [], pocket_amount: 100 + n * 7.31 + Math.floor(random() * 3000),
    pocket_currency: currency, pocket_period: period, hours_per_week: 30, start_month: pick(MONTHS),
    duration_months: 12, pets: false, bio: 'We are a family who love the outdoors and cooking.', bio_lang: 'en',
    joined_at: joinedOn(n), ...change,
  };
  const [{ id }] = await database.app.insertInto('family_profile').values(row).returning('id').execute();
  return { id, userId };
}

beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  app = await startAuthApp(database);
  for (let n = 0; n < 100; n += 1) {
    ids.aupair.push((await seedAuPair(n)).id);
    ids.family.push((await seedFamily(n)).id);
  }
  // Ties in pocket money per month: 52 a month and 12 a week, 2.50 a week and 10.83 a month.
  const ties = [[52, 'EUR', 'month'], [12, 'EUR', 'week'], [2.5, 'DKK', 'week'], [10.83, 'DKK', 'month'], [52, 'EUR', 'month']];
  for (const [i, [amount, currency, period]] of ties.entries()) {
    ids.family.push((await seedFamily(200 + i, { pocket_amount: amount, pocket_currency: currency, pocket_period: period })).id);
  }
  viewer = await member(app);
}, 120000);
afterAll(async () => {
  await app?.close();
  await database?.drop();
});
beforeEach(() => database.app.deleteFrom('rate_limit').execute());

const query = (filters) => new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined)).toString();

/** Every page of a list, as the browser sees it. */
async function everything(path, filters, browser = viewer.browser) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const { status, body } = await browser.get(`${path}?${query({ ...filters, page, pageSize: 48 })}`);
    expect(status).toBe(200);
    items.push(...body.items);
    if (page * 48 >= body.total) {
      expect(items).toHaveLength(body.total);
      return items;
    }
  }
}

describe('browse gives what browse.js gives', () => {
  let auPairs;
  let families;
  beforeAll(async () => {
    auPairs = await everything('/au-pairs', {});
    families = await everything('/families', {});
  });

  const auPairFilters = [
    {}, { country: 'denmark' }, { country: 'atlantis' }, { region: 'visayas' }, { region: 'manila' },
    { language: 'ceb' }, { language: 'xx' }, ...Object.keys(AGE_BANDS).map((age) => ({ age })), { age: '40-50' }, { age: 'constructor' }, { age: '__proto__' }, { age: 'toString' },
    { experience: '2' }, { experience: '5' }, { experience: 'abc' }, { experience: ' ' }, { experience: '-Infinity' },
    { experience: '1e400' }, { experience: '0x3' }, ...KID_GROUPS.map((kids) => ({ kids })), { kids: 'adult' },
    { available: '2027-04' }, { available: '2027' }, { available: 'zzz' },
    { country: 'sweden', region: 'luzon', kids: 'school', experience: '1' },
  ];
  const auPairSorts = [undefined, 'newest', 'available', 'experience', 'unknown'];

  it.each(auPairFilters.flatMap((filters) => auPairSorts.map((sort) => [JSON.stringify({ ...filters, sort }), { ...filters, sort }])))('au pairs %s', async (_name, filters) => {
    const expected = searchAuPairs(auPairs, filters).map((p) => p.id);
    expect((await everything('/au-pairs', filters)).map((p) => p.id)).toEqual(expected);
  });

  const familyFilters = [
    {}, { country: 'belgium' }, { country: 'atlantis' }, ...KID_GROUPS.map((kids) => ({ kids })), { kids: 'adult' },
    { start: '2027-04' }, { start: '2027' }, { country: 'denmark', kids: 'teen', start: '2027-10' },
  ];
  const familySorts = [undefined, 'newest', 'start', 'pocketMoney', 'unknown'];

  it.each(familyFilters.flatMap((filters) => familySorts.map((sort) => [JSON.stringify({ ...filters, sort }), { ...filters, sort }])))('families %s', async (_name, filters) => {
    const expected = searchFamilies(families, filters, exchangeRates.rates).map((f) => f.id);
    expect((await everything('/families', filters)).map((f) => f.id)).toEqual(expected);
  });

  it('pages cover every profile once', async () => {
    expect(new Set(auPairs.map((p) => p.id))).toEqual(new Set(ids.aupair));
    expect(new Set(families.map((f) => f.id))).toEqual(new Set(ids.family));
  });
});

describe('browse paging', () => {
  it('defaults to 24 a page and says how many there are', async () => {
    const { body } = await app.browser().get('/au-pairs');
    expect(body).toMatchObject({ total: 100, page: 1, pageSize: 24 });
    expect(body.items).toHaveLength(24);
  });

  it.each(['available=%00', 'country=%00', 'region=%00', 'language=%00', 'kids=%00', 'page=0', 'page=201', 'pageSize=49', 'pageSize=0', 'page=abc', 'page=1&page=2', 'country=a&country=b', 'colour=red', 'country[x]=1', `country=${'x'.repeat(41)}`])('refuses %s', async (q) => {
    expect((await app.browser().get(`/au-pairs?${q}`)).status).toBe(400);
  });

  it.each(['country=%00', 'start=%00'])('refuses families with %s', async (q) => {
    expect((await viewer.browser.get(`/families?${q}`)).status).toBe(400);
  });

  it('limits reads to 600 per 10 minutes per address', async () => {
    const browser = app.browser();
    for (let i = 0; i < 600; i += 1) await browser.get('/au-pairs?pageSize=1');
    expect((await browser.get('/au-pairs?pageSize=1')).status).toBe(429);
  }, 60000);
});

describe('privacy', () => {
  const CITY = 'Zzyzxtown';
  let family;
  let auPair;
  beforeAll(async () => {
    family = await seedFamily(500, { city: CITY, children_ages: [2, 9] });
    auPair = await seedAuPair(500, {}, { lastName: 'Quixotewell' });
    await database.app.insertInto('profile_draft').values({ user_id: auPair.userId, data: JSON.stringify({ bio: 'DRAFT-SECRET' }) }).execute();
  });

  const signedOutResponses = async (browser = app.browser()) => {
    const texts = [];
    for (const sort of ['newest', 'start', 'pocketMoney']) {
      texts.push(JSON.stringify((await browser.get(`/families?sort=${sort}&pageSize=48`)).body));
      texts.push(JSON.stringify((await browser.get(`/families?sort=${sort}&pageSize=48&page=3`)).body));
    }
    texts.push(JSON.stringify((await browser.get(`/families/${family.id}`)).body));
    texts.push(JSON.stringify((await browser.post('/profiles/lookup', { families: [family.id] })).body));
    return texts;
  };

  it("hides a family's city and children's ages from anyone signed out, keys and all", async () => {
    const texts = await signedOutResponses();
    expect(texts.some((text) => text.includes(family.id))).toBe(true);
    for (const text of texts) {
      expect(text).not.toContain(CITY);
      expect(text).not.toContain('childrenAges');
    }
    const detail = (await app.browser().get(`/families/${family.id}`)).body;
    expect(detail.restricted).toBe(true);
    expect(detail).not.toHaveProperty('city');
  });

  it('hides them too behind a forged or expired cookie, without an error', async () => {
    const forged = app.browser({ headers: { cookie: '__Secure-apc.session_token=forged.signature' } });
    for (const text of await signedOutResponses(forged)) expect(text).not.toContain(CITY);
    const old = await member(app);
    await database.app.updateTable('session').set({ expiresAt: new Date(Date.now() - 1000) }).where('userId', '=', old.user.id).execute();
    const response = await old.browser.get(`/families/${family.id}`);
    expect(response.status).toBe(200);
    expect(response.body.restricted).toBe(true);
  });

  it('shows them to a signed-in member', async () => {
    const { body } = await viewer.browser.get(`/families/${family.id}`);
    expect(body).toMatchObject({ city: CITY, childrenAges: [2, 9] });
    expect(body).not.toHaveProperty('restricted');
  });

  it("refuses to filter families by children's ages when signed out", async () => {
    const response = await app.browser().get('/families?kids=toddler');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('sign_in_required');
    expect((await viewer.browser.get('/families?kids=toddler')).status).toBe(200);
  });

  it('never shows an email, a last name, a user id or a draft', async () => {
    const texts = [
      JSON.stringify((await viewer.browser.get('/au-pairs?pageSize=48&page=3')).body),
      JSON.stringify((await viewer.browser.get(`/au-pairs/${auPair.id}`)).body),
      JSON.stringify((await app.browser().post('/profiles/lookup', { aupairs: [auPair.id], families: [family.id] })).body),
      JSON.stringify((await viewer.browser.get(`/families/${family.id}`)).body),
    ];
    expect(texts.join()).toContain(auPair.id);
    for (const text of texts) {
      for (const secret of ['Quixotewell', auPair.userId, family.userId, '@example.com', 'DRAFT-SECRET', 'user_id', 'email']) {
        expect(text).not.toContain(secret);
      }
    }
    expect((await viewer.browser.get(`/au-pairs/${auPair.id}`)).body).toMatchObject({ firstName: 'Ana', lastInitial: 'Q' });
  });

  it('leaves no filter values or ids in the logs', async () => {
    await app.browser().get('/au-pairs?country=zzlogcountry&available=2099-01');
    await app.browser().get(`/families/${family.id}`);
    await app.browser().post('/profiles/lookup', { aupairs: [auPair.id] });
    const logs = app.allLogs();
    for (const secret of ['zzlogcountry', '2099-01', family.id, auPair.id]) expect(logs).not.toContain(secret);
    expect(logs).toContain('/families/:id');
  });

  it('is not cached by anyone in between', async () => {
    const response = await app.browser().get(`/families/${family.id}`);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});

describe('detail and lookup', () => {
  it('404 for unknown, malformed and other-role ids', async () => {
    const browser = app.browser();
    expect((await browser.get(`/au-pairs/${randomUUID()}`)).status).toBe(404);
    expect((await browser.get('/au-pairs/ap-001')).status).toBe(404);
    expect((await browser.get(`/au-pairs/${ids.family[0]}`)).status).toBe(404);
    expect((await browser.get(`/families/${ids.family[0]}`)).status).toBe(200);
  });

  it("hide profiles of members who haven't confirmed their email", async () => {
    const hidden = await seedAuPair(600, {}, { verified: false });
    expect((await app.browser().get(`/au-pairs/${hidden.id}`)).status).toBe(404);
    expect((await app.browser().post('/profiles/lookup', { aupairs: [hidden.id] })).body.aupairs).toEqual([]);
    expect((await app.browser().get('/au-pairs')).body.total).toBe(101);
  });

  it('look up in the order asked, skipping unknown and old ids', async () => {
    const wanted = [ids.aupair[5], 'ap-001', randomUUID(), ids.aupair[2], ids.aupair[5]];
    const { status, body } = await app.browser().post('/profiles/lookup', { aupairs: wanted, families: [ids.family[1]] });
    expect(status).toBe(200);
    expect(body.aupairs.map((p) => p.id)).toEqual([ids.aupair[5], ids.aupair[2]]);
    expect(body.families.map((f) => f.id)).toEqual([ids.family[1]]);
    expect((await app.browser().post('/profiles/lookup', {})).body).toEqual({ aupairs: [], families: [] });
  });

  it.each([
    ['101 ids', { aupairs: Array.from({ length: 101 }, () => randomUUID()) }],
    ['ids that are not text', { aupairs: [{ $ne: null }] }],
    ['an unknown field', { aupairs: [], users: [] }],
  ])('refuses a lookup with %s', async (_name, body) => {
    expect((await app.browser().post('/profiles/lookup', body)).status).toBe(400);
  });

  it('only take a lookup from this site', async () => {
    const response = await app.browser({ headers: { origin: 'https://evil.example' } }).post('/profiles/lookup', { aupairs: [] });
    expect(response.status).toBe(403);
  });

  it('mark a member\'s own profile', async () => {
    const own = await member(app);
    const { id } = (await own.browser.post('/me/profile/publish', {
      age: 24, region: 'luzon', province: 'Pampanga', languages: ['tl'], experienceYears: 2, ageGroups: ['baby'], skills: [],
      education: 'college', availableFrom: `${new Date().getFullYear() + 1}-05`, durationMonths: 12, preferredCountries: ['denmark'],
      bio: 'I have cared for babies in my family for many years now.', bioLang: 'en',
    }, { 'x-apc-user': own.user.id })).body;
    expect((await own.browser.get(`/au-pairs/${id}`)).body.isOwn).toBe(true);
    expect((await app.browser().get(`/au-pairs/${id}`)).body.isOwn).toBe(false);
  });
});

describe('suggestions', () => {
  const as = (who) => ({ 'x-apc-user': who.user.id });
  const draft = (who, data) => who.browser.put('/me/profile/draft', { draft: data, editor: { id: randomUUID(), seq: 1 } }, as(who));
  const suggested = async (who) => {
    const { status, body } = await who.browser.get('/me/suggestions');
    expect(status).toBe(200);
    return body.map((p) => p.id);
  };

  it('give an au pair the families browse.js would, from the saved draft', async () => {
    const maria = await member(app);
    const profile = { preferredCountries: ['belgium', 'iceland'] };
    await draft(maria, profile);
    const families = await everything('/families', {});
    expect(await suggested(maria)).toEqual(suggestFamilies(families, profile).map((f) => f.id));
    expect((await suggested(maria))).toHaveLength(3);
  });

  it('give a family the au pairs browse.js would, from the saved draft', async () => {
    const family = await member(app, { role: 'family' });
    for (const profile of [{ country: 'sweden', childrenAges: ['3', 10] }, { country: 'denmark', childrenAges: [] }, { country: 'austria', childrenAges: [16] }]) {
      await draft(family, profile);
      const auPairs = await everything('/au-pairs', {});
      expect(await suggested(family)).toEqual(suggestAuPairs(auPairs, profile).map((p) => p.id));
    }
  });

  it('use the published profile when there is no draft, and the draft when there is', async () => {
    const maria = await member(app);
    await maria.browser.post('/me/profile/publish', {
      age: 24, region: 'luzon', province: 'Pampanga', languages: ['tl'], experienceYears: 2, ageGroups: ['baby'], skills: [],
      education: 'college', availableFrom: `${new Date().getFullYear() + 1}-05`, durationMonths: 12, preferredCountries: ['united-states'],
      bio: 'I have cared for babies in my family for many years now.', bioLang: 'en',
    }, as(maria));
    const families = await everything('/families', {});
    expect(await suggested(maria)).toEqual(suggestFamilies(families, { preferredCountries: ['united-states'] }).map((f) => f.id));
    await draft(maria, { preferredCountries: ['austria'] });
    expect(await suggested(maria)).toEqual(suggestFamilies(families, { preferredCountries: ['austria'] }).map((f) => f.id));
  });

  it('are none, not an error, for an incomplete draft', async () => {
    const maria = await member(app);
    expect(await suggested(maria)).toEqual([]);
    await draft(maria, { age: '2' });
    expect(await suggested(maria)).toEqual([]);
    const family = await member(app, { role: 'family' });
    await draft(family, { childrenAges: [3] });
    expect(await suggested(family)).toEqual([]);
  });

  it('come only from what was saved, never the request', async () => {
    const maria = await member(app);
    expect((await maria.browser.get('/me/suggestions?preferredCountries=denmark')).status).toBe(400);
    expect((await app.browser().get('/me/suggestions')).status).toBe(401);
  });

  it("show a family's private fields to the member they are suggested to", async () => {
    const maria = await member(app);
    await draft(maria, { preferredCountries: ['denmark'] });
    const { body } = await maria.browser.get('/me/suggestions');
    expect(body.length).toBeGreaterThan(0);
    expect(body[0]).toHaveProperty('childrenAges');
  });
});
