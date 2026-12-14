/**
 * Approximate exchange rates to Philippine pesos, used only to show "≈ ₱"
 * equivalents next to local pocket money. Update `asOf`, `source` and the
 * rates together. Currencies without a rate simply show no peso amount.
 */
export const exchangeRates = {
  asOf: null,
  source: null,
  rates: {},
};
