// Block and report, on the server. The demo only explained that these were coming.
import { request } from './request.js';

const path = (id, action) => `/me/conversations/${encodeURIComponent(id)}/${action}`;

/** Stops both members writing to each other, without telling the other why. Idempotent. */
export const blockConversation = (id, { userId, signal } = {}) => request('PUT', path(id, 'block'), { userId, signal });
export const unblockConversation = (id, { userId, signal } = {}) => request('DELETE', path(id, 'block'), { userId, signal });

/** Whom the member has blocked: [{ conversationId, name, at }]. */
export const getBlocks = ({ signal } = {}) => request('GET', '/me/blocks', { signal });

/**
 * Reports the other member of a conversation. `reason`: money, documents, offPlatform,
 * harassment, fake or other. It doesn't block: offer both. Nothing comes back about it.
 */
export const reportConversation = (id, { reason, details }, { userId, signal } = {}) =>
  request('POST', path(id, 'report'), { body: { reason, ...(details && { details }) }, userId, signal });
