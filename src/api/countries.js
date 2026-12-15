import { mockRequest } from './client';

// Loaded on first request, so the data isn't in the main bundle.
const loadCountries = () => import('@aupair/shared/countries').then((m) => m.countries);

/** All destination countries. */
export const getCountries = ({ signal } = {}) => mockRequest(loadCountries, { signal });

/** One country by slug; rejects with a 404 ApiError if unknown. */
export const getCountry = (slug, { signal } = {}) =>
  mockRequest(() => loadCountries().then((list) => list.find((c) => c.slug === slug)), { signal });
