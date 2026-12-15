import { localDay } from './dates.js';

// Money helpers. Exchange rates live in shared/src/exchangeRates.js and are
// approximate: amounts in pesos are always shown with "≈".

const LOCALES = { en: 'en-PH', fil: 'fil-PH' };

/** Converts an amount to Philippine pesos, or null if the currency has no rate. */
export function toPhp(amount, currency, rates) {
  if (amount == null || !currency) return null;
  if (currency === 'PHP') return amount;
  const rate = rates?.[currency];
  return rate ? amount * rate : null;
}

/**
 * Formats money for the given UI language, e.g. "€500" or "$195.75".
 * Whole amounts show no decimals; amounts with cents show them exactly,
 * because legal minimums must not be rounded.
 */
export function formatMoney(amount, currency, lang = 'en') {
  if (amount == null) return '';
  const hasCents = Math.round(amount * 100) % 100 !== 0;
  return new Intl.NumberFormat(LOCALES[lang] ?? LOCALES.en, {
    style: 'currency',
    currency,
    currencyDisplay: 'symbol',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(amount);
}

/** Formats an ISO date (2026-12-14) as a readable date in the UI language. */
export function formatDate(iso, lang = 'en') {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALES[lang] ?? LOCALES.en, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/** Formats a moment (2026-12-14T23:30:00Z) as the date it was for the viewer. */
export function formatTimestampDate(moment, lang = 'en') {
  return moment ? formatDate(localDay(moment), lang) : '';
}

/** Pesos rounded to the nearest hundred, since the rate is only approximate. */
export function formatApproxPhp(amount, lang = 'en') {
  if (amount == null) return '';
  return formatMoney(Math.round(amount / 100) * 100, 'PHP', lang);
}

/** Formats a 'YYYY-MM' month, e.g. "March 2027". */
export function formatMonth(yearMonth, lang = 'en') {
  if (!yearMonth) return '';
  const date = new Date(`${yearMonth}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return yearMonth;
  return new Intl.DateTimeFormat(LOCALES[lang] ?? LOCALES.en, { month: 'long', year: 'numeric' }).format(date);
}
