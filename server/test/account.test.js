import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { member, startAuthApp } from './authHarness.js';
import { as } from './messagesHarness.js';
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

const hashOf = async (who) => (await database.app.selectFrom('account').select('password').where('userId', '=', who.user.id).executeTakeFirst()).password;
const sessionsOf = (who) => database.app.selectFrom('session').select('id').where('userId', '=', who.user.id).execute();
const signIn = (email, password) => app.browser().post('/auth/login', { email, password });
const later = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * The checks every endpoint that asks for the password again must pass. `call(who, password,
 * headers)` makes the request; `unchanged(who)` resolves to something that must not change.
 */
function asksForThePassword(call, unchanged) {
  it('refuses without a session, without the account named, or for another account', async () => {
    const maria = await member(app);
    const before = await unchanged(maria);
    expect((await call({ ...maria, browser: app.browser() }, maria.password)).status).toBe(401);
    expect((await call(maria, maria.password, {})).status).toBe(400);
    expect((await call(maria, maria.password, { 'x-apc-user': 'someone-else' })).status).toBe(409);
    expect(await unchanged(maria)).toEqual(before);
  });

  it('refuses no password, a wrong one, and another member\'s', async () => {
    const [maria, ana] = [await member(app), await member(app, { password: 'malunggay9' })];
    const before = await unchanged(maria);
    expect((await call(maria, undefined)).status).toBe(400);
    for (const password of ['wrong-password', ana.password]) {
      const response = await call(maria, password);
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('wrong_password');
    }
    expect(await unchanged(maria)).toEqual(before);
    // Still signed in: a wrong password isn't a lost session.
    expect((await maria.browser.get('/auth/me')).body).toMatchObject({ id: maria.user.id });
  });

  it('stops guessing after 5 wrong passwords in 10 minutes', async () => {
    const maria = await member(app);
    for (let i = 0; i < 5; i += 1) expect((await call(maria, `wrong-${i}`)).status).toBe(403);
    expect((await call(maria, maria.password)).status).toBe(429);
  });
}

describe('changing the password', () => {
  const change = (who, password, headers = as(who), newPassword = 'tamarind77') =>
    who.browser.post('/me/password', { password, newPassword }, headers);

  asksForThePassword(change, hashOf);

  it('signs out other browsers, keeps this one, and refuses the old password', async () => {
    const maria = await member(app);
    const phone = app.browser();
    await phone.post('/auth/login', { email: maria.email, password: maria.password });

    const response = await change(maria, maria.password);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: maria.user.id, email: maria.email });
    expect((await maria.browser.get('/auth/me')).body).toMatchObject({ id: maria.user.id });
    expect((await phone.get('/auth/me')).body).toBeNull();
    expect(await sessionsOf(maria)).toHaveLength(1);
    expect((await signIn(maria.email, maria.password)).status).toBe(401);
    expect((await signIn(maria.email, 'tamarind77')).status).toBe(200);
    expect((await app.emailsTo(maria.email)).at(-1).subject).toMatch(/password was changed/);
  });

  it('needs a new password that is long enough and different', async () => {
    const maria = await member(app);
    expect((await change(maria, maria.password, as(maria), 'short')).status).toBe(400);
    const same = await change(maria, maria.password, as(maria), maria.password);
    expect(same.status).toBe(400);
    expect(same.body.error.fields).toEqual(['newPassword']);
  });

  it('gives a right password back: changing it twice in a row is fine', async () => {
    const maria = await member(app);
    for (let i = 0; i < 6; i += 1) expect((await change(maria, i === 0 ? maria.password : `tamarind7${i - 1}`, as(maria), `tamarind7${i}`)).status).toBe(200);
  });

  it('loses to a password reset that commits while it runs', async () => {
    const maria = await member(app);
    const held = await database.owner.startTransaction().execute();
    await sql`update account set password = 'reset-hash' where "userId" = ${maria.user.id}`.execute(held);
    const changing = change(maria, maria.password);
    await later(400);
    await held.commit().execute();
    const response = await changing;
    expect(response.status).toBe(403);
    expect(await hashOf(maria)).toBe('reset-hash');
  });
});
