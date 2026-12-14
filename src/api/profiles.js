import { auPairs } from '../data/auPairs';
import { families } from '../data/families';
import { stories } from '../data/stories';
import { exchangeRates } from '../data/exchangeRates';
import { searchAuPairs, searchFamilies, suggestAuPairs, suggestFamilies } from '../features/browse/browse';
import { mockRequest } from './client';
import { getPublishedOwnProfile } from './myProfile';

const withOwn = (list, role) => {
  const own = getPublishedOwnProfile();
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
  mockRequest(() => ({
    aupairs: aupairs.map((id) => auPairs.find((p) => p.id === id)).filter(Boolean),
    families: familyIds.map((id) => families.find((f) => f.id === id)).filter(Boolean),
  }), { signal });

export const getStories = ({ country } = {}, { signal } = {}) =>
  mockRequest(() => stories.filter((s) => !country || s.country === country), { signal });
export const getStory = (id, { signal } = {}) => mockRequest(() => stories.find((s) => s.id === id), { signal });

/** Suggestions for the member's own profile (sample profiles only, never themselves). */
export const getSuggestions = (profile, { signal } = {}) => mockRequest(() => (
  profile?.role === 'family' ? suggestAuPairs(auPairs, profile) : suggestFamilies(families, profile)
), { signal });
