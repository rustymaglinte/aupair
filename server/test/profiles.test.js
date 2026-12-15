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
