import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestDatabase } from './testDatabase.js';

let database;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
});
afterAll(() => database?.drop());

async function addUser() {
  const id = randomUUID();
  await database.app.insertInto('user').values({
    id, name: 'Ana Reyes', email: `${id}@example.com`, emailVerified: true, accountType: 'aupair',
    firstName: 'Ana', lastName: 'Reyes', language: 'en', adultConfirmedAt: new Date(),
  }).execute();
  return id;
}
const run = (query) => query.execute(database.app);

describe('the messages tables', () => {
  it('hold one conversation per pair, never with oneself', async () => {
    const [a, b] = [await addUser(), await addUser()];
    const pair = sql`insert into conversation (member_low, member_high) values (least(${a}, ${b}), greatest(${a}, ${b}))`;
    await run(pair);
    await expect(run(pair)).rejects.toThrow(/duplicate key/);
    await expect(run(sql`insert into conversation (member_low, member_high) values (${a}, ${a})`)).rejects.toThrow(/check/);
  });

  it('keep a message once per client id, with a body or erased, and only known flags', async () => {
    const [a, b] = [await addUser(), await addUser()];
    const { rows: [{ id }] } = await run(sql`insert into conversation (member_low, member_high) values (least(${a}, ${b}), greatest(${a}, ${b})) returning id`);
    const clientId = randomUUID();
    const insert = (change = {}) => database.app.insertInto('message')
      .values({ conversation_id: id, sender_id: a, client_id: clientId, body: 'Hello', ...change }).execute();
    await insert();
    await expect(insert()).rejects.toThrow(/duplicate key/);
    await expect(insert({ client_id: randomUUID(), body: null })).rejects.toThrow(/check/);
    await expect(insert({ client_id: randomUUID(), body: 'x'.repeat(2001) })).rejects.toThrow(/check/);
    await expect(insert({ client_id: randomUUID(), risks: ['admin'] })).rejects.toThrow(/check/);
    await insert({ client_id: randomUUID(), body: null, erased_at: new Date() });
  });

  it('refuse to block oneself, and a report with an unknown reason', async () => {
    const a = await addUser();
    await expect(database.app.insertInto('block').values({ blocker_id: a, blocked_id: a }).execute()).rejects.toThrow(/check/);
    await expect(database.app.insertInto('report').values({ reporter_id: a, reason: 'spam', evidence: '{}' }).execute()).rejects.toThrow(/check/);
  });

  it('keep a report and its evidence when both members go', async () => {
    const [a, b] = [await addUser(), await addUser()];
    const [{ id }] = await database.app.insertInto('report')
      .values({ reporter_id: a, reported_id: b, reason: 'money', evidence: JSON.stringify({ messages: [{ text: 'pay me' }] }) })
      .returning('id').execute();
    await database.app.deleteFrom('user').where('id', 'in', [a, b]).execute();
    const report = await database.app.selectFrom('report').selectAll().where('id', '=', id).executeTakeFirst();
    expect(report).toMatchObject({ reporter_id: null, reported_id: null, evidence: { messages: [{ text: 'pay me' }] } });
  });

  it('let the app add to the audit log, never change or remove it', async () => {
    await database.app.insertInto('audit_log').values({ actor: 'test', event: 'probe' }).execute();
    await expect(run(sql`update audit_log set event = 'forged'`)).rejects.toThrow(/permission denied/);
    await expect(run(sql`delete from audit_log`)).rejects.toThrow(/permission denied/);
    await expect(run(sql`truncate audit_log`)).rejects.toThrow(/permission denied|must be owner/);
  });
});
