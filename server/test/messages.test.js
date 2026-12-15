import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { member, startAuthApp } from './authHarness.js';
import { as, publishedMember, snapshot, start } from './messagesHarness.js';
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

describe('starting a conversation', () => {
  it('opens one with the member behind a public profile', async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family', { lastName: 'Jensen' });
    const { status, body } = await start(maria, family);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/), isSample: false, unread: 0, blockedByMe: false, canSend: true, risks: [], messages: [],
      with: { id: family.profileId, name: 'The Jensen family', role: 'family' },
    });
    expect(JSON.stringify(body)).not.toContain(family.user.id);
  });

  it('names an au pair by first name and initial', async () => {
    const family = await member(app, { role: 'family' });
    const maria = await publishedMember(app, 'aupair', { firstName: 'Maria', lastName: 'santos' });
    expect((await start(family, maria)).body.with).toEqual({ id: maria.profileId, name: 'Maria S.', role: 'aupair' });
  });

  it('gives back the same one every time, without counting it again', async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    const first = (await start(maria, family)).body.id;
    for (let i = 0; i < 12; i += 1) expect((await start(maria, family)).body.id).toBe(first);
  });

  it('makes one, however many start at the same moment from both sides', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    const results = await Promise.all([1, 2, 3].flatMap(() => [start(maria, family), start(family, maria)]));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
  });

  it.each([
    ['an unknown profile', () => ({ id: randomUUID(), role: 'family' })],
    ['an old sample id', () => ({ id: 'fam-001', role: 'family' })],
    ['a profile of the other role', (family) => ({ id: family.profileId, role: 'aupair' })],
  ])('is 404 for %s', async (_name, body) => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    expect((await maria.browser.post('/me/conversations', body(family), as(maria))).status).toBe(404);
  });

  it('is 400 with oneself', async () => {
    const maria = await publishedMember(app);
    expect((await start(maria, maria)).body.error.code).toBe('self');
  });

  it.each([
    ['an unknown field', { id: randomUUID(), role: 'family', userId: 'x' }],
    ['a user id instead', { userId: randomUUID() }],
    ['an unknown role', { id: randomUUID(), role: 'admin' }],
  ])('refuses %s', async (_name, body) => {
    const maria = await member(app);
    expect((await maria.browser.post('/me/conversations', body, as(maria))).status).toBe(400);
  });

  it('limits new conversations to 10 a day', async () => {
    const maria = await member(app);
    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await start(maria, await publishedMember(app, 'family'))).status);
    expect(statuses).toEqual([...Array(10).fill(200), 429]);
  }, 60000);
});

describe('reading conversations', () => {
  it("lets nobody else in, answering exactly as for one that doesn't exist", async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    const { id } = (await start(maria, family)).body;
    const stranger = await member(app);
    const theirs = await stranger.browser.get(`/me/conversations/${id}`);
    const none = await stranger.browser.get(`/me/conversations/${randomUUID()}`);
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual(none.body);
    expect((await stranger.browser.get('/me/conversations/not-a-uuid')).status).toBe(404);
  });

  it("keeps an empty conversation from the other member's list", async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    const { id } = (await start(maria, family)).body;
    expect((await maria.browser.get('/me/conversations')).body).toMatchObject({ total: 1, page: 1, items: [{ id }] });
    expect((await family.browser.get('/me/conversations')).body).toMatchObject({ total: 0, items: [] });
    expect((await family.browser.get(`/me/conversations/${id}`)).status).toBe(404);
  });

  it('changes nothing by reading', async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    const { id } = (await start(maria, family)).body;
    const before = await snapshot(database);
    await maria.browser.get('/me/conversations');
    await maria.browser.get(`/me/conversations/${id}`);
    await maria.browser.get(`/me/conversations/${id}?before=5`);
    expect(await snapshot(database)).toBe(before);
  });

  it('need a session, and writes need their account named', async () => {
    const maria = await member(app);
    const family = await publishedMember(app, 'family');
    const stranger = app.browser();
    expect((await stranger.get('/me/conversations')).status).toBe(401);
    expect((await stranger.post('/me/conversations', { id: family.profileId, role: 'family' })).status).toBe(401);
    expect((await start(maria, family, {})).status).toBe(400);
    expect((await start(maria, family, as(family))).status).toBe(409);
  });

  it.each(['page=0', 'page=abc', 'page=1&page=2', 'x=1'])('refuses a list with %s', async (q) => {
    const maria = await member(app);
    expect((await maria.browser.get(`/me/conversations?${q}`)).status).toBe(400);
  });
});
