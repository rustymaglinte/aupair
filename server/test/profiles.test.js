import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { member, startAuthApp } from './authHarness.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let app;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  app = await startAuthApp(database);
});
afterAll(async () => {
  await app?.close();
  await database?.drop();
});
beforeEach(() => database.app.deleteFrom('rate_limit').execute());

const as = (who) => ({ 'x-apc-user': who.user.id });
const save = (who, draft, editor = { id: randomUUID(), seq: 1 }, headers = as(who)) =>
  who.browser.put('/me/profile/draft', { draft, editor }, headers);
const mine = async (who) => (await who.browser.get('/me/profile')).body;

describe('drafts', () => {
  it('need a session', async () => {
    const stranger = app.browser();
    expect((await stranger.get('/me/profile')).status).toBe(401);
    expect((await stranger.put('/me/profile/draft', { draft: {}, editor: { id: randomUUID(), seq: 1 } })).status).toBe(401);
  });

  it('start empty', async () => {
    const maria = await member(app);
    expect(await mine(maria)).toEqual({ draft: null, published: null });
  });

  it('save while incomplete, and come back with the role and names from the account', async () => {
    const maria = await member(app, { firstName: 'Maria', lastName: 'Santos' });
    const response = await save(maria, { age: '2', province: 'Ceb', role: 'family', firstName: 'Admin', lastInitial: 'Z', id: 'x', isSample: true });
    expect(response).toMatchObject({ status: 200, body: { persisted: true } });
    expect((await mine(maria)).draft).toEqual({ age: '2', province: 'Ceb', role: 'aupair', firstName: 'Maria', lastInitial: 'S', hasVideo: false });
  });

  it("keep a family's draft as a family's", async () => {
    const family = await member(app, { role: 'family' });
    await save(family, { name: 'The Jensen family', childrenAges: ['3', 7], pocketMoney: { amount: '600' }, pets: true });
    expect((await mine(family)).draft).toEqual({ name: 'The Jensen family', childrenAges: ['3', 7], pocketMoney: { amount: '600' }, pets: true, role: 'family' });
  });

  it('ignore a save that arrives after a newer one from the same editor', async () => {
    const maria = await member(app);
    const id = randomUUID();
    await save(maria, { province: 'two' }, { id, seq: 2 });
    expect((await save(maria, { province: 'one' }, { id, seq: 1 })).status).toBe(200);
    expect((await save(maria, { province: 'two again' }, { id, seq: 2 })).status).toBe(200);
    expect((await mine(maria)).draft.province).toBe('two');
  });

  it('let another tab or device win by arriving last', async () => {
    const maria = await member(app);
    await save(maria, { province: 'tab one' }, { id: randomUUID(), seq: 50 });
    await save(maria, { province: 'tab two' }, { id: randomUUID(), seq: 1 });
    expect((await mine(maria)).draft.province).toBe('tab two');
  });

  it("can't touch someone else's draft by any body, header or query", async () => {
    const maria = await member(app);
    const ana = await member(app);
    await save(ana, { province: 'Ana' });
    expect((await maria.browser.put('/me/profile/draft', { draft: {}, editor: { id: randomUUID(), seq: 1 }, userId: ana.user.id }, as(maria))).status).toBe(400);
    expect((await maria.browser.put(`/me/profile/draft?userId=${ana.user.id}`, { draft: {}, editor: { id: randomUUID(), seq: 1 } }, as(maria))).status).toBe(400);
    expect((await save(maria, { province: 'Maria' }, undefined, as(ana))).status).toBe(409);
    expect((await maria.browser.get(`/me/profile?userId=${ana.user.id}`)).status).toBe(400);
    expect((await mine(ana)).draft.province).toBe('Ana');
    expect((await mine(maria)).draft).toBeNull();
  });

  it('must name their account', async () => {
    const maria = await member(app);
    expect((await save(maria, {}, undefined, {})).status).toBe(400);
  });

  it.each([
    ['an unknown field', { nationality: 'PH' }],
    ['a field of the other role', { childrenAges: [3] }],
    ['an object for a text', { province: { $ne: 1 } }],
    ['a NUL', { province: 'Ce\u0000bu' }],
    ['half a surrogate pair', { bio: 'I love kids \uD83D' }],
    ['too many languages', { languages: Array.from({ length: 21 }, (_, i) => `l${i}`) }],
    ['a long text', { province: 'x'.repeat(201) }],
  ])('refuse %s', async (_name, draft) => {
    const maria = await member(app);
    const response = await save(maria, draft);
    expect(response.status).toBe(400);
  });

  it.each([
    ['no editor', { draft: {} }],
    ['an editor that is not a uuid', { draft: {}, editor: { id: 'tab-1', seq: 1 } }],
    ['a negative seq', { draft: {}, editor: { id: randomUUID(), seq: -1 } }],
    ['a draft that is a list', { draft: [1], editor: { id: randomUUID(), seq: 1 } }],
  ])('refuse %s', async (_name, body) => {
    const maria = await member(app);
    expect((await maria.browser.put('/me/profile/draft', body, as(maria))).status).toBe(400);
  });

  it('refuse a draft over 32 KB with 413, before looking inside', async () => {
    const maria = await member(app);
    expect((await save(maria, { bio: 'x'.repeat(40000) })).status).toBe(413);
    expect((await mine(maria)).draft).toBeNull();
  });

  it('limit saves to 120 a minute', async () => {
    const maria = await member(app);
    const id = randomUUID();
    const statuses = [];
    for (let seq = 1; seq <= 121; seq += 1) statuses.push((await save(maria, { province: `v${seq}` }, { id, seq })).status);
    expect(statuses.slice(0, 120).every((status) => status === 200)).toBe(true);
    expect(statuses[120]).toBe(429);
  }, 60000);
});

const later = `${new Date().getFullYear() + 1}-03`;
const auPairProfile = (change = {}) => ({
  role: 'aupair', firstName: 'Forged', lastInitial: 'X', age: '24', region: 'visayas', province: 'Cebu',
  languages: ['ceb', 'en'], experienceYears: '3', ageGroups: ['school', 'toddler'], skills: ['cooking'],
  education: 'college', availableFrom: later, durationMonths: 12, preferredCountries: ['denmark', 'sweden'],
  hasVideo: true, bio: 'I have looked after my three younger cousins for years and love it.', bioLang: 'en', ...change,
});
const familyProfile = (change = {}) => ({
  role: 'family', name: 'The Jensen family', country: 'denmark', area: '', city: 'Aarhus', childrenAges: ['3', 7],
  languages: ['da', 'en'], lookingFor: ['cooking'], pocketMoney: { amount: '4600', currency: 'DKK', period: 'month' },
  hoursPerWeek: '30', startDate: later, durationMonths: '12', pets: false,
  bio: 'We are a family of four in Aarhus who love the outdoors and cooking.', bioLang: 'en', ...change,
});
const publish = (who, profile, headers = as(who)) => who.browser.post('/me/profile/publish', profile, headers);

describe('publishing', () => {
  it("publishes an au pair's profile, with the names from the account", async () => {
    const maria = await member(app, { firstName: 'Maria', lastName: 'santos' });
    const { status, body } = await publish(maria, auPairProfile());
    expect(status).toBe(200);
    expect(body).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/), isSample: false, isOwn: true, firstName: 'Maria', lastInitial: 'S',
      age: 24, experienceYears: 3, durationMonths: 12, hasVideo: false, joined: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect(JSON.stringify(body)).not.toMatch(/Forged|santos|@/);
    expect((await mine(maria)).published).toEqual(body);
  });

  it("publishes a family's profile, private fields included for its owner", async () => {
    const family = await member(app, { role: 'family' });
    const { status, body } = await publish(family, familyProfile());
    expect(status).toBe(200);
    expect(body).toMatchObject({
      city: 'Aarhus', childrenAges: [3, 7], hoursPerWeek: 30, pocketMoney: { amount: 4600, currency: 'DKK', period: 'month' },
    });
    expect(body).not.toHaveProperty('area');
    expect(body).not.toHaveProperty('restricted');
  });

  it('keeps the id and join date when published again, and leaves the draft alone', async () => {
    const maria = await member(app);
    await save(maria, { province: 'still typing' });
    const first = (await publish(maria, auPairProfile())).body;
    const second = (await publish(maria, auPairProfile({ province: 'Bohol' }))).body;
    expect(second).toMatchObject({ id: first.id, joined: first.joined, province: 'Bohol' });
    expect((await mine(maria)).draft.province).toBe('still typing');
  });

  it('leaves one row with one id after publishes at the same moment', async () => {
    const maria = await member(app);
    const results = await Promise.all([1, 2, 3, 4].map((n) => publish(maria, auPairProfile({ province: `P${n}` }))));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    const rows = await database.app.selectFrom('au_pair_profile').select('id').where('user_id', '=', maria.user.id).execute();
    expect(rows).toHaveLength(1);
  });

  it("can't publish the other role's profile", async () => {
    const family = await member(app, { role: 'family' });
    expect((await publish(family, auPairProfile())).status).toBe(400);
    const maria = await member(app);
    expect((await publish(maria, familyProfile())).status).toBe(400);
  });

  it('must be for the signed-in account', async () => {
    const maria = await member(app);
    const ana = await member(app);
    expect((await publish(maria, auPairProfile(), as(ana))).status).toBe(409);
    expect((await publish(maria, auPairProfile(), {})).status).toBe(400);
    expect((await app.browser().post('/me/profile/publish', auPairProfile())).status).toBe(401);
  });

  it.each([
    ['age 17', { age: '17' }, 'age'],
    ['age 36', { age: 36 }, 'age'],
    ['age as words', { age: 'twenty' }, 'age'],
    ['no age', { age: undefined }, 'age'],
    ['an unknown region', { region: 'manila' }, 'region'],
    ['a blank province', { province: '   ' }, 'province'],
    ['a province with a newline', { province: 'Ce\nbu' }, 'province'],
    ['a province with reversed text', { province: 'Ce\u202Ebu' }, 'province'],
    ['a NUL', { province: 'Ce\u0000bu' }, 'province'],
    ['a long province', { province: 'x'.repeat(81) }, 'province'],
    ['an object for a province', { province: { $gt: '' } }, 'province'],
    ['an unknown language', { languages: ['klingon'] }, 'languages'],
    ['a repeated language', { languages: ['en', 'en'] }, 'languages'],
    ['no languages', { languages: [] }, 'languages'],
    ['an unknown skill', { skills: ['juggling'] }, 'skills'],
    ['an unknown age group', { ageGroups: ['adult'] }, 'ageGroups'],
    ['an unknown education', { education: 'phd' }, 'education'],
    ['an impossible month', { availableFrom: '2027-13' }, 'availableFrom'],
    ['a past month', { availableFrom: '2020-01' }, 'availableFrom'],
    ['a stay of 25 months', { durationMonths: 25 }, 'durationMonths'],
    ['a month years ahead', { availableFrom: '9999-12' }, 'availableFrom'],
    ['an invisible province', { province: '\u200B' }, 'province'],
    ['a province padded with a word joiner', { province: 'Ce\u2060bu' }, 'province'],
    ['a bio with a word joiner', { bio: `${'I like kids a lot. '.repeat(4)}\u2060` }, 'bio'],
    ['a bio with tag characters outside a flag', { bio: `${'I like kids a lot. '.repeat(4)}\u{E0067}\u{E0062}` }, 'bio'],
    ['a suspended country', { preferredCountries: ['denmark', 'france'] }, 'preferredCountries'],
    ['an unknown country', { preferredCountries: ['atlantis'] }, 'preferredCountries'],
    ['a repeated country', { preferredCountries: ['denmark', 'denmark'] }, 'preferredCountries'],
    ['a short bio', { bio: 'I like kids.' }, 'bio'],
    ['a bio with a tab', { bio: `${'I like kids a lot. '.repeat(4)}\tmore` }, 'bio'],
    ['a long bio', { bio: 'x'.repeat(2001) }, 'bio'],
    ['an unknown field', { nationality: 'PH' }, 'nationality'],
  ])('refuses an au pair with %s', async (_name, change, field) => {
    const maria = await member(app);
    const response = await publish(maria, auPairProfile(change));
    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'invalid', fields: expect.arrayContaining([field]) });
  });

  it.each([
    ['a suspended country', { country: 'france', pocketMoney: { amount: 500, currency: 'EUR', period: 'month' } }, 'country'],
    ['Belgium without an area', { country: 'belgium', pocketMoney: { amount: 500, currency: 'EUR', period: 'month' } }, 'area'],
    ['an area of another country', { country: 'belgium', area: 'bavaria', pocketMoney: { amount: 500, currency: 'EUR', period: 'month' } }, 'area'],
    ['an area where there are none', { area: 'flanders' }, 'area'],
    ['the wrong currency', { pocketMoney: { amount: 600, currency: 'EUR', period: 'month' } }, 'pocketMoney'],
    ['the wrong period', { pocketMoney: { amount: 1100, currency: 'DKK', period: 'week' } }, 'pocketMoney'],
    ['no pocket money', { pocketMoney: { amount: '0', currency: 'DKK', period: 'month' } }, 'pocketMoney'],
    ['a child of 18', { childrenAges: [3, 18] }, 'childrenAges'],
    ['no children', { childrenAges: [] }, 'childrenAges'],
    ['81 hours', { hoursPerWeek: 81 }, 'hoursPerWeek'],
    ['a stay longer than the country allows', { country: 'sweden', pocketMoney: { amount: 4000, currency: 'SEK', period: 'month' }, durationMonths: 13 }, 'durationMonths'],
    ['a past start', { startDate: '2020-01' }, 'startDate'],
    ['an unknown language', { languages: ['tl', 'xx'] }, 'languages'],
    ['a city with a bidi character', { city: 'Aar\u2066hus' }, 'city'],
    ['an invisible name', { name: '\u200B' }, 'name'],
    ['an invisible city', { city: '\u200B\u200B' }, 'city'],
    ['a name of punctuation only', { name: '---' }, 'name'],
    ['a start years ahead', { startDate: '9999-12' }, 'startDate'],
  ])('refuses a family with %s', async (_name, change, field) => {
    const family = await member(app, { role: 'family' });
    const response = await publish(family, familyProfile(change));
    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'invalid', fields: expect.arrayContaining([field]) });
  });

  it('accepts names and bios in other scripts, with emoji', async () => {
    const family = await member(app, { role: 'family' });
    const response = await publish(family, familyProfile({
      name: 'Pamilyang \u0645\u06CC\u200C\u0631\u0627', city: 'Z\u00FCrich-K\u00F6ln',
      bio: 'We love cooking together \u2764\uFE0F and our kids \uD83D\uDC67\u200D\uD83D\uDC66 love music. \u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
    }));
    expect(response.status).toBe(200);
  });

  it('removes zero-width spaces pasted into a bio', async () => {
    const maria = await member(app);
    const response = await publish(maria, auPairProfile({ bio: `I have looked \u200Bafter my cousins for years and love it.\uFEFF` }));
    expect(response.status).toBe(200);
    expect(response.body.bio).toBe('I have looked after my cousins for years and love it.');
  });

  it('accepts an area where the country has them, and twins', async () => {
    const family = await member(app, { role: 'family' });
    const response = await publish(family, familyProfile({ country: 'belgium', area: 'flanders', childrenAges: [4, 4], pocketMoney: { amount: 500, currency: 'EUR', period: 'month' } }));
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ area: 'flanders', childrenAges: [4, 4] });
  });

  it('publishes an offer that breaks the rules: the badge shows it (D1)', async () => {
    const family = await member(app, { role: 'family' });
    expect((await publish(family, familyProfile({ pocketMoney: { amount: 10, currency: 'DKK', period: 'month' }, hoursPerWeek: 60 }))).status).toBe(200);
  });

  it('keeps a start month that has passed since it was published', async () => {
    const family = await member(app, { role: 'family' });
    await publish(family, familyProfile());
    await database.app.updateTable('family_profile').set({ start_month: '2020-01' }).where('user_id', '=', family.user.id).execute();
    expect((await publish(family, familyProfile({ startDate: '2020-01', city: 'Odense' }))).status).toBe(200);
  });

  it('limits publishing to 10 an hour', async () => {
    const maria = await member(app);
    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await publish(maria, auPairProfile())).status);
    expect(statuses).toEqual([...Array(10).fill(200), 429]);
  }, 30000);
});

describe('every published field', () => {
  const BAD = {
    missing: undefined,
    'an object': { $gt: '' },
    'a list of objects': [{}],
    'a huge text': 'x'.repeat(20000),
    'a NUL': 'a\u0000b',
    'reversed text': 'a\u202Eb',
    'half a surrogate pair': 'a\uD800',
    null: null,
  };
  const cases = [['aupair', auPairProfile()], ['family', familyProfile()]].flatMap(([role, profile]) =>
    Object.keys(profile).filter((field) => !['role', 'firstName', 'lastInitial', 'hasVideo'].includes(field))
      .flatMap((field) => Object.entries(BAD).map(([kind, value]) => [role, field, kind, value, profile])));

  it.each(cases)('%s %s: %s is 400, never 500', async (role, field, _kind, value, profile) => {
    const who = await member(app, role === 'family' ? { role: 'family' } : {});
    const response = await publish(who, { ...profile, [field]: value });
    // A family's area may be left out or null: it is then checked against the country.
    if (field === 'area' && (value === undefined || value === null)) {
      expect(response.status).toBe(200);
      return;
    }
    expect(response.status).toBe(400);
    expect(response.body.error.fields).toContain(field);
  }, 30000);
});
