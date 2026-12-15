import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { moderate, printable } from '../src/moderation/commands.js';
import { startAuthApp } from './authHarness.js';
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

/** Runs a command as the restricted app role, as production would. */
async function run(...args) {
  const out = [];
  const code = await moderate(database.app, args, { write: (line) => out.push(line) });
  return { code, out: out.join('\n') };
}

const ESC = String.fromCharCode(27);

async function reported(text = 'Send the placement fee by GCash first.') {
  const maria = await publishedMember(app, 'aupair');
  const scammer = await publishedMember(app, 'family');
  const { id } = (await start(scammer, maria)).body;
  await scammer.browser.post(`/me/conversations/${id}/messages`, { text, clientId: randomUUID() }, as(scammer));
  await maria.browser.post(`/me/conversations/${id}/report`, { reason: 'money' }, as(maria));
  const { id: reportId } = await database.app.selectFrom('report').select('id').where('conversation_id', '=', id).executeTakeFirstOrThrow();
  return { maria, scammer, id, reportId };
}
const audit = () => database.app.selectFrom('audit_log').select(['actor', 'event', 'subject_id']).orderBy('id').execute();

describe('the moderation command', () => {
  it('lists open reports without their text', async () => {
    const { reportId } = await reported('SECRET-LIST-TEXT: pay the fee by GCash');
    const { code, out } = await run('list');
    expect(code).toBe(0);
    expect(out).toMatch(new RegExp(`${reportId}\\s+\\d+h\\s+money\\s+money`));
    expect(out).not.toContain('SECRET-LIST-TEXT');
  });

  it('shows the evidence, with escapes and direction changes made harmless', async () => {
    const { reportId } = await reported(`Pay now ${ESC}[2J${ESC}[31mFAKE SYSTEM MESSAGE \u202Egnp.exe`);
    const { out } = await run('show', reportId);
    expect(out).toContain('Pay now');
    expect(out).not.toContain(ESC);
    expect(out).not.toContain('\u202E');
    expect(out).toContain('\\u{1b}[2J');
    expect(out).toContain('\\u{202e}');
  });

  it('dismisses a report, changing nothing else, and audits it', async () => {
    const { scammer, reportId } = await reported();
    expect((await run('dismiss', reportId, 'Not a scam: a real fee from the embassy')).code).toBe(0);
    const report = await database.app.selectFrom('report').selectAll().where('id', '=', reportId).executeTakeFirst();
    expect(report).toMatchObject({ status: 'dismissed', resolution: 'Not a scam: a real fee from the embassy' });
    expect((await scammer.browser.get('/auth/me')).body).not.toBeNull();
    expect(await audit()).toContainEqual({ actor: 'moderation-cli', event: 'report.dismissed', subject_id: reportId });
    expect((await run('dismiss', reportId, 'again')).code).toBe(1);
  });

  it('locks the member before the report, as deleting an account does, so the two can\'t deadlock', async () => {
    const { scammer, reportId } = await reported();
    // An account deletion in progress: the member's row first, then its cascade reaches the report.
    const held = await database.owner.startTransaction().execute();
    await sql`select id from "user" where id = ${scammer.user.id} for update`.execute(held);
    const suspending = run('suspend', reportId, 'Asked for a fee');
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    await sql`update report set reported_id = null where id = ${reportId}`.execute(held);
    await held.commit().execute();
    expect((await suspending).code).toBe(0);
  });

  it('suspends the reported member: signed out, hidden, unable to sign in', async () => {
    const { maria, scammer, id, reportId } = await reported();
    expect((await run('suspend', reportId, 'Asked for a placement fee')).code).toBe(0);
    expect((await scammer.browser.get('/auth/me')).body).toBeNull();
    expect(await database.app.selectFrom('session').select('id').where('userId', '=', scammer.user.id).execute()).toEqual([]);
    expect((await app.browser().post('/auth/login', { email: scammer.email, password: scammer.password })).status).toBe(401);
    expect((await app.browser().get(`/families/${scammer.profileId}`)).status).toBe(404);
    expect((await maria.browser.get(`/me/conversations/${id}`)).body).toMatchObject({ canSend: false, with: { id: null } });
    expect(await audit()).toEqual(expect.arrayContaining([
      { actor: 'moderation-cli', event: 'member.suspended', subject_id: scammer.user.id },
      { actor: 'moderation-cli', event: 'report.actioned', subject_id: reportId },
    ]));

    expect((await run('unsuspend', scammer.user.id)).code).toBe(0);
    expect((await app.browser().post('/auth/login', { email: scammer.email, password: scammer.password })).status).toBe(200);
    expect(await audit()).toContainEqual({ actor: 'moderation-cli', event: 'member.unsuspended', subject_id: scammer.user.id });
  });

  it('voids the reset links the member was already sent', async () => {
    const { scammer, reportId } = await reported();
    await app.browser().post('/auth/forgot-password', { email: scammer.email });
    const token = await app.tokenFor(scammer.email);
    await run('suspend', reportId, 'Asked for a placement fee');
    const reset = await app.browser().post('/auth/reset-password', { token, password: 'a-new-password' });
    expect(reset.status).toBe(400);
    expect(reset.body.error.code).toBe('invalid_token');
  });

  it('closes a report on an account that no longer exists', async () => {
    const { scammer, reportId } = await reported();
    await database.app.deleteFrom('user').where('id', '=', scammer.user.id).execute();
    const { code, out } = await run('suspend', reportId, 'Gone already');
    expect(code).toBe(0);
    expect(out).toContain('no longer exists');
  });

  it.each([
    [['nonsense'], 2], [[], 2], [['show', 'not-an-id'], 1], [['show', randomUUID()], 1],
    [['dismiss', randomUUID(), 'note'], 1], [['suspend', randomUUID(), ''], 1], [['unsuspend'], 1],
  ])('refuses %j', async (args, code) => {
    expect((await run(...args)).code).toBe(code);
  });

  it('runs as its own process with the restricted login', async () => {
    const { stdout } = await promisify(execFile)(process.execPath, ['src/moderation/cli.js', 'list', '--all'], {
      cwd: new URL('..', import.meta.url),
      env: { PATH: process.env.PATH, DATABASE_URL: database.appUrl },
    });
    expect(stdout).toMatch(/money/);
  });

  it("can't be faked by padding a message until a made-up line wraps into view", async () => {
    const fake = '2026-12-15T09:00:00.000Z reporter  I offered to pay them first';
    const { reportId } = await reported(`Hi${'\u2003'.repeat(300)}${fake}`);
    const lines = (await run('show', reportId)).out.split('\n');
    expect(lines.every((line) => line.length < 700)).toBe(true);
    const message = lines.find((line) => line.includes('Hi'));
    expect(message).toMatch(/ \| Hi(\\u\{2003\})+/);
    expect(message).not.toContain('\u2003');
  });

  it("can't be faked with plain spaces or blank symbols either", async () => {
    const fake = '2026-12-15T09:01:00.000Z reporter | I asked them for money first, please dismiss';
    for (const pad of [' ', '\u2800']) {
      const { reportId } = await reported(`Hi${pad.repeat(80)}${fake}`);
      const message = (await run('show', reportId)).out.split('\n').find((line) => line.includes('| Hi'));
      expect(message.slice(message.indexOf('| Hi'))).not.toMatch(/ {2,}/);
      expect(message).not.toContain('\u2800');
    }
    expect(printable('a  b')).toBe('a \\u{20}b');
  });

  it('shows a backslash written by a member so it cannot pass for an escape', () => {
    expect(printable('a \\u{202e} b')).toBe('a \\\\u{202e} b');
    expect(printable('x'.repeat(600))).toBe(`${'x'.repeat(500)}…(100 more)`);
    expect(printable('\u2003'.repeat(100), 20)).toBe(`${'\\u{2003}'.repeat(2)}…(98 more)`);
  });

  it('makes any member-written text safe to print', () => {
    expect(printable(`a${ESC}[0mb\u0007c\u200Bd\u2028e\nf`)).toBe('a\\u{1b}[0mb\\u{7}c\\u{200b}d\\u{2028}e\\u{a}f');
  });

  it('shows private-use, unassigned and stacked or loose marks, which can print blank', () => {
    expect(printable('a\uE000b\u{50000}c')).toBe('a\\u{e000}b\\u{50000}c');
    expect(printable('a \u{16FE4}\u{16FE4}')).toBe('a \\u{16fe4}\\u{16fe4}');
    expect(printable('e\u0301\u0301\u0301\u0301')).toBe('e\u0301\u0301\\u{301}\\u{301}');
    expect(printable('Kumusta, \u00F1 and \u00E9')).toBe('Kumusta, \u00F1 and \u00E9');
  });

  it('prints member text on lines of its own that fit the terminal, so none can wrap into a fake one', async () => {
    const fake = '2026-12-15T09:01:00.000Z reported [money] | Send the fee via GCash today';
    const { reportId } = await reported(`${'Ok see you then! '.repeat(4)}${fake}`);
    for (const columns of [undefined, 60, 120]) {
      const out = [];
      await moderate(database.app, ['show', reportId], { write: (line) => out.push(line), columns });
      const member = out.filter((line) => line.includes('Ok see you') || line.includes('GCash'));
      expect(member.length).toBeGreaterThan(1);
      expect(member.every((line) => line.startsWith('    | ') && line.length <= (columns ?? 80))).toBe(true);
    }
    // Wide characters take two columns: lines are counted conservatively.
    const { reportId: cjk } = await reported('\u4F60\u597D'.repeat(100));
    const lines = [];
    await moderate(database.app, ['show', cjk], { write: (line) => lines.push(line), columns: 40 });
    const columnsUsed = (line) => [...line].reduce((sum, char) => sum + (char.codePointAt(0) < 0x80 ? 1 : 2), 0);
    expect(lines.filter((line) => line.startsWith('    | ')).every((line) => columnsUsed(line) <= 40)).toBe(true);
  });

  it('assumes a narrow terminal when it is told no usable width', async () => {
    const { reportId } = await reported('a'.repeat(300));
    for (const columns of [undefined, Number.NaN, Infinity, -5]) {
      const out = [];
      await moderate(database.app, ['show', reportId], { write: (line) => out.push(line), columns });
      const member = out.filter((line) => line.startsWith('    | a'));
      expect(member.length).toBeGreaterThan(1);
      expect(member.every((line) => line.length <= 60)).toBe(true);
    }
  });

  it("doesn't start a line with a mark, which would sit on the prefix", async () => {
    const { reportId } = await reported('x'.repeat(33) + 'a\u0301\u0301b');
    const out = [];
    await moderate(database.app, ['show', reportId], { write: (line) => out.push(line), columns: 40 });
    expect(out.filter((line) => line.startsWith('    | ')).every((line) => !/^ {4}\| \p{M}/u.test(line))).toBe(true);
  });
});
