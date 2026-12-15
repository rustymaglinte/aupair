/**
 * The signed-in member's own profile, saved in this browser (demo).
 * A draft is kept while editing; publishing copies it to the public profile,
 * which then shows up in the browse lists next to the sample profiles.
 */
import { getCurrentUser } from './auth';
import { ApiError, mockRequest } from './client';
import { localDay } from '../utils/dates';

const key = (kind, userId) => `apc-profile-${kind}-${userId}`;
const read = (k) => {
  try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not critical */ }
};
const requireUser = () => {
  const user = getCurrentUser();
  if (!user) throw new ApiError('Not signed in', 401);
  return user;
};

/** { draft, published } for the signed-in member (either may be null). */
export const getMyProfile = (options) => mockRequest(() => {
  const user = requireUser();
  return { draft: read(key('draft', user.id)), published: read(key('published', user.id)) };
}, options);

/** Saves the draft immediately (autosave), without the fake network delay. */
export function saveDraftNow(draft) {
  const user = getCurrentUser();
  if (user) write(key('draft', user.id), { ...draft, updatedAt: new Date().toISOString() });
}

/** Publishes the draft as the member's public profile. */
export const publishProfile = (profile, options) => mockRequest(() => {
  const user = requireUser();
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

/** The published profile of whoever is signed in, for merging into browse results. */
export function getPublishedOwnProfile() {
  const user = getCurrentUser();
  return user ? read(key('published', user.id)) : null;
}
