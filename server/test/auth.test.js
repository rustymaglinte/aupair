import { randomInt } from 'node:crypto';
import { signJWT } from 'better-auth/crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { deleteExpired } from '../src/db/cleanup.js';
import { member, person, SECRET, startAuthApp } from './authHarness.js';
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
const base64url = (text) => Buffer.from(text).toString('base64url');
beforeEach(() => database.app.deleteFrom('rate_limit').execute());

const row = (email) => database.app.selectFrom('user').selectAll().where('email', '=', email.toLowerCase()).executeTakeFirst();
const sessionsOf = (id) => database.app.selectFrom('session').selectAll().where('userId', '=', id).execute();

describe('sign-up and confirmation', () => {
  it('signs nobody in until confirmed, then signs in', async () => {
    const maria = person();
    const browser = app.browser();

    const registered = await browser.post('/auth/register', maria);
    expect(registered.status).toBe(202);
    expect(registered.body).toEqual({ status: 'check_email' });
    expect(registered.cookies).toEqual([]);
    expect((await row(maria.email)).emailVerified).toBe(false);

    const confirmed = await browser.post('/auth/verify-email', { token: await app.tokenFor(maria.email), password: maria.password });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toEqual({
      id: expect.any(String), role: 'aupair', firstName: 'Maria', lastName: 'Santos', email: maria.email, createdAt: expect.any(String),
    });
    expect((await browser.get('/auth/me')).body).toEqual(confirmed.body);
  });

  it('normalizes the email and the names', async () => {
    const details = person({ firstName: '  Niño ', email: ` MiXed.${Date.now()}@Example.COM ` });
    expect((await app.browser().post('/auth/register', details)).status).toBe(202);
    expect(await row(details.email.trim())).toMatchObject({ firstName: 'Niño', name: 'Niño Santos', email: details.email.trim().toLowerCase() });
  });

  it('records when the age was confirmed', async () => {
    const { email } = await member(app);
    expect((await row(email)).adultConfirmedAt).toBeInstanceOf(Date);
  });

  it('writes in the chosen language', async () => {
    const details = person({ language: 'fil' });
    await app.browser().post('/auth/register', details);
    expect((await app.emailsTo(details.email))[0].subject).toContain('Kumpirmahin');
  });

  it.each([
    ['an admin role', { role: 'admin' }, 'role'],
    ['accountType', { accountType: 'admin' }, 'accountType'],
    ['emailVerified', { emailVerified: true }, 'emailVerified'],
    ['a chosen confirmation time', { adultConfirmedAt: '2001-01-01' }, 'adultConfirmedAt'],
    ['an image', { image: 'https://evil.example/x.png' }, 'image'],
    ['a redirect', { callbackURL: 'https://evil.example' }, 'callbackURL'],
    ['no age confirmation', { isAdult: undefined }, 'isAdult'],
    ['a false age confirmation', { isAdult: false }, 'isAdult'],
    ['a truthy age confirmation', { isAdult: 'true' }, 'isAdult'],
    ['an enormous name', { lastName: 'x'.repeat(50000) }, 'lastName'],
    ['an 81-letter name', { lastName: 'x'.repeat(81) }, 'lastName'],
    ['a blank name', { firstName: '  ' }, 'firstName'],
    ['a newline in a name', { firstName: 'Maria\nSantos' }, 'firstName'],
    ['a NUL in a name', { firstName: 'Ma\u0000ria' }, 'firstName'],
    ['reversed text in a name', { firstName: 'Maria\u202Eevil' }, 'firstName'],
    ['an invisible name', { firstName: '\u200B\u200B' }, 'firstName'],
    ['a name of Hangul fillers', { firstName: '\u3164' }, 'firstName'],
    ['a name of a leading Hangul filler', { firstName: '\u115F' }, 'firstName'],
    ['a name of a vowel filler', { firstName: '\u1160' }, 'firstName'],
    ['a name of a halfwidth filler', { firstName: '\uFFA0' }, 'firstName'],
    ['a line separator in a name', { firstName: 'Ma\u2028ria' }, 'firstName'],
    ['a paragraph separator in a name', { firstName: 'Ma\u2029ria' }, 'firstName'],
    ['a letter padded with fillers', { firstName: 'A\u3164\u3164\u3164' }, 'firstName'],
    ['a soft hyphen in a name', { firstName: 'Ma\u00ADria' }, 'firstName'],
    ['a word joiner in a name', { firstName: 'Ma\u2060ria' }, 'firstName'],
    ['a name starting with a variation selector', { firstName: '\uFE0FMaria' }, 'firstName'],
    ['a variation selector after a space', { firstName: 'Ma \uFE0Fria' }, 'firstName'],
    ['stacked variation selectors', { firstName: 'Ma\uFE0F\uFE0Fria' }, 'firstName'],
    ['a password too long in UTF-16', { password: '😀'.repeat(65) }, 'password'],
    ['a short password', { password: 'short' }, 'password'],
    ['a 129-character password', { password: 'x'.repeat(129) }, 'password'],
    ['a look-alike email', { email: 'mariа@example.com' }, 'email'],
    ['an object as the email', { email: { $ne: null } }, 'email'],
    ['another language', { language: 'xx' }, 'language'],
  ])('refuses %s', async (_name, change, field) => {
    const response = await app.browser().post('/auth/register', person(change));
    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'invalid', fields: [field] });
  });

  it.each(['Niño', 'Ma. Cristina', "D'Souza", 'Nguyễn Thị', '김민준', 'محمد', 'Zoë-Anne', 'José María', '\u0645\u06CC\u200C\u062A\u0631\u0627', '\u0915\u094D\u200D\u0937', 'Ana \u2764\uFE0F', '\u8FBB\u{E0100}', '\u182E\u1823\u1829\u182D\u180B\u1823\u182F'])('accepts the name %s', async (firstName) => {
    expect((await app.browser().post('/auth/register', person({ firstName }))).status).toBe(202);
  });

  it('bad input leaves a waiting sign-up alone', async () => {
    const details = person();
    await app.browser().post('/auth/register', details);
    const { id } = await row(details.email);
    await app.browser().post('/auth/register', { ...details, password: '😀'.repeat(100) });
    expect((await row(details.email)).id).toBe(id);
  });

  it.each([
    ['/auth/login', { email: 'a@example.com', password: '😀'.repeat(100) }],
    ['/auth/reset-password', { token: 'abc\u0000def', password: 'a-new-password' }],
    ['/auth/reset-password', { token: 'abcdef', password: '😀'.repeat(100) }],
    ['/auth/verify-email', { token: 'abc\u0000def', password: 'a-password' }],
  ])('%s turns hostile input into a 400', async (path, body) => {
    expect((await app.browser().post(path, body)).status).toBe(400);
  });

  it('doesn\'t say "you already have an account" when the one found is unconfirmed', async () => {
    const details = person();
    await app.browser().post('/auth/register', details);
    // What a sign-up that lost the race sees: the winner's row, not yet confirmed.
    const { email, password, firstName, lastName, language, role } = details;
    await app.auth.api.signUpEmail({ body: { email, password, firstName, lastName, language, name: 'Maria Santos', accountType: role } });
    await app.browser().post('/auth/logout');
    expect((await app.emailsTo(details.email)).filter((mail) => mail.subject.includes('already have'))).toEqual([]);
  });

  it('survives two sign-ups at the same moment', async () => {
    const details = person();
    const results = await Promise.all([1, 2, 3].map(() => app.browser().post('/auth/register', details)));
    expect(results.map((result) => result.status)).toEqual([202, 202, 202]);
    const { rows } = await sql`
      select count(*)::int as n from "user" u join account a on a."userId" = u.id where u.email = ${details.email}
    `.execute(database.app);
    expect(rows[0].n).toBe(1);
  });
});

describe('account pre-hijacking', () => {
  it("the inbox's owner can't be made to activate an attacker's password", async () => {
    const attack = person({ password: 'attacker-password' });
    await app.browser().post('/auth/register', attack);
    const token = await app.tokenFor(attack.email);

    const victim = await app.browser().post('/auth/verify-email', { token, password: 'victims-own-password' });
    expect(victim.status).toBe(401);
    expect(victim.cookies).toEqual([]);
    expect((await row(attack.email)).emailVerified).toBe(false);
  });

  it('signing up again replaces what an attacker left', async () => {
    const attack = person({ role: 'family', firstName: 'Mallory', password: 'attacker-password' });
    await app.browser().post('/auth/register', attack);
    const oldToken = await app.tokenFor(attack.email);

    const mine = { ...attack, role: 'aupair', firstName: 'Maria', password: 'victims-own-password' };
    await app.browser().post('/auth/register', mine);

    expect((await app.browser().post('/auth/verify-email', { token: oldToken, password: attack.password })).status).toBe(400);
    const confirmed = await app.browser().post('/auth/verify-email', { token: await app.tokenFor(mine.email), password: mine.password });
    expect(confirmed.body).toMatchObject({ role: 'aupair', firstName: 'Maria' });
    expect((await app.browser().post('/auth/login', { email: mine.email, password: attack.password })).status).toBe(401);
  });

  it("a reset can't confirm a sign-up someone else made", async () => {
    const attack = person({ role: 'family' });
    await app.browser().post('/auth/register', attack);
    await app.browser().post('/auth/forgot-password', { email: attack.email });

    const latest = (await app.emailsTo(attack.email)).at(-1);
    expect(latest.subject).toContain('Finish signing up');
    expect(latest.text).not.toContain('#token=');
    expect((await row(attack.email)).emailVerified).toBe(false);
  });

  it('signing up again never touches a confirmed account', async () => {
    const maria = await member(app);
    const again = person({ email: maria.email, role: 'family', password: 'attacker-password' });
    expect((await app.browser().post('/auth/register', again)).status).toBe(202);
    expect(await row(maria.email)).toMatchObject({ id: maria.user.id, accountType: 'aupair', emailVerified: true });
    expect((await app.browser().post('/auth/login', { email: maria.email, password: again.password })).status).toBe(401);
    expect((await maria.browser.get('/auth/me')).body.id).toBe(maria.user.id);
  });
});

describe('confirmation links', () => {
  const claimsFor = async () => {
    const details = person();
    await app.browser().post('/auth/register', details);
    return { details, claims: { email: details.email, userId: (await row(details.email)).id } };
  };

  it.each([
    ['signed with another secret', (claims) => signJWT(claims, 'another-secret-another-secret-another-0001', 3600)],
    ['expired', (claims) => signJWT(claims, SECRET, -10)],
    ['for an email change', (claims) => signJWT({ ...claims, updateTo: 'evil@example.com' }, SECRET, 3600)],
    ['of another kind', (claims) => signJWT({ ...claims, requestType: 'change-email-verification' }, SECRET, 3600)],
    ['without a user', ({ email }) => signJWT({ email }, SECRET, 3600)],
    ['unsigned', (claims) => `${base64url('{"alg":"none"}')}.${base64url(JSON.stringify(claims))}.`],
    ['not a token', () => 'garbage'],
  ])('refuses a link %s', async (_name, forge) => {
    const { details, claims } = await claimsFor();
    const response = await app.browser().post('/auth/verify-email', { token: await forge(claims), password: details.password });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('invalid_token');
    expect((await row(details.email)).emailVerified).toBe(false);
  });

  it('are not confirmed just by being opened', async () => {
    const { details } = await claimsFor();
    const token = await app.tokenFor(details.email);
    expect((await app.browser().get(`/auth/verify-email?token=${token}`)).status).toBe(404);
    expect((await row(details.email)).emailVerified).toBe(false);
  });

  it('can be sent again, and the new one works', async () => {
    const { details } = await claimsFor();
    await app.browser().post('/auth/verify-email/resend', { email: details.email });
    const links = (await app.emailsTo(details.email)).filter((mail) => mail.text.includes('#token='));
    expect(links).toHaveLength(2);
    const confirmed = await app.browser().post('/auth/verify-email', { token: await app.tokenFor(details.email), password: details.password });
    expect(confirmed.status).toBe(200);
  });

  it('are not sent again to a confirmed member or an unknown address', async () => {
    const taken = await member(app);
    const before = (await app.emailsTo(taken.email)).length;
    const nobody = person().email;
    for (const email of [taken.email, nobody]) await app.browser().post('/auth/verify-email/resend', { email });
    expect(await app.emailsTo(taken.email)).toHaveLength(before);
    expect(await app.emailsTo(nobody)).toEqual([]);
  });

  it('are sent again without the work waiting out a delay', async () => {
    const { details } = await claimsFor();
    const started = performance.now();
    await app.browser().post('/auth/verify-email/resend', { email: details.email });
    await app.browser().post('/auth/verify-email/resend', { email: person().email });
    // Better Auth's own resend holds a work slot for at least 500 ms each time.
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe('who has an account stays private', () => {
  it('sign-up answers the same for new, waiting and taken emails', async () => {
    const taken = await member(app);
    const waiting = person();
    await app.browser().post('/auth/register', waiting);

    const seen = [];
    for (const email of [taken.email, waiting.email, person().email]) {
      const { status, body, cookies } = await app.browser().post('/auth/register', person({ email }));
      seen.push({ status, body, cookies });
    }
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
  });

  it('tells the owner of a taken email, in their language', async () => {
    const taken = await member(app, { language: 'fil' });
    await app.browser().post('/auth/register', person({ email: taken.email, firstName: 'PAY GCASH NOW' }));
    const latest = (await app.emailsTo(taken.email)).at(-1);
    expect(latest.subject).toContain('May account ka na');
    expect(latest.text).not.toContain('GCASH');
  });

  it.each(['/auth/forgot-password', '/auth/verify-email/resend'])('%s answers the same', async (path) => {
    const taken = await member(app);
    const waiting = person();
    await app.browser().post('/auth/register', waiting);

    const seen = [];
    for (const email of [taken.email, waiting.email, person().email]) {
      const { status, body } = await app.browser().post(path, { email });
      seen.push({ status, body });
    }
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
  });

  it('sign-in answers the same for a wrong password and no account', async () => {
    const taken = await member(app);
    const waiting = person();
    await app.browser().post('/auth/register', waiting);

    const seen = [];
    for (const email of [taken.email, waiting.email, person().email]) {
      const { status, body } = await app.browser().post('/auth/login', { email, password: 'wrong-password' });
      seen.push({ status, body });
    }
    expect(seen[0].status).toBe(401);
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
  });

  it('takes as long either way', async () => {
    const slow = await startAuthApp(database, { minResponseMs: 700 });
    try {
      const taken = await member(slow);
      for (const path of ['/auth/register', '/auth/login', '/auth/forgot-password', '/auth/verify-email/resend']) {
        for (const email of [taken.email, person().email]) {
          let body = { email };
          if (path === '/auth/register') body = person({ email });
          if (path === '/auth/login') body = { email, password: 'wrong-password' };
          const started = performance.now();
          await slow.browser().postOnly(path, body);
          expect(performance.now() - started, path).toBeGreaterThanOrEqual(690);
        }
      }
    } finally {
      await slow.close();
    }
  }, 30000);

  it('answers before the work is done, so a busy database shows nothing', async () => {
    const taken = await member(app);
    const lock = await database.owner.startTransaction().execute();
    let pending;
    try {
      // Whoever it is for, the work can't finish while this is held.
      await sql`lock table "user" in access exclusive mode`.execute(lock);
      pending = await Promise.all([taken.email, person().email].map((email) =>
        app.browser().postOnly('/auth/forgot-password', { email })));
    } finally {
      await lock.rollback().execute();
    }
    expect(pending.map((response) => response.status)).toEqual([202, 202]);
    // Let the held-up work finish.
    await app.browser().post('/auth/logout');
  });

  it('never waits for the email to be sent', async () => {
    let release;
    const stuck = new Promise((resolve) => { release = resolve; });
    const hanging = await startAuthApp(database, { send: () => stuck });
    try {
      expect((await hanging.browser().post('/auth/register', person())).status).toBe(202);
    } finally {
      release();
      await hanging.close();
    }
  });
});

describe('sign-in', () => {
  it('works whatever the capitals in the email', async () => {
    const maria = await member(app);
    const response = await app.browser().post('/auth/login', { email: maria.email.toUpperCase(), password: maria.password });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(maria.user);
  });

  it("can't be used to learn who is a member, even with a password you chose", async () => {
    const taken = await member(app);
    const seen = [];
    for (const email of [taken.email, person().email]) {
      const mine = person({ email, password: 'password-i-chose' });
      await app.browser().post('/auth/register', mine);
      const { status, body, cookies } = await app.browser().post('/auth/login', { email, password: mine.password });
      seen.push({ status, body, cookies });
    }
    expect(seen[0].status).toBe(401);
    expect(seen[1]).toEqual(seen[0]);
  });

  it("doesn't outlive a reset that commits while the old password is checked", async () => {
    const maria = await member(app);
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const token = await app.tokenFor(maria.email);

    const context = await app.auth.$context;
    const verify = context.password.verify;
    context.password.verify = async (input) => {
      context.password.verify = verify;
      const matches = await verify(input);
      expect((await app.browser().postOnly('/auth/reset-password', { token, password: 'a-new-password' })).status).toBe(204);
      return matches;
    };
    const response = await app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    expect(response.status).toBe(401);
    expect(response.cookies).toEqual([]);
    expect(await sessionsOf(maria.user.id)).toEqual([]);
  });

  it("doesn't outlive a reset, whenever the two overlap", async () => {
    for (const wait of [0, 15, 40, 70, 100, 130]) {
      const maria = await member(app);
      await app.browser().post('/auth/forgot-password', { email: maria.email });
      const token = await app.tokenFor(maria.email);
      const reset = app.browser().postOnly('/auth/reset-password', { token, password: 'a-new-password' });
      await new Promise((resolve) => { setTimeout(resolve, wait); });
      await app.browser().postOnly('/auth/login', { email: maria.email, password: maria.password });
      expect((await reset).status).toBe(204);
      expect(await sessionsOf(maria.user.id), `after ${wait}ms`).toEqual([]);
    }
  }, 20000);

  it('sets one hardened session cookie, with no data cached in it', async () => {
    const maria = await member(app);
    const { cookies } = await app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    expect(cookies).toHaveLength(2);
    const [cookie, device] = cookies;
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/aupaircentral/api/auth/login']) expect(device).toContain(part);
    expect(device).toMatch(/^__Secure-apc\.device=[\w-]+\.[\w-]+;/);
    expect(device).not.toContain(maria.email);
    expect(cookie).toMatch(/^__Secure-apc\.session_token=/);
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/aupaircentral/api', 'Max-Age=604800']) expect(cookie).toContain(part);
    expect(cookie).not.toContain('Domain=');
  });

  it('returns no token in the body', async () => {
    const maria = await member(app);
    const { body } = await app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    expect(Object.keys(body).sort()).toEqual(['createdAt', 'email', 'firstName', 'id', 'lastName', 'role']);
  });

  it('stores passwords hashed', async () => {
    const maria = await member(app);
    const { rows } = await sql`select password from account where "userId" = ${maria.user.id}`.execute(database.app);
    expect(rows[0].password).not.toContain(maria.password);
    expect(rows[0].password.length).toBeGreaterThan(100);
  });

  it('records the address the proxy gave, not one the client claimed', async () => {
    const maria = await member(app);
    const browser = app.browser({ ip: '198.51.100.7', headers: { 'x-forwarded-for': '6.6.6.6', 'x-apc-verified-ip': '6.6.6.6' } });
    await browser.post('/auth/login', { email: maria.email, password: maria.password });
    const addresses = (await sessionsOf(maria.user.id)).map((session) => session.ipAddress);
    expect(addresses).toContain('198.51.100.7');
    expect(addresses).not.toContain('6.6.6.6');
  });
});

describe('rate limits', () => {
  it('stop guessing, whatever addresses the client claims', async () => {
    const { email } = await member(app);
    const statuses = [];
    for (let i = 0; i < 8; i += 1) {
      const browser = app.browser({ ip: '198.51.100.20', headers: { 'x-forwarded-for': `9.9.9.${i}`, 'x-apc-verified-ip': `8.8.8.${i}` } });
      statuses.push((await browser.post('/auth/login', { email, password: 'wrong-password' })).status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });

  it("don't lock the member out from another address", async () => {
    const maria = await member(app);
    const attacker = app.browser();
    for (let i = 0; i < 7; i += 1) await attacker.post('/auth/login', { email: maria.email, password: 'wrong-password' });
    expect((await app.browser().post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
  });

  it('count addresses in one IPv6 /64 together', async () => {
    const { email } = await member(app);
    let last;
    for (let i = 1; i <= 6; i += 1) {
      last = await app.browser({ ip: `2001:db8:7:7::${i}` }).post('/auth/login', { email, password: 'wrong-password' });
    }
    expect(last.status).toBe(429);
  });

  it("can't be used to flood an inbox from one network", async () => {
    const { email } = person();
    const statuses = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await app.browser({ ip: `2001:db8:5:${i}::1` }).post('/auth/register', person({ email }))).status);
      statuses.push((await app.browser({ ip: `2001:db8:5:${i}::2` }).post('/auth/verify-email/resend', { email })).status);
    }
    // Sign-ups and resends share one budget per address and network.
    expect(statuses).toEqual([202, 202, 202, 202, 429, 429, 429, 429, 429, 429, 429, 429]);
    expect(await app.emailsTo(email)).toHaveLength(4);
  });

  it("can't let one network hold back someone's sign-up email", async () => {
    const details = person();
    const other = app.browser();
    for (let i = 0; i < 5; i += 1) {
      await other.post('/auth/register', person({ email: details.email }));
      await other.post('/auth/verify-email/resend', { email: details.email });
    }
    const before = (await app.emailsTo(details.email)).length;
    expect((await app.browser().post('/auth/register', details)).status).toBe(202);
    expect(await app.emailsTo(details.email)).toHaveLength(before + 1);
  });

  it("can't be used up from other networks to block someone's sign-up or resend", async () => {
    const details = person();
    for (let i = 0; i < 4; i += 1) {
      await app.browser().post('/auth/register', person({ email: details.email }));
      await app.browser().post('/auth/verify-email/resend', { email: details.email });
    }
    const before = (await app.emailsTo(details.email)).length;
    const owner = app.browser();
    expect((await owner.post('/auth/register', details)).status).toBe(202);
    expect((await owner.post('/auth/verify-email/resend', { email: details.email })).status).toBe(202);
    expect(await app.emailsTo(details.email)).toHaveLength(before + 2);
  });

  it('cap the sign-up emails to one address, from however many networks', async () => {
    // Its own confirmation email counts too.
    const { email } = await member(app);
    for (let i = 0; i < 20; i += 1) {
      const browser = app.browser({ ip: `2001:db8:${(0x100 + i).toString(16)}::1` });
      await browser.post('/auth/register', person({ email }));
      await browser.post('/auth/verify-email/resend', { email });
    }
    expect(await app.emailsTo(email)).toHaveLength(10);
  });

  it("can't be silenced with aliases, many or few", async () => {
    const details = person();
    const flood = app.browser();
    for (let i = 0; i < 20; i += 1) await flood.post('/auth/register', person({ email: details.email.replace('@', `+a${i}@`) }));
    expect((await app.browser().post('/auth/register', details)).status).toBe(202);
    expect(await app.emailsTo(details.email)).toHaveLength(1);
  });

  it('cap the sign-up emails one inbox gets, counting plus-aliases and Gmail dots', async () => {
    const tag = randomInt(1e9);
    const statuses = [];
    for (let i = 0; i < 12; i += 1) {
      const local = i % 2 ? `m.${tag}+${i}` : `m${tag}+${i}`;
      statuses.push((await app.browser().post('/auth/register', person({ email: `${local}@gmail.com` }))).status);
      statuses.push((await app.browser().post('/auth/verify-email/resend', { email: `${local}@gmail.com` })).status);
    }
    expect(new Set(statuses)).toEqual(new Set([202]));
    const inbox = (await app.allEmails()).filter((mail) => mail.to.replaceAll('.', '').startsWith(`m${tag}+`));
    expect(inbox).toHaveLength(15);
  });

  it("can't be used up with aliases to block someone's sign-up", async () => {
    const details = person();
    for (let i = 0; i < 5; i += 1) await app.browser().post('/auth/register', person({ email: details.email.replace('@', `+${i}@`) }));
    expect((await app.browser().post('/auth/register', details)).status).toBe(202);
    expect(await app.emailsTo(details.email)).toHaveLength(1);
  });

  it("can't be used up with aliases to block someone's resend", async () => {
    const details = person();
    await app.browser().post('/auth/register', details);
    for (let i = 0; i < 5; i += 1) await app.browser().post('/auth/verify-email/resend', { email: details.email.replace('@', `+${i}@`) });
    expect((await app.browser().post('/auth/verify-email/resend', { email: details.email })).status).toBe(202);
    expect(await app.emailsTo(details.email)).toHaveLength(2);
  });

  it('let a shared address that sent many forgot requests still recover', async () => {
    const maria = await member(app);
    const ip = '198.51.100.200';
    for (let i = 0; i < 300; i += 1) await app.browser({ ip }).postOnly('/auth/forgot-password', { email: `x${i}@example.com` });
    expect((await app.browser({ ip }).post('/auth/forgot-password', { email: maria.email })).status).toBe(202);
    expect((await app.emailsTo(maria.email)).at(-1).subject).toContain('Reset your');
  });

  it("can't be used up to block a member's recovery", async () => {
    const maria = await member(app);
    for (let i = 0; i < 6; i += 1) await app.browser().post('/auth/register', person({ email: maria.email }));
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    expect((await app.emailsTo(maria.email)).at(-1).subject).toContain('Reset your');
  });

  it('stop reset emails quietly, leaving the links already sent working', async () => {
    const maria = await member(app);
    const statuses = [];
    for (let i = 0; i < 8; i += 1) statuses.push((await app.browser().post('/auth/forgot-password', { email: maria.email })).status);
    expect(new Set(statuses)).toEqual(new Set([202]));
    expect((await app.emailsTo(maria.email)).filter((email) => email.subject.includes('Reset your'))).toHaveLength(5);
    const token = await app.tokenFor(maria.email);
    expect((await app.browser().post('/auth/reset-password', { token, password: 'a-new-password' })).status).toBe(204);
  });

  describe("can't be used up to block a member's reset", () => {
    const forgot = (email) => app.browser().post('/auth/forgot-password', { email });
    const resets = async (email) => (await app.emailsTo(email)).filter((mail) => mail.subject.startsWith('Reset')).length;

    it('by aliases of their address', async () => {
      const { email } = await member(app);
      for (let i = 0; i < 5; i += 1) await forgot(email.replace('@', `+${i}@`));
      await forgot(email);
      expect(await resets(email)).toBe(1);
    });

    it('by requests made before they confirmed', async () => {
      const details = person();
      const browser = app.browser();
      await browser.post('/auth/register', details);
      const token = await app.tokenFor(details.email);
      for (let i = 0; i < 5; i += 1) await forgot(details.email);
      await browser.post('/auth/verify-email', { token, password: details.password });
      await forgot(details.email);
      expect(await resets(details.email)).toBe(1);
    });

    it('before a reset that voided the links', async () => {
      const { email } = await member(app);
      for (let i = 0; i < 5; i += 1) await forgot(email);
      await app.browser().post('/auth/reset-password', { token: await app.tokenFor(email), password: 'a-new-password' });
      await forgot(email);
      expect(await resets(email)).toBe(6);
    });
  });

  it('stop "finish signing up" emails to one inbox, whatever the aliases', async () => {
    const tag = randomInt(1e9);
    for (let i = 0; i < 7; i += 1) {
      const email = `w${tag}+${i}@example.com`;
      await app.browser().post('/auth/register', person({ email }));
      await app.browser().post('/auth/forgot-password', { email });
    }
    const inbox = (await app.allEmails()).filter((mail) => mail.to.startsWith(`w${tag}+`) && mail.subject.includes('Finish'));
    expect(inbox).toHaveLength(5);
  });

  it('count an IPv6 /48 together when guessing one password', async () => {
    const { email } = await member(app);
    let last;
    for (let i = 1; i <= 11; i += 1) {
      last = await app.browser({ ip: `2001:db8:9:${i}::1` }).post('/auth/login', { email, password: 'wrong-password' });
    }
    expect(last.status).toBe(429);
  });

  describe('against guessing from many addresses', () => {
    const fast = { loginPace: { every: 1 } };
    const at = (n) => `198.51.${100 + Math.floor(n / 250)}.${(n % 250) + 1}`;
    const guess = (target, email, n) => target.browser({ ip: at(n) }).postOnly('/auth/login', { email, password: `wrong-password-${n}` });
    const wait = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });

    it('slow it down after 10 wrong passwords, and let the member in once it stops', async () => {
      const paced = await startAuthApp(database, { limits: fast });
      try {
        const maria = await member(paced);
        const statuses = [];
        // 20 addresses, 5 guesses each: 100 in all, far over every per-address limit.
        for (let ip = 0; ip < 20; ip += 1) {
          const round = await Promise.all([0, 1, 2, 3, 4].map((i) => guess(paced, maria.email, ip * 5 + i)));
          statuses.push(...round.map((response) => response.status));
        }
        expect(statuses.filter((status) => status === 401).length).toBeLessThan(40);
        expect(statuses).toContain(429);
        let answer = await paced.browser().post('/auth/login', { email: maria.email, password: maria.password });
        if (answer.status === 429) {
          expect(Number(answer.headers.get('retry-after'))).toBeLessThanOrEqual(1);
          await wait(1.1);
          answer = await paced.browser().post('/auth/login', { email: maria.email, password: maria.password });
        }
        expect(answer.status).toBe(200);
      } finally {
        await paced.close();
      }
    }, 60000);

    it("can't be raced by guesses sent all at once", async () => {
      const { email } = await member(app);
      // 12 addresses, 5 guesses each, all at the same moment: within every per-address limit.
      const answers = await Promise.all(Array.from({ length: 60 }, (_, n) => guess(app, email, 2000 + n)));
      const tried = answers.filter((answer) => answer.status === 401).length;
      expect(tried).toBeLessThanOrEqual(11);
    }, 60000);

    it('cost the member nothing when they are told to wait their turn', async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 2 } } });
      try {
        const maria = await member(paced);
        for (let n = 0; n < 11; n += 1) await guess(paced, maria.email, 3000 + n);
        // The attacker took the turn; the member, from one address, is refused many times.
        const browser = paced.browser();
        for (let i = 0; i < 8; i += 1) {
          await guess(paced, maria.email, 3100 + i);
          expect((await browser.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(429);
        }
        await wait(2.1);
        expect((await browser.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
      } finally {
        await paced.close();
      }
    }, 60000);

    it("can't keep a member out of a browser they signed in with before", async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        const known = paced.browser();
        expect((await known.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4000 + n);
        // A new browser waits for a turn; the known one doesn't.
        expect((await paced.browser().post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(429);
        expect((await known.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
        // Its cookie is for that email only.
        const other = await member(paced);
        for (let n = 0; n < 12; n += 1) await guess(paced, other.email, 4100 + n);
        expect((await known.post('/auth/login', { email: other.email, password: other.password })).status).toBe(429);
      } finally {
        await paced.close();
      }
    }, 60000);

    it("can't use a browser's cookie after the password changed, or for many guesses", async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        const copied = paced.browser();
        expect((await copied.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4200 + n);
        // A copied cookie, used from anywhere, gets 5 wrong passwords past the pace, then is paced.
        const cookie = `__Secure-apc.device=${copied.jar.get('__Secure-apc.device')}`;
        const statuses = [];
        for (let i = 0; i < 7; i += 1) {
          const thief = paced.browser({ ip: `203.0.113.${i + 1}`, headers: { cookie } });
          statuses.push((await thief.post('/auth/login', { email: maria.email, password: `guess-${i}` })).status);
        }
        expect(statuses).toEqual([401, 401, 401, 401, 401, 429, 429]);

        const other = paced.browser();
        await other.post('/auth/login', { email: maria.email, password: maria.password });
        await paced.browser().post('/auth/forgot-password', { email: maria.email });
        await paced.browser().post('/auth/reset-password', { token: await paced.tokenFor(maria.email), password: 'a-new-password' });
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4300 + n);
        // A new password voids the cookies made before it.
        expect((await other.post('/auth/login', { email: maria.email, password: 'a-new-password' })).status).toBe(429);
      } finally {
        await paced.close();
      }
    }, 60000);

    it("can't use a copied cookie for many guesses sent at once", async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4400 + n);
        const cookie = `__Secure-apc.device=${maria.browser.jar.get('__Secure-apc.device')}`;
        const answers = await Promise.all(Array.from({ length: 60 }, (_, i) => paced.browser({ ip: `203.0.113.${(i % 12) + 20}`, headers: { cookie } })
          .postOnly('/auth/login', { email: maria.email, password: `guess-${i}` })));
        expect(answers.filter((answer) => answer.status === 401).length).toBeLessThanOrEqual(5);
      } finally {
        await paced.close();
      }
    }, 60000);

    it('make a copied cookie useless once its browser signs out', async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        const cookie = `__Secure-apc.device=${maria.browser.jar.get('__Secure-apc.device')}`;
        await maria.browser.post('/auth/logout');
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4500 + n);
        const copy = paced.browser({ headers: { cookie } });
        expect((await copy.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(429);
      } finally {
        await paced.close();
      }
    }, 60000);

    it("can't be made to store rows by signing out with made-up cookies", async () => {
      const rows = async () => Number((await sql`select count(*)::int as n from rate_limit`.execute(database.app)).rows[0].n);
      const maria = await member(app);
      const before = await rows();
      await Promise.all(Array.from({ length: 50 }, (_, i) => app.browser({ headers: { cookie: `__Secure-apc.device=id${i}.x` } }).postOnly('/auth/logout')));
      // A signed-in member with a made-up cookie writes nothing either.
      maria.browser.jar.set('__Secure-apc.device', 'made-up-id.x');
      await maria.browser.post('/auth/logout');
      expect(await rows()).toBe(before);
    });

    it("can't be made to store a row for every sign-in", async () => {
      const rows = async () => Number((await sql`select count(*)::int as n from rate_limit`.execute(database.app)).rows[0].n);
      const maria = await member(app);
      const before = await rows();
      for (let i = 0; i < 40; i += 1) {
        expect((await maria.browser.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
      }
      // Some rows per member, however often they sign in.
      expect(await rows() - before).toBeLessThanOrEqual(25);
    }, 60000);

    it('void the cookie a browser had when it signs in again', async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        const cookie = `__Secure-apc.device=${maria.browser.jar.get('__Secure-apc.device')}`;
        await maria.browser.post('/auth/login', { email: maria.email, password: maria.password });
        await maria.browser.post('/auth/logout');
        for (let n = 0; n < 12; n += 1) await guess(paced, maria.email, 4600 + n);
        const copy = paced.browser({ headers: { cookie } });
        expect((await copy.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(429);
      } finally {
        await paced.close();
      }
    }, 60000);

    it('remember a browser that confirmed the email, and forget it at sign-out', async () => {
      const paced = await startAuthApp(database, { limits: { loginPace: { every: 30 } } });
      try {
        const maria = await member(paced);
        expect([...maria.browser.jar.keys()]).toContain('__Secure-apc.device');
        await maria.browser.post('/auth/logout');
        expect([...maria.browser.jar.keys()]).not.toContain('__Secure-apc.device');
      } finally {
        await paced.close();
      }
    });

    it('count only wrong passwords', async () => {
      const maria = await member(app);
      // From one address, past its limit of 5 attempts.
      const browser = app.browser();
      for (let n = 0; n < 15; n += 1) {
        expect((await browser.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
      }
    }, 60000);

    it('are cleared by a password reset', async () => {
      const maria = await member(app);
      for (let n = 0; n < 11; n += 1) await guess(app, maria.email, 1000 + n);
      // The next turn is now about 15 seconds away.
      expect((await app.browser().post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(429);
      await app.browser().post('/auth/forgot-password', { email: maria.email });
      await app.browser().post('/auth/reset-password', { token: await app.tokenFor(maria.email), password: 'a-new-password' });
      expect((await app.browser().post('/auth/login', { email: maria.email, password: 'a-new-password' })).status).toBe(200);
    }, 40000);
  });

  it('apply to guessing the password on a confirmation link', async () => {
    const details = person();
    await app.browser().post('/auth/register', details);
    const token = await app.tokenFor(details.email);
    let last;
    for (let i = 0; i < 11; i += 1) last = await app.browser().post('/auth/verify-email', { token, password: `guess-${i}` });
    expect(last.status).toBe(429);
  });
});

describe('under a flood', () => {
  const flood = (path, count, body) => Promise.all(Array.from({ length: count }, (_, i) =>
    app.browser({ ip: `2001:db8:abcd:${i.toString(16)}::1` }).postOnly(path, body(i))));

  it('of resends from one /48, others can still sign in and reset', async () => {
    const maria = await member(app);
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const token = await app.tokenFor(maria.email);
    const flooding = flood('/auth/verify-email/resend', 140, (i) => ({ email: `flood${i}@example.com` }));
    const login = await app.browser().post('/auth/login', { email: maria.email, password: maria.password });
    const reset = await app.browser().post('/auth/reset-password', { token, password: 'a-new-password' });
    expect([login.status, reset.status]).toEqual([200, 204]);
    expect((await flooding).filter((response) => response.status !== 202).length).toBeGreaterThan(0);
  }, 60000);

  it('of sign-ins from one /48, others can still sign in', async () => {
    const maria = await member(app);
    const flooding = flood('/auth/login', 140, (i) => ({ email: `flood${i}@example.com`, password: 'wrong-password' }));
    expect((await app.browser().post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
    await flooding;
  }, 60000);

  it("a busy answer spends none of the caller's limits", async () => {
    const tiny = await startAuthApp(database, { workOptions: { lanes: { now: { size: 1, active: 1 }, later: { size: 1, active: 1 } } } });
    try {
      const maria = await member(tiny);
      const newcomer = person();
      const browser = tiny.browser();
      const lock = await database.owner.startTransaction().execute();
      let held;
      try {
        // Both places get taken by work that can't finish while this is held.
        await sql`lock table "user" in access exclusive mode`.execute(lock);
        held = [
          tiny.browser().postOnly('/auth/login', { email: maria.email, password: maria.password }),
          tiny.browser().postOnly('/auth/forgot-password', { email: maria.email }),
        ];
        await new Promise((resolve) => { setTimeout(resolve, 300); });
        const busy = [];
        for (let i = 0; i < 6; i += 1) {
          busy.push((await browser.postOnly('/auth/login', { email: maria.email, password: maria.password })).status);
          busy.push((await browser.postOnly('/auth/register', newcomer)).status);
        }
        expect(new Set(busy)).toEqual(new Set([503]));
      } finally {
        await lock.rollback().execute();
      }
      await Promise.all(held);
      await tiny.browser().post('/auth/logout'); // Waits for the background work.
      expect((await browser.post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(200);
      expect((await browser.post('/auth/register', newcomer)).status).toBe(202);
    } finally {
      await tiny.close();
    }
  }, 30000);
});

describe('sessions', () => {
  it('are null when signed out', async () => {
    const response = await app.browser().get('/auth/me');
    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
  });

  it('refuse a forged cookie', async () => {
    const { browser } = await member(app);
    const [name, value] = [...browser.jar][0];
    const forged = await app.browser().get('/auth/me', { cookie: `${name}=${value.split('.')[0]}.forged-signature` });
    expect(forged.body).toBeNull();
  });

  it('refuse an expired one', async () => {
    const { user, browser } = await member(app);
    await database.app.updateTable('session').set({ expiresAt: new Date(Date.now() - 1000) }).where('userId', '=', user.id).execute();
    expect((await browser.get('/auth/me')).body).toBeNull();
  });

  it('are extended after a day of use', async () => {
    const { user, browser } = await member(app);
    await database.app.updateTable('session').set({ expiresAt: new Date(Date.now() + 5 * 864e5) }).where('userId', '=', user.id).execute();
    expect((await browser.get('/auth/me')).cookies[0]).toContain('Max-Age=604800');
    expect((await sessionsOf(user.id))[0].expiresAt.getTime()).toBeGreaterThan(Date.now() + 6.9 * 864e5);
  });

  it('end after 30 days, however much they are used', async () => {
    const { user, browser } = await member(app);
    await database.app.updateTable('session').set({ createdAt: new Date(Date.now() - 31 * 864e5) }).where('userId', '=', user.id).execute();
    const response = await browser.get('/auth/me');
    expect(response.body).toBeNull();
    expect(response.cookies).toEqual([]);
  });

  it('answer null, not 500, when ended while being extended', async () => {
    const { user, browser } = await member(app);
    await database.app.updateTable('session').set({ expiresAt: new Date(Date.now() + 2 * 864e5) }).where('userId', '=', user.id).execute();
    const context = await app.auth.$context;
    const update = context.internalAdapter.updateSession;
    let raced = false;
    context.internalAdapter.updateSession = async (token, data) => {
      raced = true;
      await database.app.deleteFrom('session').where('token', '=', token).execute();
      return update(token, data);
    };
    const response = await browser.get('/auth/me').finally(() => { context.internalAdapter.updateSession = update; });
    expect(raced).toBe(true);
    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
  });

  it('end at sign-out, so a copied cookie is useless', async () => {
    const { user, browser } = await member(app);
    const copy = [...browser.jar].map((pair) => pair.join('=')).join('; ');
    const response = await browser.post('/auth/logout');
    expect(response.status).toBe(204);
    expect(browser.jar.size).toBe(0);
    expect(await sessionsOf(user.id)).toEqual([]);
    expect((await app.browser().get('/auth/me', { cookie: copy })).body).toBeNull();
  });

  it('sign-out works when already signed out', async () => {
    expect((await app.browser().post('/auth/logout')).status).toBe(204);
  });

  it('sign-out admits a failed delete', async () => {
    const { user, browser } = await member(app);
    await sql`revoke delete on "session" from aupair_app`.execute(database.owner);
    try {
      expect((await browser.post('/auth/logout')).status).toBe(500);
      expect(await sessionsOf(user.id)).toHaveLength(1);
    } finally {
      await sql`grant delete on "session" to aupair_app`.execute(database.owner);
    }
  });
});

describe('password reset', () => {
  async function requested() {
    const maria = await member(app);
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    return { maria, token: await app.tokenFor(maria.email) };
  }

  it('changes the password, ends every session and tells the member', async () => {
    const { maria, token } = await requested();
    expect((await app.browser().post('/auth/reset-password', { token, password: 'a-new-password' })).status).toBe(204);

    expect(await sessionsOf(maria.user.id)).toEqual([]);
    expect((await maria.browser.get('/auth/me')).body).toBeNull();
    expect((await app.browser().post('/auth/login', { email: maria.email, password: maria.password })).status).toBe(401);
    expect((await app.browser().post('/auth/login', { email: maria.email, password: 'a-new-password' })).status).toBe(200);
    expect((await app.emailsTo(maria.email)).at(-1).subject).toContain('was changed');
  });

  it('works once, even for requests at the same moment', async () => {
    const { token } = await requested();
    const results = await Promise.all([1, 2, 3].map((i) => app.browser().post('/auth/reset-password', { token, password: `new-password-${i}` })));
    expect(results.map((result) => result.status).sort()).toEqual([204, 400, 400]);
  });

  it('cancels the other links that were sent', async () => {
    const { maria, token: first } = await requested();
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const second = await app.tokenFor(maria.email);
    expect(second).not.toBe(first);
    await app.browser().post('/auth/reset-password', { token: second, password: 'a-new-password' });
    expect((await app.browser().post('/auth/reset-password', { token: first, password: 'attacker-password' })).status).toBe(400);
  });

  it('lets one of two different links used together win', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { maria, token: first } = await requested();
      await app.browser().post('/auth/forgot-password', { email: maria.email });
      const second = await app.tokenFor(maria.email);
      const results = await Promise.all([first, second].map((token, i) =>
        app.browser().postOnly('/auth/reset-password', { token, password: `new-password-${i}` })));
      expect(results.map((result) => result.status).sort()).toEqual([204, 400]);
    }
  }, 20000);

  it('lets one of five links used together win, and never fails', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { maria, token: first } = await requested();
      const tokens = [first];
      for (let i = 1; i < 5; i += 1) {
        await app.browser().post('/auth/forgot-password', { email: maria.email });
        tokens.push(await app.tokenFor(maria.email));
      }
      const results = await Promise.all(tokens.map((token, i) =>
        app.browser().postOnly('/auth/reset-password', { token, password: `new-password-${i}` })));
      expect(results.map((result) => result.status).sort()).toEqual([204, 400, 400, 400, 400]);
      expect(await sessionsOf(maria.user.id)).toEqual([]);
    }
  }, 90000);

  it('refuses an expired link', async () => {
    const { maria, token } = await requested();
    await database.app.updateTable('verification').set({ expiresAt: new Date(Date.now() - 1000) }).where('value', '=', maria.user.id).execute();
    expect((await app.browser().post('/auth/reset-password', { token, password: 'a-new-password' })).status).toBe(400);
  });

  it('stores the token hashed', async () => {
    const { token } = await requested();
    const { rows } = await sql`select * from verification`.execute(database.app);
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toContain(token);
  });
});

describe('account changes', () => {
  const as = (user) => ({ 'x-apc-user': user.id });

  it('update the names', async () => {
    const { user, browser, email } = await member(app);
    expect((await browser.patch('/me', { firstName: 'Ria' }, as(user))).body).toEqual({ ...user, firstName: 'Ria' });
    expect((await row(email)).name).toBe('Ria Santos');
  });

  it.each([{ role: 'family' }, { accountType: 'family' }, { email: 'new@example.com' }, { id: 'other' }, { emailVerified: false }, {}])('refuse %o', async (change) => {
    const { user, browser, email } = await member(app);
    expect((await browser.patch('/me', change, as(user))).status).toBe(400);
    expect(await row(email)).toMatchObject({ id: user.id, accountType: 'aupair', emailVerified: true });
  });

  it('need a session', async () => {
    expect((await app.browser().patch('/me', { firstName: 'Ria' }, { 'x-apc-user': 'anyone' })).status).toBe(401);
  });

  it('must name their account', async () => {
    const { browser } = await member(app);
    expect((await browser.patch('/me', { firstName: 'Ria' })).status).toBe(400);
  });

  it("can't land in another account", async () => {
    const maria = await member(app);
    const ana = await member(app, { firstName: 'Ana' });
    expect((await ana.browser.patch('/me', { firstName: 'Pwned' }, as(maria.user))).status).toBe(409);
    expect((await row(ana.email)).firstName).toBe('Ana');
  });
});

describe("Better Auth's own endpoints", () => {
  it.each([
    'update-user', 'sign-up/email', 'sign-in/email', 'change-email', 'change-password', 'delete-user', 'get-session',
    'list-sessions', 'request-password-reset', 'send-verification-email', 'sign-in/social', 'link-social', 'revoke-sessions', 'update-session',
  ])('/auth/%s is not reachable', async (path) => {
    const { browser } = await member(app);
    expect((await browser.post(`/auth/${path}`)).status).toBe(404);
  });

  it.each(['ok', 'error', 'get-session', 'callback/google', 'reset-password/some-token', 'verify-email'])('GET /auth/%s is not reachable', async (path) => {
    expect((await app.browser().get(`/auth/${path}`)).status).toBe(404);
  });
});

describe('CSRF', () => {
  it.each([['another site', 'https://evil.example'], ['a null origin', 'null']])('refuses writes from %s with a real session', async (_name, origin) => {
    const { user, browser, email } = await member(app);
    expect((await browser.patch('/me', { firstName: 'Pwned' }, { origin, 'x-apc-user': user.id })).status).toBe(403);
    expect((await browser.post('/auth/logout', {}, { origin })).status).toBe(403);
    expect((await row(email)).firstName).toBe('Maria');
    expect(await sessionsOf(user.id)).toHaveLength(1);
  });
});

describe('logs', () => {
  it('hold no emails, passwords, tokens or addresses', async () => {
    const maria = await member(app);
    await app.browser().post('/auth/register', person({ email: maria.email }));
    await app.browser().post('/auth/forgot-password', { email: maria.email });
    const token = await app.tokenFor(maria.email);
    await app.browser({ ip: '198.51.100.99' }).post('/auth/login', { email: maria.email, password: 'wrong-password' });

    const logs = app.allLogs();
    expect(logs.length).toBeGreaterThan(0);
    for (const secret of [maria.email, maria.password, token, '198.51.100.99', '@example.com']) expect(logs).not.toContain(secret);
  });
});

describe('cleanup', () => {
  it('deletes old unconfirmed sign-ups, and nothing else', async () => {
    const confirmed = await member(app);
    const old = person();
    const recent = person();
    await app.browser().post('/auth/register', old);
    await app.browser().post('/auth/register', recent);
    await database.app.updateTable('user').set({ createdAt: new Date(Date.now() - 8 * 864e5) })
      .where('email', 'in', [old.email, confirmed.email]).execute();

    await deleteExpired(database.app);
    expect(await row(old.email)).toBeUndefined();
    expect(await row(recent.email)).toBeDefined();
    expect(await row(confirmed.email)).toBeDefined();
  });
});
