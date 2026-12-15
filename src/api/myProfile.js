// The member's own profile: the draft and the published version.
import { request } from './request.js';

/** { draft, published } for the signed-in member (either may be null). 401 if signed out. */
export const getMyProfile = ({ signal } = {}) => request('GET', '/me/profile', { signal });

// Saves from this page load carry one editor id and a rising number, so the server can drop
// one that arrives after a newer one.
const editor = { id: globalThis.crypto.randomUUID(), seq: 0 };

/**
 * Saves the draft (autosave). Also called while the page is closing, so the request starts
 * before anything is awaited, with `keepalive`. Resolves { persisted: true }.
 * `userId` is whose draft it is: 409 if someone else has signed in since.
 */
export function saveDraft(draft, { userId, keepalive = false } = {}) {
  editor.seq += 1;
  return request('PUT', '/me/profile/draft', { body: { draft, editor: { ...editor } }, userId, keepalive });
}

/** Publishes the member's profile. 400 with `fields` naming what is wrong. Never touches the draft. */
export const publishProfile = (profile, { userId, signal } = {}) =>
  request('POST', '/me/profile/publish', { body: profile, userId, signal });

/** Takes the published profile down; the draft stays. Publishing again gives it a new public id. */
export const unpublishProfile = ({ userId, signal } = {}) => request('DELETE', '/me/profile', { userId, signal });
