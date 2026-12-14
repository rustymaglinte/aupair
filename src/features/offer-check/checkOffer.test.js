import { describe, expect, it } from 'vitest';
import { checkOffer, UNUSUALLY_HIGH_FACTOR } from './checkOffer';

// Made-up rules: tests must not depend on real (changeable) figures.
const country = {
  statusForFilipinos: 'open',
  pocketMoney: { amount: 500, currency: 'EUR', period: 'month' },
  maxHoursPerWeek: { hours: 30 },
};

describe('checkOffer', () => {
  it('accepts an offer that meets the minimum and the hours limit', () => {
    expect(checkOffer(country, { pocketMoney: 500, hoursPerWeek: 30 })).toEqual({ result: 'ok', issues: [] });
  });

  it('flags pocket money below the minimum, with the shortfall', () => {
    const { result, issues } = checkOffer(country, { pocketMoney: 420, hoursPerWeek: 25 });
    expect(result).toBe('below_minimum');
    expect(issues).toEqual([{ type: 'below_minimum', minimum: 500, offered: 420, shortBy: 80 }]);
  });

  it('flags too many hours, with the excess', () => {
    const { result, issues } = checkOffer(country, { pocketMoney: 600, hoursPerWeek: 38 });
    expect(result).toBe('over_hours');
    expect(issues[0]).toMatchObject({ maxHours: 30, offered: 38, overBy: 8 });
  });

  it('reports every problem, most serious first', () => {
    const { result, issues } = checkOffer(country, { pocketMoney: 300, hoursPerWeek: 40 });
    expect(result).toBe('below_minimum');
    expect(issues.map((i) => i.type)).toEqual(['below_minimum', 'over_hours']);
  });

  it(`warns when pocket money is ${UNUSUALLY_HIGH_FACTOR}x the minimum or more (a scam sign)`, () => {
    expect(checkOffer(country, { pocketMoney: 999, hoursPerWeek: 20 }).result).toBe('ok');
    expect(checkOffer(country, { pocketMoney: 1000, hoursPerWeek: 20 }).result).toBe('unusually_high');
  });

  it('flags countries that are closed to Filipino au pairs before anything else', () => {
    for (const status of ['suspended', 'not_available']) {
      const { result } = checkOffer({ ...country, statusForFilipinos: status }, { pocketMoney: 300, hoursPerWeek: 40 });
      expect(result).toBe('unavailable');
    }
    expect(checkOffer({ ...country, statusForFilipinos: 'restricted' }, { pocketMoney: 500, hoursPerWeek: 30 }).result).toBe('ok');
  });

  it('checks only what it knows', () => {
    const noHours = { ...country, maxHoursPerWeek: null };
    expect(checkOffer(noHours, { pocketMoney: 500, hoursPerWeek: 60 }).result).toBe('ok');
    expect(checkOffer({ statusForFilipinos: 'open' }, { pocketMoney: 1, hoursPerWeek: 99 }).result).toBe('unknown');
  });

  it('skips a check when the offer leaves that field empty', () => {
    expect(checkOffer(country, { pocketMoney: null, hoursPerWeek: 45 }).result).toBe('over_hours');
    expect(checkOffer(country, {}).result).toBe('ok');
  });
});
