import { mockRequest } from './client';

export const getExchangeRates = ({ signal } = {}) =>
  mockRequest(() => import('../data/exchangeRates').then((m) => m.exchangeRates), { signal });
