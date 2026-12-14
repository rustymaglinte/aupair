import { countries } from '../data/countries';
import { mockRequest } from './client';

/** All destination countries. */
export const getCountries = ({ signal } = {}) => mockRequest(() => countries, { signal });

/** One country by slug; rejects with a 404 ApiError if unknown. */
export const getCountry = (slug, { signal } = {}) =>
  mockRequest(() => countries.find((c) => c.slug === slug), { signal });
