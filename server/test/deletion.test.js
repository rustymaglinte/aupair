import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { deleteExpired } from '../src/db/cleanup.js';
import { publishSchema } from '../src/modules/profiles/schemas.js';
import { createProfilesService, LISTS } from '../src/modules/profiles/service.js';
import { member, startAuthApp } from './authHarness.js';
import { as, publishedMember, start } from './messagesHarness.js';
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

const remove = (who, password = who.password, headers = as(who)) => who.browser.delete('/me', { password }, headers);
const send = (who, id, text) => who.browser.post(`/me/conversations/${id}/messages`, { text, clientId: randomUUID() }, as(who));
const exists = async (who) => Boolean(await database.app.selectFrom('user').select('id').where('id', '=', who.user.id).executeTakeFirst());

describe('deleting the account', () => {
  it('refuses without a session, the account named, or the right password', async () => {
    const [maria, ana] = [await member(app), await member(app, { password: 'malunggay9' })];
    expect((await remove({ ...maria, browser: app.browser() })).status).toBe(401);
    expect((await remove(maria, maria.password, {})).status).toBe(400);
    expect((await remove(maria, maria.password, { 'x-apc-user': ana.user.id })).status).toBe(409);
    expect((await maria.browser.delete('/me', {}, as(maria))).status).toBe(400);
    expect((await remove(maria, 'wrong-password')).status).toBe(403);
    expect((await remove(maria, ana.password)).status).toBe(403);
    expect(await exists(maria)).toBe(true);
    for (let i = 0; i < 4; i += 1) await remove(maria, `wrong-${i}`);
    expect((await remove(maria)).status).toBe(429);
    expect(await exists(maria)).toBe(true);
  });

  it('signs the browser out, emails a confirmation, and lets the other person keep the thread', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello Maria');
    await send(maria, id, 'Hello, nice to meet you');

    const response = await remove(maria);
    expect(response.status).toBe(204);
    expect(response.cookies.some((cookie) => /^__Secure-apc\.session_token=;/.test(cookie))).toBe(true);
    expect((await maria.browser.get('/auth/me')).body).toBeNull();
    expect((await app.emailsTo(maria.email)).at(-1).subject).toMatch(/account was deleted/);

    const thread = await family.browser.get(`/me/conversations/${id}`);
    expect(thread.status).toBe(200);
    expect(thread.body).toMatchObject({ with: { id: null, name: null }, canSend: false });
    expect(thread.body.messages).toEqual([
      expect.objectContaining({ from: 'me', text: 'Hello Maria' }),
      expect.objectContaining({ from: 'them', text: null, erased: true, risks: [] }),
    ]);
    const log = await database.app.selectFrom('audit_log').select(['actor', 'event', 'subject_id']).where('subject_id', '=', maria.user.id).execute();
    expect(log).toEqual([{ actor: 'member', event: 'account.deleted', subject_id: maria.user.id }]);
  });

  it('lets the same email sign up again, to an account with nothing old', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello Maria');
    await remove(maria);

    const again = await member(app, { email: maria.email });
    expect(again.user.id).not.toBe(maria.user.id);
    expect((await again.browser.get('/me/conversations')).body.total).toBe(0);
    expect((await again.browser.get('/me/profile')).body).toEqual({ draft: null, published: null });
  });

  it('rolls everything back when it fails halfway', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello');
    expect((await send(maria, id, 'Still here')).status).toBe(200);
    await sql.raw(`
      create function fail_delete() returns trigger language plpgsql as $$
      begin raise exception 'forced failure'; end $$;
      create trigger fail_delete before delete on "user" for each row
        when (old.id = '${maria.user.id}') execute function fail_delete();
    `).execute(database.owner);
    try {
      expect((await remove(maria)).status).toBe(500);
    } finally {
      await sql.raw('drop trigger fail_delete on "user"; drop function fail_delete();').execute(database.owner);
    }
    expect(await exists(maria)).toBe(true);
    expect((await maria.browser.get('/auth/me')).body).toMatchObject({ id: maria.user.id });
    const message = await database.app.selectFrom('message').select(['body', 'erased_at']).where('sender_id', '=', maria.user.id).executeTakeFirst();
    expect(message).toEqual({ body: 'Still here', erased_at: null });
    expect(app.allLogs()).not.toContain('Still here');
  });

  it('answers 401, never 500, to a send, start, block or report made while the account is being deleted', async () => {
    const maria = await publishedMember(app, 'aupair');
    const [family, other] = [await publishedMember(app, 'family'), await publishedMember(app, 'family')];
    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello Maria');
    const held = await database.owner.startTransaction().execute();
    await sql`delete from "user" where id = ${maria.user.id}`.execute(held);
    const racing = Promise.all([
      send(maria, id, 'Racing the deletion'),
      maria.browser.post(`/me/conversations/${id}/report`, { reason: 'other' }, as(maria)),
      start(maria, other),
      maria.browser.put(`/me/conversations/${id}/block`, {}, as(maria)),
    ]);
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    await held.commit().execute();
    expect((await racing).map((response) => response.status)).toEqual([401, 401, 401, 401]);
  });

  it('answers without a 500 when the other member is deleted mid-request', async () => {
    const maria = await publishedMember(app, 'aupair');
    const [family, other] = [await publishedMember(app, 'family'), await publishedMember(app, 'family')];
    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello Maria');
    const held = await database.owner.startTransaction().execute();
    await sql`delete from "user" where id = ${maria.user.id}`.execute(held);
    const racing = Promise.all([
      family.browser.put(`/me/conversations/${id}/block`, {}, as(family)),
      start(other, maria),
    ]);
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    await held.commit().execute();
    expect((await racing).map((response) => response.status)).toEqual([204, 403]);
  });

  it('answers 401 to a profile save, publish or password change made while the account is being deleted', async () => {
    const maria = await publishedMember(app, 'aupair');
    const held = await database.owner.startTransaction().execute();
    await sql`delete from "user" where id = ${maria.user.id}`.execute(held);
    const racing = Promise.all([
      maria.browser.put('/me/profile/draft', { draft: { bio: 'Racing' }, editor: { id: randomUUID(), seq: 1 } }, as(maria)),
      maria.browser.post('/me/profile/publish', (await maria.browser.get('/me/profile')).body.published, as(maria)),
      maria.browser.post('/me/password', { password: maria.password, newPassword: 'tamarind77' }, as(maria)),
    ]);
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    await held.commit().execute();
    expect((await racing).map((response) => response.status)).toEqual([401, 401, 401]);
  });

  it('lets both members of a conversation delete their accounts at the same time', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    await start(family, maria);
    // Maria's deletion, held open: her row locked, and then her side of the conversation cleared.
    const held = await database.app.startTransaction().execute();
    await sql`select id from "user" where id = ${maria.user.id} for update`.execute(held);
    const deleting = remove(family);
    await new Promise((resolve) => { setTimeout(resolve, 400); });
    await sql`
      update conversation set member_low = nullif(member_low, ${maria.user.id}), member_high = nullif(member_high, ${maria.user.id})
      where ${maria.user.id} in (member_low, member_high)
    `.execute(held);
    await held.commit().execute();
    expect((await deleting).status).toBe(204);
  });

  it('answers without a 500 when a password reset runs at the same time', async () => {
    const maria = await member(app);
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const resetToken = await app.tokenFor(maria.email);
    const held = await database.owner.startTransaction().execute();
    await sql`select 1 from session where "userId" = ${maria.user.id} for update`.execute(held);
    const resetting = app.browser().post('/auth/reset-password', { token: resetToken, password: 'newpassword1' });
    await new Promise((resolve) => { setTimeout(resolve, 500); });
    const deleting = remove(maria);
    await new Promise((resolve) => { setTimeout(resolve, 800); });
    await held.commit().execute();
    expect((await resetting).status).toBe(204);
    expect([204, 401, 403]).toContain((await deleting).status);
  });

  it('lets two members who blocked each other delete at the same time, after their conversation is gone', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    const { id } = (await start(family, maria)).body;
    await database.app.insertInto('block').values([
      { blocker_id: maria.user.id, blocked_id: family.user.id },
      { blocker_id: family.user.id, blocked_id: maria.user.id },
    ]).execute();
    await database.app.deleteFrom('conversation').where('id', '=', id).execute();
    const held = await database.owner.startTransaction().execute();
    await sql`select 1 from block where blocker_id in (${maria.user.id}, ${family.user.id}) for update`.execute(held);
    const deleting = Promise.all([remove(maria), remove(family)]);
    await new Promise((resolve) => { setTimeout(resolve, 800); });
    await held.commit().execute();
    expect((await deleting).map((response) => response.status)).toEqual([204, 204]);
  });

  it('publishes as saved when the profile is unpublished from another tab right after', async () => {
    const maria = await publishedMember(app, 'aupair');
    const user = await database.app.selectFrom('user').selectAll().where('id', '=', maria.user.id).executeTakeFirst();
    const input = publishSchema('aupair', LISTS).parse((await maria.browser.get('/me/profile')).body.published);
    const db = new Proxy(database.app, {
      get(target, key) {
        if (key === 'transaction') {
          return () => ({
            execute: async (work) => {
              const result = await target.transaction().execute(work);
              await database.owner.deleteFrom('au_pair_profile').where('user_id', '=', maria.user.id).execute();
              return result;
            },
          });
        }
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    expect(await createProfilesService({ db }).publish(user, input)).toMatchObject({ bio: input.bio });
  });

  it('publishes as saved when the account is deleted right after', async () => {
    const maria = await publishedMember(app, 'aupair');
    const user = await database.app.selectFrom('user').selectAll().where('id', '=', maria.user.id).executeTakeFirst();
    const input = publishSchema('aupair', LISTS).parse((await maria.browser.get('/me/profile')).body.published);
    // The publish's transaction commits, then the account goes before the profile is read back.
    const db = new Proxy(database.app, {
      get(target, key) {
        if (key === 'transaction') {
          return () => ({
            execute: async (work) => {
              const result = await target.transaction().execute(work);
              await database.owner.deleteFrom('user').where('id', '=', maria.user.id).execute();
              return result;
            },
          });
        }
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    expect(await createProfilesService({ db }).publish(user, input)).toMatchObject({ bio: input.bio });
  });

  it('leaves nothing of a member who used every feature, outside report evidence and the audit log', async () => {
    const mark = randomUUID().slice(0, 8);
    const maria = await publishedMember(app, 'aupair', { firstName: 'Maria', lastName: `Dalisay${mark}` });
    const family = await publishedMember(app, 'family');
    const ana = await publishedMember(app, 'aupair');
    await database.owner.updateTable('au_pair_profile').set({ bio: `I have looked after my cousins for years. Bio words ${mark}` }).where('user_id', '=', maria.user.id).execute();
    await maria.browser.put('/me/profile/draft', { draft: { bio: `Draft ${mark}` }, editor: { id: randomUUID(), seq: 1 } }, as(maria));

    const { id } = (await start(family, maria)).body;
    await send(family, id, 'Hello from the family');
    await send(maria, id, `Message text ${mark}`);
    await maria.browser.post(`/me/conversations/${id}/report`, { reason: 'other', details: `Details ${mark}` }, as(maria));
    await family.browser.post(`/me/conversations/${id}/report`, { reason: 'fake', details: 'They seem fake' }, as(family));
    const { id: withAna } = (await start(maria, ana)).body;
    await send(maria, withAna, `Second ${mark}`);
    await maria.browser.put(`/me/conversations/${withAna}/block`, {}, as(maria));
    await ana.browser.put(`/me/conversations/${withAna}/block`, {}, as(ana));
    await start(maria, await publishedMember(app, 'family'));
    await maria.browser.post('/me/email', { password: maria.password, newEmail: `pending${mark}@example.com` }, as(maria));
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    await app.browser().post('/auth/login', { email: maria.email, password: 'wrong-password' });
    await maria.browser.post('/me/export', { password: maria.password }, as(maria));

    expect((await remove(maria)).status).toBe(204);

    const needles = [maria.user.id, maria.email, `Dalisay${mark}`, `pending${mark}`, mark];
    const { rows: tables } = await sql`
      select distinct table_name from information_schema.columns where table_schema = 'public' order by 1
    `.execute(database.owner);
    // Kept on purpose until retention ends (D10): a report's evidence, and the details a member
    // wrote in a report they made (a victim's account of a scam); the audit log's subject.
    const allowed = { report: ['evidence', 'details'], audit_log: ['subject_id'] };
    const found = [];
    for (const { table_name: table } of tables) {
      const without = allowed[table] ? sql`(to_jsonb(t) - ${allowed[table]}::text[])::text` : sql`to_jsonb(t)::text`;
      const { rows } = await sql`select ${without} as row from ${sql.table(table)} t`.execute(database.owner);
      for (const { row } of rows) for (const needle of needles) if (row.includes(needle)) found.push(`${table}: ${needle}`);
    }
    expect(found).toEqual([]);
    expect(tables.length).toBeGreaterThan(10);

    const evidence = await database.app.selectFrom('report').select('evidence').where('conversation_id', '=', id).execute();
    expect(JSON.stringify(evidence)).toContain(`Message text ${mark}`);
    const message = await database.app.selectFrom('message').select(['conversation_id', 'body']).where('conversation_id', '=', id).orderBy('id').execute();
    expect(message.map((m) => m.body)).toEqual(['Hello from the family', null]);
  });
});

describe('unpublishing the profile', () => {
  it('takes it out of every list, keeps the draft, and can be done twice', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    await maria.browser.put('/me/profile/draft', { draft: { bio: 'Keep me' }, editor: { id: randomUUID(), seq: 1 } }, as(maria));
    expect((await maria.browser.delete('/me/profile', {}, {})).status).toBe(400);

    expect((await maria.browser.delete('/me/profile', {}, as(maria))).status).toBe(204);
    expect((await maria.browser.delete('/me/profile', {}, as(maria))).status).toBe(204);
    const mine = (await maria.browser.get('/me/profile')).body;
    expect(mine.published).toBeNull();
    expect(mine.draft).toMatchObject({ bio: 'Keep me' });
    expect((await family.browser.get(`/aupairs/${maria.profileId}`)).status).toBe(404);
    expect((await start(family, maria)).status).toBe(404);
    expect(await exists(maria)).toBe(true);
  });

  it('needs a session', async () => {
    expect((await app.browser().delete('/me/profile', {}, { 'x-apc-user': 'x' })).status).toBe(401);
  });
});

describe('retention', () => {
  const months = (n) => new Date(Date.now() - n * 31 * 24 * 3600000);
  const days = (n) => new Date(Date.now() - n * 24 * 3600000);

  it('deletes closed reports 12 months after closing, never open ones', async () => {
    const evidence = JSON.stringify({ messages: [] });
    const rows = await database.owner.insertInto('report').values([
      { reason: 'money', evidence, status: 'dismissed', resolved_at: months(13), created_at: months(14) },
      { reason: 'money', evidence, status: 'actioned', resolved_at: months(11), created_at: months(14) },
      { reason: 'money', evidence, status: 'open', created_at: months(30) },
    ]).returning(['id', 'status', 'resolved_at']).execute();
    await deleteExpired(database.app);
    const left = await database.app.selectFrom('report').select('id').where('id', 'in', rows.map((row) => row.id)).execute();
    expect(left.map((row) => row.id).sort()).toEqual([rows[1].id, rows[2].id].sort());
  });

  it('purges the audit log after 12 months', async () => {
    await database.owner.insertInto('audit_log').values([
      { actor: 'test', event: 'retention.old', at: months(13) },
      { actor: 'test', event: 'retention.recent', at: months(11) },
    ]).execute();
    await deleteExpired(database.app);
    const events = (await database.app.selectFrom('audit_log').select('event').where('event', 'like', 'retention.%').execute()).map((row) => row.event);
    expect(events).toEqual(['retention.recent']);
  });

  it('deletes expired email changes and conversations nobody wrote in for 30 days', async () => {
    const maria = await publishedMember(app, 'aupair');
    const [family, other] = [await publishedMember(app, 'family'), await publishedMember(app, 'family')];
    const { id: empty } = (await start(family, maria)).body;
    const { id: written } = (await start(other, maria)).body;
    await send(other, written, 'Hello');
    await database.owner.updateTable('conversation').set({ created_at: days(31) }).where('id', 'in', [empty, written]).execute();
    await maria.browser.post('/me/email', { password: maria.password, newEmail: `later${Date.now()}@example.com` }, as(maria));
    await database.owner.updateTable('email_change').set({ expires_at: days(1) }).where('user_id', '=', maria.user.id).execute();

    await deleteExpired(database.app);
    const conversations = (await database.app.selectFrom('conversation').select('id').where('id', 'in', [empty, written]).execute()).map((row) => row.id);
    expect(conversations).toEqual([written]);
    expect(await database.app.selectFrom('email_change').select('user_id').where('user_id', '=', maria.user.id).execute()).toEqual([]);
  });
});
