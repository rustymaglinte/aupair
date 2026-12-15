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
