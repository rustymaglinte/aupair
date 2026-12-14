import { exchangeRates } from '../data/exchangeRates';
import { mockRequest } from './client';

export const getExchangeRates = ({ signal } = {}) => mockRequest(() => exchangeRates, { signal });
