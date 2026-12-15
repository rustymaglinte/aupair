import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestDatabase } from './testDatabase.js';

let database;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
});
afterAll(() => database?.drop());

const run = (query) => query.execute(database.app);

/** A member with a password, a session, a reset link and a pending email change. */
async function addMember() {
  const id = randomUUID();
  const db = database.app;
  await db.insertInto('user').values({
    id, name: 'Ana Reyes', email: `${id}@example.com`, emailVerified: true, accountType: 'aupair',
    firstName: 'Ana', lastName: 'Reyes', language: 'en', adultConfirmedAt: new Date(),
  }).execute();
  await db.insertInto('account').values({ id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password: 'old-hash', updatedAt: new Date() }).execute();
  await db.insertInto('session').values({ id: randomUUID(), token: randomUUID(), userId: id, expiresAt: new Date(Date.now() + 3600000), updatedAt: new Date() }).execute();
  await db.insertInto('verification').values({ id: randomUUID(), identifier: `reset-password:${randomUUID()}`, value: id, expiresAt: new Date(Date.now() + 3600000) }).execute();
  await db.insertInto('email_change').values({ user_id: id, new_email: `new-${id}@example.com`, token_hash: randomUUID(), expires_at: new Date(Date.now() + 3600000) }).execute();
  return id;
}

async function left(id) {
  const count = (table, column) => database.app.selectFrom(table).select(sql`count(*)::int`.as('n')).where(column, '=', id).executeTakeFirst();
  const [sessions, links, changes] = await Promise.all([count('session', 'userId'), count('verification', 'value'), count('email_change', 'user_id')]);
  return { sessions: sessions.n, links: links.n, changes: changes.n };
}

describe('the account tables', () => {
  it('end sessions, links and a pending change when the email changes', async () => {
    const id = await addMember();
    await database.app.updateTable('user').set({ email: `other-${id}@example.com` }).where('id', '=', id).execute();
    expect(await left(id)).toEqual({ sessions: 0, links: 0, changes: 0 });
  });

  it('keep them when something else about the member changes', async () => {
    const id = await addMember();
    await database.app.updateTable('user').set({ firstName: 'Anna' }).where('id', '=', id).execute();
    expect(await left(id)).toEqual({ sessions: 1, links: 1, changes: 1 });
  });

  it('cancel a pending email change when the password changes', async () => {
    const id = await addMember();
    await database.app.updateTable('account').set({ password: 'new-hash' }).where('userId', '=', id).execute();
    expect((await left(id)).changes).toBe(0);
  });

  it('store a new email only in lower case', async () => {
    const id = await addMember();
    await expect(database.app.updateTable('email_change').set({ new_email: 'Ana@Example.com' }).where('user_id', '=', id).execute())
      .rejects.toThrow(/check/);
  });

  it('let the app purge audit entries older than 12 months, and nothing else', async () => {
    const old = new Date(Date.now() - 400 * 24 * 3600000);
    await database.app.insertInto('audit_log').values([
      { actor: 'test', event: 'old', at: old },
      { actor: 'test', event: 'recent', at: new Date(Date.now() - 300 * 24 * 3600000) },
    ]).execute();
    await run(sql`select purge_audit_log()`);
    const events = (await database.app.selectFrom('audit_log').select('event').execute()).map((row) => row.event);
    expect(events).toContain('recent');
    expect(events).not.toContain('old');
    await expect(run(sql`delete from audit_log`)).rejects.toThrow(/permission denied/);
    await expect(run(sql`create or replace function purge_audit_log() returns void language sql as $$ select 1 $$`))
      .rejects.toThrow(/must be owner|permission denied/);
  });
});
