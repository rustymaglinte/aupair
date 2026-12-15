import { mockRequest } from './client';

export const getExchangeRates = ({ signal } = {}) =>
  mockRequest(() => import('@aupair/shared/exchangeRates').then((m) => m.exchangeRates), { signal });
