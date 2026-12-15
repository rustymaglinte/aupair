/*
 * The server's version of ../profiles.js. Different from the demo (docs/API_CONTRACT.md):
 * lists resolve { items, total, page, pageSize }, and suggestions come from the member's
 * stored profile, so getSuggestions takes none.
 */
import { request } from './request.js';
import { queryString } from './query.js';

/** One page of au pairs matching URL-style filters, plus `page` and `pageSize`. */
export const getAuPairs = (filters = {}, { signal } = {}) => request('GET', `/au-pairs${queryString(filters)}`, { signal });
export const getAuPair = (id, { signal } = {}) => request('GET', `/au-pairs/${encodeURIComponent(id)}`, { signal });

/** Filtering by `kids` needs a session: 401 `sign_in_required` otherwise. */
export const getFamilies = (filters = {}, { signal } = {}) => request('GET', `/families${queryString(filters)}`, { signal });
export const getFamily = (id, { signal } = {}) => request('GET', `/families/${encodeURIComponent(id)}`, { signal });

/** Profiles by id, in the given order, skipping unknown ids (used by the shortlist). At most 100 of each. */
export const getProfilesByIds = ({ aupairs = [], families = [] }, { signal } = {}) =>
  request('POST', '/profiles/lookup', { body: { aupairs, families }, signal });

/** Up to 3 profiles of the other role, for the signed-in member's saved profile. */
export const getSuggestions = ({ signal } = {}) => request('GET', '/me/suggestions', { signal });
