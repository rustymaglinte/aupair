// The browser's messages and safety clients against the real server, so they can't drift apart.
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import * as messages from '../../src/api/http/messages.js';
import * as safety from '../../src/api/http/safety.js';
import { fetchThrough, startAuthApp } from './authHarness.js';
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

describe('the messages clients', () => {
  it('start, send, read, block, report and list', async () => {
    const maria = await publishedMember(app, 'aupair', { firstName: 'Maria', lastName: 'Cruz' });
    const family = await publishedMember(app, 'family', { lastName: 'Berg' });

    browser = family.browser;
    const opened = await messages.startConversation({ id: maria.profileId, role: 'aupair' }, { userId: family.user.id });
    expect(opened).toMatchObject({ with: { id: maria.profileId, name: 'Maria C.', role: 'aupair' }, canSend: true, messages: [] });
    const clientId = randomUUID();
    const sent = await messages.sendMessage(opened.id, 'Please pay the fee by GCash', { userId: family.user.id, clientId });
    expect(sent).toMatchObject({ from: 'me', text: 'Please pay the fee by GCash', risks: ['money'] });
    expect(await messages.sendMessage(opened.id, 'retry', { userId: family.user.id, clientId })).toEqual(sent);

    browser = maria.browser;
    expect(await messages.getUnreadCount()).toBe(1);
    const page = await messages.getConversations();
    expect(page).toMatchObject({ total: 1, page: 1, items: [{ id: opened.id, unread: 1, risks: ['money'] }] });
    const thread = await messages.getConversation(opened.id, { userId: maria.user.id });
    expect(thread).toMatchObject({ unread: 0, messages: [{ from: 'them', text: 'Please pay the fee by GCash' }] });
    expect(await messages.getUnreadCount()).toBe(0);

    expect(await safety.reportConversation(opened.id, { reason: 'money', details: 'Asked for a fee' }, { userId: maria.user.id })).toBeUndefined();
    expect(await safety.blockConversation(opened.id, { userId: maria.user.id })).toBeUndefined();
    expect(await safety.getBlocks()).toEqual([{ conversationId: opened.id, name: 'The Berg family', at: expect.any(String) }]);

    browser = family.browser;
    await expect(messages.sendMessage(opened.id, 'Hello?', { userId: family.user.id, clientId: randomUUID() }))
      .rejects.toMatchObject({ status: 403, code: 'cannot_message' });

    browser = maria.browser;
    await safety.unblockConversation(opened.id, { userId: maria.user.id });
    expect(await safety.getBlocks()).toEqual([]);
    await expect(messages.getConversation(randomUUID(), { userId: maria.user.id })).rejects.toMatchObject({ status: 404 });
  });

  it('page back through a long thread with the cursor', async () => {
    const maria = await publishedMember(app, 'aupair');
    const family = await publishedMember(app, 'family');
    browser = family.browser;
    const { id } = await messages.startConversation({ id: maria.profileId, role: 'aupair' }, { userId: family.user.id });
    // Directly: sending this many would run into the limit of 30 a minute.
    for (let i = 1; i <= 55; i += 1) {
      await database.app.insertInto('message').values({ conversation_id: id, sender_id: family.user.id, client_id: randomUUID(), body: `message ${i}` }).execute();
    }
    await database.app.updateTable('conversation').set({ last_message_at: new Date() }).where('id', '=', id).execute();
    const latest = await messages.getConversation(id, { userId: family.user.id });
    expect(latest.messages).toHaveLength(50);
    expect(latest.messages[0].text).toBe('message 6');
    const older = await messages.getConversation(id, { userId: family.user.id, before: latest.olderCursor });
    expect(older.messages.map((m) => m.text)).toEqual(['message 1', 'message 2', 'message 3', 'message 4', 'message 5']);
    expect(older).not.toHaveProperty('olderCursor');
  }, 30000);
});
