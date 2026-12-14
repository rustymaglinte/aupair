// Money helpers. Exchange rates live in src/data/exchangeRates.js and are
// approximate: amounts in pesos are always shown with "≈".

const LOCALES = { en: 'en-PH', fil: 'fil-PH' };

/** Converts an amount to Philippine pesos, or null if the currency has no rate. */
export function toPhp(amount, currency, rates) {
  if (amount == null || !currency) return null;
  if (currency === 'PHP') return amount;
  const rate = rates?.[currency];
  return rate ? amount * rate : null;
}

/** Formats money for the given UI language, e.g. "€500" or "NOK 7,000". */
export function formatMoney(amount, currency, lang = 'en', { maximumFractionDigits = 0 } = {}) {
  if (amount == null) return '';
  return new Intl.NumberFormat(LOCALES[lang] ?? LOCALES.en, {
    style: 'currency',
    currency,
    currencyDisplay: 'symbol',
    maximumFractionDigits,
  }).format(amount);
}

/** Pesos rounded to the nearest hundred, since the rate is only approximate. */
export function formatApproxPhp(amount, lang = 'en') {
  if (amount == null) return '';
  return formatMoney(Math.round(amount / 100) * 100, 'PHP', lang);
}
