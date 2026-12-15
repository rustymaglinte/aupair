import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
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

const send = (who, id, text, clientId = randomUUID(), headers = as(who)) =>
  who.browser.post(`/me/conversations/${id}/messages`, { text, clientId }, headers);

async function pair() {
  const maria = await publishedMember(app, 'aupair');
  const family = await publishedMember(app, 'family');
  const { id } = (await start(family, maria)).body;
  return { maria, family, id };
}

describe('sending', () => {
  it('delivers the message to both, as text', async () => {
    const { maria, family, id } = await pair();
    const { status, body } = await send(family, id, '  Hello Maria! <b>Welcome</b>\n\tSee you  ');
    expect(status).toBe(200);
    expect(body).toEqual({ id: expect.stringMatching(/^\d+$/), from: 'me', text: 'Hello Maria! <b>Welcome</b>\n\tSee you', erased: false, at: expect.any(String), risks: [] });
    const theirs = (await maria.browser.get(`/me/conversations/${id}`)).body;
    expect(theirs.messages).toEqual([{ ...body, from: 'them' }]);
    expect((await maria.browser.get('/me/conversations')).body.total).toBe(1);
  });

  it('keeps one message for ten identical sends, and gives back the first for a retry', async () => {
    const { family, id } = await pair();
    const clientId = randomUUID();
    const results = await Promise.all(Array.from({ length: 10 }, () => send(family, id, 'Hello once', clientId)));
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect((await send(family, id, 'Different text', clientId)).body.text).toBe('Hello once');
    const rows = await database.app.selectFrom('message').select('id').where('conversation_id', '=', id).execute();
    expect(rows).toHaveLength(1);
  });

  it.each([
    ['English', 'Please pay the processing fee via GCash before your visa', ['money']],
    ['Filipino', 'Magbayad ka muna ng 5,000 pesos para sa placement', ['money']],
    ['Taglish', 'Send mo na yung copy ng passport mo para ma-process', ['documents']],
    ['an app', "Let's talk on WhatsApp instead, it's easier", ['offPlatform']],
    ['a zero-width trick', 'Message me on Whats\u200BApp and send the fe\u200Be', ['money', 'offPlatform']],
    ['an everyday message', 'The kids loved the park today. See you on Monday!', []],
  ])('flags %s on the server', async (_name, text, risks) => {
    const { maria, family, id } = await pair();
    const sent = (await send(family, id, text)).body;
    expect(sent.risks).toEqual(risks);
    const seen = (await maria.browser.get(`/me/conversations/${id}`)).body;
    expect(seen.risks).toEqual(risks);
    expect((await family.browser.get(`/me/conversations/${id}`)).body.risks).toEqual([]);
  });

  it('takes no flags from the sender', async () => {
    const { family, id } = await pair();
    const response = await family.browser.post(`/me/conversations/${id}/messages`, { text: 'Pay me', clientId: randomUUID(), risks: [] }, as(family));
    expect(response.status).toBe(400);
  });

  it.each([
    ['nothing', '   '],
    ['2,001 characters', 'x'.repeat(2001)],
    ['1,001 emoji (2,002 units)', '\uD83D\uDE00'.repeat(1001)],
    ['a NUL', 'he\u0000llo'],
    ['half a surrogate pair', 'hello \uD83D'],
    ['an object', { $gt: '' }],
  ])('refuses %s', async (_name, text) => {
    const { family, id } = await pair();
    expect((await send(family, id, text)).status).toBe(400);
  });

  it('accepts 2,000 characters', async () => {
    const { family, id } = await pair();
    expect((await send(family, id, 'x'.repeat(2000))).status).toBe(200);
  });

  it("lets nobody else send, answering as for one that doesn't exist, and writes nothing", async () => {
    const { id } = await pair();
    const stranger = await member(app);
    const before = await snapshot(database);
    const theirs = await send(stranger, id, 'Hello');
    const none = await send(stranger, randomUUID(), 'Hello');
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual(none.body);
    expect(await snapshot(database)).toBe(before);
  });

  it('needs a session and the right account', async () => {
    const { maria, family, id } = await pair();
    expect((await app.browser().post(`/me/conversations/${id}/messages`, { text: 'Hi', clientId: randomUUID() })).status).toBe(401);
    expect((await send(family, id, 'Hi', randomUUID(), as(maria))).status).toBe(409);
    expect((await send(family, id, 'Hi', randomUUID(), {})).status).toBe(400);
  });

  it('limits messages to 30 a minute, not counting retries', async () => {
    const { family, id } = await pair();
    const clientId = randomUUID();
    for (let i = 0; i < 5; i += 1) await send(family, id, 'retry', clientId);
    const statuses = [];
    for (let i = 0; i < 30; i += 1) statuses.push((await send(family, id, `message ${i}`)).status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(29);
    expect(statuses.at(-1)).toBe(429);
  }, 30000);

  it('alerts when a sender is flagged in three conversations a day, without the text', async () => {
    const family = await publishedMember(app, 'family');
    for (let i = 0; i < 3; i += 1) {
      const maria = await publishedMember(app, 'aupair');
      const { id } = (await start(family, maria)).body;
      await send(family, id, 'Send the placement fee by GCash today SECRET-WORDING');
    }
    const logs = app.allLogs();
    expect(logs).toContain('flagged in several conversations');
    expect(logs).not.toContain('SECRET-WORDING');
  });

  it('leaves no message text in the logs, even when the database fails', async () => {
    const { family, id } = await pair();
    await sql`alter table message add constraint probe_fail check (body is distinct from 'BOOM-SECRET-TEXT')`.execute(database.owner);
    try {
      expect((await send(family, id, 'BOOM-SECRET-TEXT')).status).toBe(500);
    } finally {
      await sql`alter table message drop constraint probe_fail`.execute(database.owner);
    }
    expect(app.allLogs()).toContain('request errored');
    expect(app.allLogs()).not.toContain('BOOM-SECRET-TEXT');
  });
});

describe('unread messages', () => {
  const unread = async (who) => (await who.browser.get('/me/conversations/unread-count')).body;
  const read = (who, id, upTo, headers = as(who)) => who.browser.post(`/me/conversations/${id}/read`, { upTo: String(upTo) }, headers);

  it("count others' messages until read, never one's own", async () => {
    const { maria, family, id } = await pair();
    expect(await unread(maria)).toBe(0);
    const first = (await send(family, id, 'One')).body;
    await send(family, id, 'Two');
    expect(await unread(maria)).toBe(2);
    expect(await unread(family)).toBe(0);
    expect((await maria.browser.get('/me/conversations')).body.items[0].unread).toBe(2);

    expect((await read(maria, id, first.id)).status).toBe(204);
    expect(await unread(maria)).toBe(1);
  });

  it("can't be marked read beyond the thread, nor backwards", async () => {
    const { maria, family, id } = await pair();
    const one = (await send(family, id, 'One')).body;
    await read(maria, id, '999999999999');
    expect(await unread(maria)).toBe(0);
    // A message sent later is still unread.
    await send(family, id, 'Later');
    expect(await unread(maria)).toBe(1);
    await read(maria, id, one.id);
    expect(await unread(maria)).toBe(1);
  });

  it("doesn't count an empty thread someone else opened", async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    await start(family, maria);
    expect(await unread(maria)).toBe(0);
  });

  it('are not changed by reading the thread', async () => {
    const { maria, family, id } = await pair();
    await send(family, id, 'One');
    const before = await snapshot(database);
    await maria.browser.get(`/me/conversations/${id}`);
    await maria.browser.get('/me/conversations/unread-count');
    expect(await snapshot(database)).toBe(before);
    expect(await unread(maria)).toBe(1);
  });

  it("can't be marked by anyone else, who gets a 404 like for nothing", async () => {
    const { maria, family, id } = await pair();
    const sent = (await send(family, id, 'One')).body;
    const stranger = await member(app);
    const before = await snapshot(database);
    const theirs = await read(stranger, id, sent.id);
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual((await read(stranger, randomUUID(), sent.id)).body);
    expect(await snapshot(database)).toBe(before);
    expect((await read(maria, id, sent.id, as(family))).status).toBe(409);
    expect((await app.browser().post(`/me/conversations/${id}/read`, { upTo: '1' })).status).toBe(401);
  });

  it.each([['0'], ['-1'], ['1.5'], ['abc'], ['1'.repeat(19)]])('refuses upTo %s', async (upTo) => {
    const { maria, id } = await pair();
    expect((await maria.browser.post(`/me/conversations/${id}/read`, { upTo }, as(maria))).status).toBe(400);
  });
});
