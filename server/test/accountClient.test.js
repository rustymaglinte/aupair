// The browser's account and contact clients against the real server, so they can't drift apart.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import * as account from '../../src/api/http/account.js';
import { sendContact } from '../../src/api/http/contact.js';
import { getMyProfile, unpublishProfile } from '../../src/api/http/myProfile.js';
import { CONTACT_EMAIL, fetchThrough, member, startAuthApp } from './authHarness.js';
import { publishedMember } from './messagesHarness.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let app;
let browser;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  app = await startAuthApp(database);
});
afterAll(async () => {
  await app?.close();
  await database?.drop();
});
beforeEach(() => {
  browser = app.browser();
  vi.stubGlobal('fetch', fetchThrough(() => browser, globalThis.fetch));
});
afterEach(() => vi.unstubAllGlobals());

describe('the account clients', () => {
  it('change the password, export, and say which password was wrong', async () => {
    const maria = await member(app);
    browser = maria.browser;
    const options = { userId: maria.user.id };
    await expect(account.exportData({ password: 'wrong-password' }, options)).rejects.toMatchObject({ status: 403 });
    const user = await account.changePassword({ password: maria.password, newPassword: 'tamarind77' }, options);
    expect(user).toMatchObject({ id: maria.user.id });
    const data = await account.exportData({ password: 'tamarind77' }, options);
    expect(data.account).toMatchObject({ id: maria.user.id, email: maria.email });
  });

  it('change the email with the link', async () => {
    const maria = await member(app);
    browser = maria.browser;
    const newEmail = `client${Date.now()}@example.com`;
    expect(await account.requestEmailChange({ password: maria.password, newEmail }, { userId: maria.user.id })).toEqual({ status: 'check_email' });
    browser = app.browser();
    await expect(account.confirmEmailChange({ token: 'bad-token', password: maria.password })).rejects.toMatchObject({ status: 400 });
    expect(await account.confirmEmailChange({ token: await app.tokenFor(newEmail), password: maria.password })).toBeUndefined();
  });

  it('unpublish the profile and delete the account', async () => {
    const maria = await publishedMember(app, 'aupair');
    browser = maria.browser;
    expect(await unpublishProfile({ userId: maria.user.id })).toBeUndefined();
    expect((await getMyProfile()).published).toBeNull();
    expect(await account.deleteAccount({ password: maria.password }, { userId: maria.user.id })).toBeUndefined();
    expect((await maria.browser.get('/auth/me')).body).toBeNull();
  });

  it('send the contact form', async () => {
    const message = 'Hello, how does the matching work for families in Denmark?';
    expect(await sendContact({ name: 'Lorna B', email: 'lorna@example.com', topic: 'family', message })).toBeUndefined();
    expect((await app.emailsTo(CONTACT_EMAIL)).at(-1).text).toContain(message);
  });
});
