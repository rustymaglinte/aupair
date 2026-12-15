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

describe('changing the email', () => {
  let count = 0;
  const fresh = () => { count += 1; return `new${count}.${Date.now()}@example.com`; };
  const request = (who, password, headers = as(who), newEmail = fresh()) =>
    who.browser.post('/me/email', { password, newEmail }, headers);
  const confirm = (token, password) => app.browser().post('/auth/confirm-email-change', { token, password });
  const emailOf = async (who) => (await database.app.selectFrom('user').select('email').where('id', '=', who.user.id).executeTakeFirst()).email;
  const pending = (who) => database.app.selectFrom('email_change').select(['new_email']).where('user_id', '=', who.user.id).execute();
  const state = async (who) => ({ email: await emailOf(who), pending: await pending(who) });

  asksForThePassword(request, state);

  it('sends a link to the new address and tells the old one, without naming the new one', async () => {
    const maria = await member(app);
    const newEmail = fresh();
    const response = await request(maria, maria.password, as(maria), newEmail);
    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: 'check_email' });
    expect((await app.emailsTo(newEmail)).at(-1).text).toMatch(/confirm-email-change#token=/);
    const told = (await app.emailsTo(maria.email)).at(-1);
    expect(told.subject).toMatch(/change of email was requested/);
    expect(told.text).not.toContain(newEmail);
    // Nothing changes until the link is used.
    expect(await emailOf(maria)).toBe(maria.email);
  });

  it('changes it with the link and the password, ending every session and old reset link', async () => {
    const maria = await member(app);
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const resetToken = await app.tokenFor(maria.email);
    const newEmail = fresh();
    await request(maria, maria.password, as(maria), newEmail);

    expect((await confirm(await app.tokenFor(newEmail), maria.password)).status).toBe(204);
    expect(await emailOf(maria)).toBe(newEmail);
    expect(await sessionsOf(maria)).toEqual([]);
    expect((await maria.browser.get('/auth/me')).body).toBeNull();
    expect((await signIn(maria.email, maria.password)).status).toBe(401);
    expect((await signIn(newEmail, maria.password)).status).toBe(200);
    expect((await app.browser().post('/auth/reset-password', { token: resetToken, password: 'newpassword1' })).status).toBe(400);
    expect((await app.emailsTo(maria.email)).at(-1).subject).toMatch(/email was changed/);
    expect((await app.emailsTo(newEmail)).at(-1).subject).toMatch(/email was changed/);
    // The old address is free for someone new.
    expect((await app.browser().post('/auth/register', { role: 'aupair', firstName: 'A', lastName: 'B', email: maria.email, password: 'kalamansi8', isAdult: true })).status).toBe(202);
  });

  it('answers the same, in the same time, when the address is taken, and stores nothing', async () => {
    const timed = await startAuthApp(database, { minResponseMs: 300 });
    try {
      const [maria, ana] = [await member(timed), await member(timed)];
      const ask = async (newEmail) => {
        const started = performance.now();
        const response = await maria.browser.postOnly('/me/email', { password: maria.password, newEmail }, as(maria));
        return { response, ms: performance.now() - started };
      };
      const taken = await ask(ana.email);
      await database.app.deleteFrom('rate_limit').execute();
      const free = await ask(fresh());
      expect(taken.response.status).toBe(202);
      expect(taken.response.body).toEqual(free.response.body);
      expect(taken.ms).toBeGreaterThanOrEqual(300);
      expect(Math.abs(taken.ms - free.ms)).toBeLessThan(150);
      await timed.close();
      expect((await timed.emailsTo(ana.email)).at(-1).subject).toMatch(/already have an Au Pair Central account/);
      expect(await pending(maria)).toEqual([{ new_email: expect.not.stringContaining(ana.email) }]);
    } finally {
      await timed.close();
    }
  });

  it('is useless without the right password, and works once', async () => {
    const maria = await member(app);
    const newEmail = fresh();
    await request(maria, maria.password, as(maria), newEmail);
    const token = await app.tokenFor(newEmail);
    expect((await confirm(token, 'wrong-password')).status).toBe(401);
    expect(await emailOf(maria)).toBe(maria.email);
    expect((await confirm(token, maria.password)).status).toBe(204);
    expect((await confirm(token, maria.password)).status).toBe(400);
  });

  it('refuses an expired link, a replaced one, and one cancelled by a new password', async () => {
    const maria = await member(app);
    const first = fresh();
    await request(maria, maria.password, as(maria), first);
    const firstToken = await app.tokenFor(first);
    await database.owner.updateTable('email_change').set({ expires_at: new Date(Date.now() - 1000) }).where('user_id', '=', maria.user.id).execute();
    expect((await confirm(firstToken, maria.password)).status).toBe(400);

    const second = fresh();
    await request(maria, maria.password, as(maria), second);
    const secondToken = await app.tokenFor(second);
    const third = fresh();
    await request(maria, maria.password, as(maria), third);
    expect((await confirm(secondToken, maria.password)).status).toBe(400);

    await maria.browser.post('/me/password', { password: maria.password, newPassword: 'tamarind77' }, as(maria));
    expect((await confirm(await app.tokenFor(third), 'tamarind77')).status).toBe(400);
    expect(await emailOf(maria)).toBe(maria.email);
  });

  it('gives an address to the first of two members who confirm it', async () => {
    const [maria, ana] = [await member(app), await member(app)];
    const wanted = fresh();
    await request(maria, maria.password, as(maria), wanted);
    const mariaToken = await app.tokenFor(wanted);
    await request(ana, ana.password, as(ana), wanted);
    const anaToken = await app.tokenFor(wanted);
    const results = await Promise.all([confirm(mariaToken, maria.password), confirm(anaToken, ana.password)]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
    const owners = await database.app.selectFrom('user').select('id').where('email', '=', wanted).execute();
    expect(owners).toHaveLength(1);
  });

  it('takes an address from an unconfirmed sign-up', async () => {
    const maria = await member(app);
    const wanted = fresh();
    await app.browser().post('/auth/register', { role: 'family', firstName: 'Squat', lastName: 'Ter', email: wanted, password: 'squatter99', isAdult: true });
    await request(maria, maria.password, as(maria), wanted);
    expect((await confirm(await app.tokenFor(wanted), maria.password)).status).toBe(204);
    expect(await emailOf(maria)).toBe(wanted);
  });

  it('refuses the current address, and a suspended member\'s link', async () => {
    const maria = await member(app);
    expect((await request(maria, maria.password, as(maria), maria.email)).status).toBe(400);
    const newEmail = fresh();
    await request(maria, maria.password, as(maria), newEmail);
    await database.owner.updateTable('user').set({ suspendedAt: new Date() }).where('id', '=', maria.user.id).execute();
    expect((await confirm(await app.tokenFor(newEmail), maria.password)).status).toBe(400);
    expect(await emailOf(maria)).toBe(maria.email);
  });

  it('logs neither address', async () => {
    const maria = await member(app);
    const newEmail = fresh();
    await request(maria, maria.password, as(maria), newEmail);
    await confirm(await app.tokenFor(newEmail), maria.password);
    expect(app.allLogs()).not.toContain(newEmail);
    expect(app.allLogs()).not.toContain(maria.email);
  });
});
