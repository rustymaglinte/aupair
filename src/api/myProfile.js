/**
 * The signed-in member's own profile, saved in this browser (demo).
 * A draft is kept while editing; publishing copies it to the public profile,
 * which then shows up in the browse lists next to the sample profiles.
 */
import { mockRequest } from './client';
import { requireUser, sessionUser } from './demoSession';
import { readStored as read, writeStored as write } from '../utils/storage';
import { localDay } from '../utils/dates';

const key = (kind, userId) => `apc-profile-${kind}-${userId}`;

/** { draft, published } for the signed-in member (either may be null). */
export const getMyProfile = (options) => mockRequest(() => {
  const user = requireUser();
  return { draft: read(key('draft', user.id)), published: read(key('published', user.id)) };
}, options);

/**
 * Saves the draft (autosave). Also called while leaving the page, so the write must be
 * started before the first await (a real client: `fetch` with `keepalive: true`).
 * `userId` is whose draft it is: rejects with 409 if someone else has signed in since.
 */
export async function saveDraft(draft, { userId } = {}) {
  const user = requireUser(userId);
  write(key('draft', user.id), { ...draft, updatedAt: new Date().toISOString() });
}

/** Publishes the draft as the member's public profile. */
export const publishProfile = (profile, { userId, ...options } = {}) => mockRequest(() => {
  const user = requireUser(userId);
  const published = {
    ...profile,
    id: `me-${user.id}`,
    isSample: false,
    joined: read(key('published', user.id))?.joined ?? localDay(),
    publishedAt: new Date().toISOString(),
  };
  write(key('published', user.id), published);
  write(key('draft', user.id), { ...profile, updatedAt: new Date().toISOString() });
  return published;
}, options);

/** For src/api/ only: the published profile of whoever is signed in, to merge into browse results. */
export function readPublishedOwnProfile() {
  const user = sessionUser();
  return user ? read(key('published', user.id)) : null;
}
