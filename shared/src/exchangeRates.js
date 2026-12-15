/**
 * Approximate exchange rates to Philippine pesos, used only to show "≈ ₱"
 * next to local pocket money. Update `asOf`, `source` and the rates together.
 *
 * Source: Bangko Sentral ng Pilipinas, Reference Exchange Rate Bulletin of
 * 14 December 2026 ("Phil. peso equivalent" column). BSP doesn't publish ISK;
 * it is derived from BSP's EUR rate and the ECB EUR/ISK reference rate.
 */
export const exchangeRates = {
  asOf: '2026-12-14',
  source: 'https://www.bsp.gov.ph/SitePages/Statistics/ExchangeRate.aspx',
  rates: {
    EUR: 69.1955,
    USD: 64.159,
    GBP: 82.887,
    CHF: 74.3528,
    NOK: 6.4516,
    DKK: 9.2579,
    SEK: 6.1507,
    ISK: 0.506,
  },
};
