// Destination countries and their rules.
import { request } from './request.js';

/** All destination countries. */
export const getCountries = ({ signal } = {}) => request('GET', '/countries', { signal });

/** One country by slug; rejects with a 404 ApiError if unknown. */
export const getCountry = (slug, { signal } = {}) => request('GET', `/countries/${encodeURIComponent(slug)}`, { signal });
