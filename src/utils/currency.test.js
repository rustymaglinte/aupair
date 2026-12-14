import { describe, expect, it } from 'vitest';
import { formatApproxPhp, formatMoney, toPhp } from './currency';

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

  it('rounds approximate pesos to the nearest hundred', () => {
    expect(formatApproxPhp(30049)).toMatch(/₱\s?30,000/);
    expect(formatApproxPhp(30051)).toMatch(/₱\s?30,100/);
  });

  it('returns an empty string for missing amounts', () => {
    expect(formatMoney(null, 'EUR')).toBe('');
    expect(formatApproxPhp(null)).toBe('');
  });
});
