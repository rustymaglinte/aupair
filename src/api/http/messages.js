/*
 * The server's version of ../messages.js. Different from the demo (docs/API_CONTRACT.md):
 * lists are paged, and sending takes a `clientId` the caller makes once per message.
 */
import { request } from './request.js';
import { queryString } from './query.js';

/** A page of conversations, newest first: { items, total, page, pageSize }. */
export const getConversations = ({ page } = {}, { signal } = {}) => request('GET', `/me/conversations${queryString({ page })}`, { signal });

/**
 * One conversation with up to 50 messages (`before`: the `olderCursor` of the page after),
 * and marks what it shows as read, as opening it in the demo does.
 */
export async function getConversation(id, { userId, before, signal } = {}) {
  const conversation = await request('GET', `/me/conversations/${encodeURIComponent(id)}${queryString({ before })}`, { signal });
  const newest = conversation.messages.at(-1);
  if (newest && conversation.unread && !before) {
    await request('POST', `/me/conversations/${encodeURIComponent(id)}/read`, { body: { upTo: newest.id }, userId, signal });
    return { ...conversation, unread: 0 };
  }
  return conversation;
}

/**
 * Sends a message. Make `clientId` (crypto.randomUUID()) once per message and send it again
 * on a retry: the server keeps one message per id. 403 `cannot_message` when blocked, or the
 * other member can't receive messages.
 */
export const sendMessage = (id, text, { userId, clientId, signal } = {}) =>
  request('POST', `/me/conversations/${encodeURIComponent(id)}/messages`, { body: { text, clientId }, userId, signal });

/** Opens the conversation with the member behind a public profile, starting it if needed. */
export const startConversation = ({ id, role }, { userId, signal } = {}) =>
  request('POST', '/me/conversations', { body: { id, role }, userId, signal });

export const getUnreadCount = ({ signal } = {}) => request('GET', '/me/conversations/unread-count', { signal });
