import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { member, person, startAuthApp } from './authHarness.js';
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

const send = (who, id, text) => who.browser.post(`/me/conversations/${id}/messages`, { text, clientId: randomUUID() }, as(who));
const report = (who, id, body = { reason: 'money', details: 'Asked for a fee' }, headers = as(who)) =>
  who.browser.post(`/me/conversations/${id}/report`, body, headers);
const reports = () => database.app.selectFrom('report').selectAll().orderBy('created_at').execute();

async function scam() {
  const maria = await publishedMember(app, 'aupair', { firstName: 'Maria', lastName: 'Cruz' });
  const scammer = await publishedMember(app, 'family', { lastName: 'Fakename' });
  const { id } = (await start(scammer, maria)).body;
  await send(scammer, id, 'Welcome! Please send the 15,000 pesos placement fee by GCash.');
  await send(maria, id, 'Why do I need to pay?');
  return { maria, scammer, id };
}

describe('reporting', () => {
  it('keeps a snapshot of the evidence, with public names and no contact details', async () => {
    const { maria, scammer, id } = await scam();
    const response = await report(maria, id);
    expect(response.status).toBe(202);
    const [saved] = (await reports()).filter((r) => r.conversation_id === id);
    expect(saved).toMatchObject({ reporter_id: maria.user.id, reported_id: scammer.user.id, reason: 'money', details: 'Asked for a fee', status: 'open' });
    expect(saved.evidence).toEqual({
      reporter: { id: maria.user.id, name: 'Maria C.' },
      reported: { id: scammer.user.id, name: 'The Fakename family', role: 'family', bio: 'We are a family of three in Aarhus who love cooking.' },
      messages: [
        { from: 'reported', text: 'Welcome! Please send the 15,000 pesos placement fee by GCash.', at: expect.any(String), risks: ['money'] },
        { from: 'reporter', text: 'Why do I need to pay?', at: expect.any(String), risks: ['money'] },
      ],
    });
    expect(JSON.stringify(saved.evidence)).not.toMatch(/@example\.com|session|ip/i);
  });

  it('keeps every flagged message, however much came after', async () => {
    const { maria, scammer, id } = await scam();
    // Filler, inserted directly: sending it would take minutes at 30 a minute.
    for (let i = 0; i < 60; i += 1) {
      await database.app.insertInto('message').values({ conversation_id: id, sender_id: scammer.user.id, client_id: randomUUID(), body: `ok ${i}` }).execute();
    }
    await report(maria, id);
    const saved = (await reports()).find((r) => r.conversation_id === id);
    expect(saved.evidence.messages[0].text).toContain('placement fee');
    expect(saved.evidence.messages).toHaveLength(51);
    expect(saved.evidence.messages.at(-1).text).toBe('ok 59');
  });

  it('keeps the evidence when the messages are erased and both members deleted', async () => {
    const { maria, scammer, id } = await scam();
    await report(maria, id);
    await database.app.updateTable('message').set({ body: null, erased_at: new Date() }).where('conversation_id', '=', id).execute();
    await database.app.deleteFrom('user').where('id', 'in', [maria.user.id, scammer.user.id]).execute();
    const saved = (await reports()).find((r) => r.evidence.reported.id === scammer.user.id);
    expect(saved.evidence.messages[0].text).toContain('placement fee');
    expect(saved).toMatchObject({ reporter_id: null, reported_id: null });
  });

  it('takes one open report per conversation, answering the same to another', async () => {
    const { maria, id } = await scam();
    await report(maria, id);
    const before = await snapshot(database);
    expect((await report(maria, id, { reason: 'fake' })).status).toBe(202);
    expect(await snapshot(database)).toBe(before);
  });

  it("can't be made on someone else's conversation, answering as for none and writing nothing", async () => {
    const { id } = await scam();
    const stranger = await member(app);
    const before = await snapshot(database);
    const theirs = await report(stranger, id);
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual((await report(stranger, randomUUID())).body);
    expect((await report(stranger, 'not-a-uuid')).status).toBe(404);
    expect(await snapshot(database)).toBe(before);
  });

  it('needs a session and the right account', async () => {
    const { maria, scammer, id } = await scam();
    expect((await app.browser().post(`/me/conversations/${id}/report`, { reason: 'money' })).status).toBe(401);
    expect((await report(maria, id, undefined, as(scammer))).status).toBe(409);
    expect((await report(maria, id, undefined, {})).status).toBe(400);
  });

  it.each([
    ['an unknown reason', { reason: 'spam' }],
    ['long details', { reason: 'other', details: 'x'.repeat(1001) }],
    ['a NUL', { reason: 'other', details: 'a\u0000b' }],
    ['an unknown field', { reason: 'money', reportedId: 'x' }],
  ])('refuses %s', async (_name, body) => {
    const { maria, id } = await scam();
    expect((await report(maria, id, body)).status).toBe(400);
  });

  it('still takes a report on a member who deleted their account after writing', async () => {
    const { maria, scammer, id } = await scam();
    await database.app.deleteFrom('user').where('id', '=', scammer.user.id).execute();
    expect((await report(maria, id)).status).toBe(202);
    const saved = (await reports()).find((r) => r.conversation_id === id);
    expect(saved).toMatchObject({ reported_id: null });
    expect(saved.evidence.messages[0].text).toContain('placement fee');
  });

  it("keeps a deleted member's flagged messages, however much came after", async () => {
    const { maria, scammer, id } = await scam();
    for (let i = 0; i < 60; i += 1) {
      await database.app.insertInto('message').values({ conversation_id: id, sender_id: scammer.user.id, client_id: randomUUID(), body: `ok ${i}` }).execute();
    }
    await database.app.deleteFrom('user').where('id', '=', scammer.user.id).execute();
    await report(maria, id);
    const saved = (await reports()).find((r) => r.conversation_id === id);
    expect(saved.evidence.messages[0]).toMatchObject({ from: 'reported', risks: ['money'] });
    expect(saved.evidence.messages[0].text).toContain('placement fee');
  });

  it('stores nothing for a conversation the reported member never wrote in', async () => {
    const troll = await member(app);
    const family = await publishedMember(app, 'family');
    const { id } = (await start(troll, family)).body;
    const before = await snapshot(database);
    expect((await report(troll, id, { reason: 'fake' })).status).toBe(202);
    expect(await snapshot(database)).toBe(before);
  });

  it('limits reports to 30 a day from one address, across accounts', async () => {
    const ip = '198.51.100.77';
    const statuses = [];
    for (let r = 0; r < 4; r += 1) {
      const reporter = await publishedMember(app, 'aupair');
      const browser = app.browser({ ip });
      browser.jar.clear();
      for (const [name, value] of reporter.browser.jar) browser.jar.set(name, value);
      for (let i = 0; i < 8; i += 1) {
        const family = await publishedMember(app, 'family');
        const { id } = (await start(family, reporter)).body;
        await send(family, id, 'Hi');
        statuses.push((await browser.post(`/me/conversations/${id}/report`, { reason: 'other' }, as(reporter))).status);
      }
    }
    expect(statuses.filter((s) => s === 202)).toHaveLength(30);
    expect(statuses.slice(30)).toEqual([429, 429]);
  }, 120000);

  it("doesn't block: the reporter chooses that separately", async () => {
    const { maria, scammer, id } = await scam();
    await report(maria, id);
    expect((await send(scammer, id, 'Hello?')).status).toBe(200);
  });

  it('limits reports to 10 a day', async () => {
    const maria = await publishedMember(app, 'aupair');
    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const family = await publishedMember(app, 'family');
      const { id } = (await start(family, maria)).body;
      await send(family, id, 'Hi');
      statuses.push((await report(maria, id, { reason: 'other' })).status);
    }
    expect(statuses).toEqual([...Array(10).fill(202), 429]);
  }, 60000);
});

describe('suspension', () => {
  const suspend = (who) => database.app.transaction().execute(async (trx) => {
    await trx.updateTable('user').set({ suspendedAt: new Date() }).where('id', '=', who.user.id).execute();
    await trx.deleteFrom('session').where('userId', '=', who.user.id).execute();
  });
  const sessionsOf = (who) => database.app.selectFrom('session').select('id').where('userId', '=', who.user.id).execute();

  it('signs the member out everywhere, even with a session that somehow survived', async () => {
    const maria = await publishedMember(app);
    await database.app.updateTable('user').set({ suspendedAt: new Date() }).where('id', '=', maria.user.id).execute();
    expect((await maria.browser.get('/auth/me')).body).toBeNull();
    expect((await maria.browser.get('/me/profile')).status).toBe(401);
    expect((await maria.browser.get('/me/conversations')).status).toBe(401);
    expect((await maria.browser.get('/me/blocks')).status).toBe(401);
    expect((await maria.browser.patch('/me', { firstName: 'X' }, as(maria))).status).toBe(401);
  });

  it('answers sign-in exactly as for a wrong password', async () => {
    const maria = await member(app);
    await suspend(maria);
    const suspended = await app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    const wrong = await app.browser().post('/auth/login', { email: maria.email, password: 'wrong-password' });
    expect(suspended.status).toBe(401);
    expect(suspended.body).toEqual(wrong.body);
    expect(await sessionsOf(maria)).toEqual([]);
  });

  it('leaves no session when it happens during sign-in', async () => {
    const maria = await member(app);
    await maria.browser.post('/auth/logout');
    const held = await database.owner.startTransaction().execute();
    await sql`update "user" set "suspendedAt" = now() where id = ${maria.user.id}`.execute(held);
    const signingIn = app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    await sql`delete from session where "userId" = ${maria.user.id}`.execute(held);
    await held.commit().execute();
    expect((await signingIn).status).toBe(401);
    expect(await sessionsOf(maria)).toEqual([]);
  });

  it('sends no reset email, answering the same', async () => {
    const maria = await member(app);
    await suspend(maria);
    const before = (await app.emailsTo(maria.email)).length;
    expect((await app.browser().post('/auth/forgot-password', { email: maria.email })).status).toBe(202);
    expect(await app.emailsTo(maria.email)).toHaveLength(before);
  });

  it('changes nothing when someone signs up with the email', async () => {
    const maria = await member(app);
    await suspend(maria);
    const response = await app.browser().post('/auth/register', person({ email: maria.email, password: 'a-new-password' }));
    expect(response.status).toBe(202);
    const row = await database.app.selectFrom('user').select(['suspendedAt', 'emailVerified']).where('id', '=', maria.user.id).executeTakeFirst();
    expect(row.suspendedAt).toBeInstanceOf(Date);
    expect((await app.browser().post('/auth/login', { email: maria.email, password: 'a-new-password' })).status).toBe(401);
  });

  it("can't be set at sign-up", async () => {
    const details = person();
    expect((await app.browser().post('/auth/register', { ...details, suspendedAt: null })).status).toBe(400);
    await app.auth.api.signUpEmail({ body: { ...details, name: 'Maria Santos', accountType: 'aupair', suspendedAt: new Date('2020-01-01') } }).catch(() => {});
    const row = await database.app.selectFrom('user').select('suspendedAt').where('email', '=', details.email).executeTakeFirst();
    expect(row?.suspendedAt ?? null).toBeNull();
  });

  it("removes the member's profile from lists, details, lookup and suggestions", async () => {
    const family = await publishedMember(app, 'family');
    const viewer = await member(app);
    await viewer.browser.put('/me/profile/draft', { draft: { preferredCountries: ['denmark'] }, editor: { id: randomUUID(), seq: 1 } }, as(viewer));
    const seen = async () => [
      (await viewer.browser.get('/families?pageSize=48')).body.items.some((f) => f.id === family.profileId),
      (await viewer.browser.get(`/families/${family.profileId}`)).status === 200,
      (await viewer.browser.post('/profiles/lookup', { families: [family.profileId] })).body.families.length === 1,
      (await viewer.browser.get('/me/suggestions')).body.some((f) => f.id === family.profileId),
    ];
    expect(await seen()).toEqual([true, true, true, true]);
    await suspend(family);
    expect(await seen()).toEqual([false, false, false, false]);
    expect((await start(viewer, family)).status).toBe(404);
  });
});
