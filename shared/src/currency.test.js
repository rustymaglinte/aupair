import { describe, expect, it } from 'vitest';
import { formatApproxPhp, formatDate, formatMoney, formatMonth, toPhp } from './currency.js';

const rates = { EUR: 60, NOK: 5 };

describe('toPhp', () => {
  it('converts with the given rate', () => {
    expect(toPhp(500, 'EUR', rates)).toBe(30000);
    expect(toPhp(7000, 'NOK', rates)).toBe(35000);
  });

  it('passes pesos through and returns null when it cannot convert', () => {
    expect(toPhp(1000, 'PHP', rates)).toBe(1000);
    expect(toPhp(100, 'CHF', rates)).toBeNull();
    expect(toPhp(null, 'EUR', rates)).toBeNull();
  });
});

describe('formatting', () => {
  it('formats money with the currency', () => {
    expect(formatMoney(500, 'EUR')).toMatch(/€\s?500/);
    expect(formatMoney(7000, 'NOK')).toMatch(/7,000/);
  });

  it('never rounds amounts that have cents', () => {
    expect(formatMoney(195.75, 'USD')).toMatch(/\$195\.75/);
    expect(formatMoney(551.1, 'EUR')).toMatch(/551\.10/);
    expect(formatMoney(450, 'EUR')).not.toMatch(/\./);
  });

  it('formats ISO dates for each language', () => {
    expect(formatDate('2026-12-14', 'en')).toMatch(/14 December 2026|December 14, 2026/);
    expect(formatDate('2026-12-14', 'fil')).toMatch(/2026/);
    expect(formatDate(null)).toBe('');
  });

  it('formats year-month values', () => {
    expect(formatMonth('2027-03', 'en')).toMatch(/March 2027/);
    expect(formatMonth('')).toBe('');
  });

  it('rounds approximate pesos to the nearest hundred', () => {
    expect(formatApproxPhp(30049)).toMatch(/₱\s?30,000/);
    expect(formatApproxPhp(30051)).toMatch(/₱\s?30,100/);
  });

  it('returns an empty string for missing amounts', () => {
    expect(formatMoney(null, 'EUR')).toBe('');
    expect(formatApproxPhp(null)).toBe('');
  });
});
