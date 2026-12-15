import { describe, expect, it } from 'vitest';
import { register } from './auth';
import { getConversation, getConversations, getUnreadCount, sendMessage, startConversation } from './messages';

const signUp = (role) => register({ role, firstName: 'A', lastName: 'B', email: `${role}@example.com`, password: 'x' });

describe('messages', () => {
  it('requires a signed-in member', async () => {
    await expect(getConversations()).rejects.toMatchObject({ status: 401 });
    await expect(getUnreadCount()).rejects.toMatchObject({ status: 401 });
  });

  it('starts au pairs with two sample conversations, newest first, including a suspicious one', async () => {
    await signUp('aupair');
    const list = await getConversations();
    expect(list.map((c) => c.id)).toEqual(['c-jensen', 'c-recruiter']);
    expect(await getUnreadCount()).toBe(2);
  });

  it('marks a conversation read when opened and keeps sent messages', async () => {
    await signUp('family');
    expect(await getUnreadCount()).toBe(1);
    const convo = await getConversation('c-jasmine');
    expect(convo.unread).toBe(0);
    expect(await getUnreadCount()).toBe(0);

    await sendMessage('c-jasmine', '  Yes, it is!  ');
    const updated = await getConversation('c-jasmine');
    expect(updated.messages.at(-1)).toMatchObject({ from: 'me', text: 'Yes, it is!' });
    expect((await getConversations())[0].id).toBe('c-jasmine');
  });

  it("never sends from another member's account", async () => {
    const first = await signUp('family');
    await signUp('aupair');
    await expect(sendMessage('c-jensen', 'private', { userId: first.id })).rejects.toMatchObject({ status: 409 });
  });

  it('404s for unknown conversations', async () => {
    await signUp('family');
    expect(await getConversation('nope').catch((e) => e.status)).toBe(404);
    await expect(sendMessage('nope', 'hi')).rejects.toMatchObject({ status: 404 });
  });

  it('starts a conversation with a member once, and reuses an existing one', async () => {
    await signUp('family');
    const started = await startConversation({ id: 'ap-002', role: 'aupair' });
    expect(started).toMatchObject({ with: { id: 'ap-002', role: 'aupair', name: 'Joy R.' }, messages: [] });
    expect((await startConversation({ id: 'ap-002', role: 'aupair' })).id).toBe(started.id);
    expect((await startConversation({ id: 'ap-001', role: 'aupair' })).id).toBe('c-maria');
    expect((await getConversations())[0].id).toBe(started.id);
  });

  it('refuses conversations with yourself, with nobody, or when signed out', async () => {
    await expect(startConversation({ id: 'ap-002', role: 'aupair' })).rejects.toMatchObject({ status: 401 });
    const user = await signUp('aupair');
    localStorage.setItem(`apc-profile-published-${user.id}`, JSON.stringify({ id: `me-${user.id}`, role: 'aupair' }));
    await expect(startConversation({ id: `me-${user.id}`, role: 'aupair' })).rejects.toMatchObject({ status: 400 });
    await expect(startConversation({ id: 'nobody', role: 'family' })).rejects.toMatchObject({ status: 404 });
  });
});
