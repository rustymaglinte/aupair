// The server's version of ../exchangeRates.js.
import { request } from './request.js';

export const getExchangeRates = ({ signal } = {}) => request('GET', '/exchange-rates', { signal });
