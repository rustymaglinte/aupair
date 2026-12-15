// Exchange rates to pesos, for showing offers in PHP.
import { request } from './request.js';

export const getExchangeRates = ({ signal } = {}) => request('GET', '/exchange-rates', { signal });
