import { describe, expect, it } from 'vitest';
import { amountOn, isVerified, openChanges, pocketMoneyRule } from './countryRules.js';

describe('isVerified', () => {
  it('needs both a date and the sign-off', () => {
    expect(isVerified({ lastVerified: '2026-12-15', needsVerification: false })).toBe(true);
    expect(isVerified({ lastVerified: '2026-12-15', needsVerification: true })).toBe(false);
    expect(isVerified({ lastVerified: '2026-12-15' })).toBe(false);
    expect(isVerified({ lastVerified: null, needsVerification: false })).toBe(false);
  });
});

describe('minimums', () => {
  const rule = { amount: 100, changes: [{ from: '2027-01-01', amount: 110 }, { from: '2028-01-01', amount: null }] };

  it('switches on the day a change takes effect', () => {
    expect(amountOn(rule, '2026-12-31')).toBe(100);
    expect(amountOn(rule, '2027-01-01')).toBe(110);
    expect(amountOn(rule, '2028-06-01')).toBe(110);
  });

  it('keeps showing a change until its amount is known', () => {
    expect(openChanges(rule, '2026-12-31')).toHaveLength(2);
    expect(openChanges(rule, '2028-06-01')).toEqual([{ from: '2028-01-01', amount: null }]);
  });

  it('lets a region override only what differs', () => {
    const country = { pocketMoney: { amount: 450, currency: 'EUR' }, regions: [{ id: 'w', pocketMoney: { amount: 750 } }] };
    expect(pocketMoneyRule(country, 'w')).toEqual({ amount: 750, currency: 'EUR' });
  });
});
