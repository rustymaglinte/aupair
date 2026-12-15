import { auPairs } from '../data/auPairs';
import { families } from '../data/families';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { searchAuPairs, searchFamilies, suggestAuPairs, suggestFamilies } from '@aupair/shared/browse';
import { mockRequest } from './client';
import { readPublishedOwnProfile } from './myProfile';

const withOwn = (list, role) => {
  const own = readPublishedOwnProfile();
  return own?.role === role ? [own, ...list.filter((x) => x.id !== own.id)] : list;
};

/** Au pairs matching URL-style filters (see features/browse). */
export const getAuPairs = (filters, { signal } = {}) => mockRequest(() => searchAuPairs(withOwn(auPairs, 'aupair'), filters), { signal });
export const getAuPair = (id, { signal } = {}) => mockRequest(() => withOwn(auPairs, 'aupair').find((p) => p.id === id), { signal });

export const getFamilies = (filters, { signal } = {}) =>
  mockRequest(() => searchFamilies(withOwn(families, 'family'), filters, exchangeRates.rates), { signal });
export const getFamily = (id, { signal } = {}) => mockRequest(() => withOwn(families, 'family').find((f) => f.id === id), { signal });

/** Profiles by id, in the given order, skipping unknown ids (used by the shortlist). */
export const getProfilesByIds = ({ aupairs = [], families: familyIds = [] }, { signal } = {}) =>
  mockRequest(() => {
    const pick = (list, ids) => ids.map((id) => list.find((x) => x.id === id)).filter(Boolean);
    return { aupairs: pick(withOwn(auPairs, 'aupair'), aupairs), families: pick(withOwn(families, 'family'), familyIds) };
  }, { signal });

/** Suggestions for the member's own profile (sample profiles only, never themselves). */
export const getSuggestions = (profile, { signal } = {}) => mockRequest(() => (
  profile?.role === 'family' ? suggestAuPairs(auPairs, profile) : suggestFamilies(families, profile)
), { signal });

// Stories live in ./stories.js; re-exported so existing imports keep working.
export { getStories, getStory } from './stories';
