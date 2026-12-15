// The server's version of ../countries.js and ../exchangeRates.js.
import { request } from './request.js';

/** All destination countries. */
export const getCountries = ({ signal } = {}) => request('GET', '/countries', { signal });

/** One country by slug; rejects with a 404 ApiError if unknown. */
export const getCountry = (slug, { signal } = {}) => request('GET', `/countries/${encodeURIComponent(slug)}`, { signal });
