import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkOffer, UNUSUALLY_HIGH_FACTOR } from './checkOffer.js';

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
    expect(checkOffer(noHours, { pocketMoney: 500, hoursPerWeek: 60 }).issues).toEqual([{ type: 'unconfirmed', reason: 'no_hours_rule' }]);
    const noPay = { ...country, pocketMoney: null };
    expect(checkOffer(noPay, { pocketMoney: 500, hoursPerWeek: 20 }).issues).toEqual([{ type: 'unconfirmed', reason: 'no_pay_rule' }]);
    expect(checkOffer({ statusForFilipinos: 'open' }, { pocketMoney: 1, hoursPerWeek: 99 }).result).toBe('unknown');
  });

  it('still reports problems in a half-filled offer', () => {
    expect(checkOffer(country, { pocketMoney: null, hoursPerWeek: 45 }).result).toBe('over_hours');
    expect(checkOffer(country, { pocketMoney: 100 }).result).toBe('below_minimum');
  });

  it.each([
    ['nothing', {}],
    ['only pay', { pocketMoney: 500 }],
    ['only hours', { hoursPerWeek: 20 }],
    ['zero hours', { pocketMoney: 500, hoursPerWeek: 0 }],
    ['negative pay', { pocketMoney: -5, hoursPerWeek: 20 }],
    ['not a number', { pocketMoney: NaN, hoursPerWeek: 20 }],
  ])('never approves an offer with %s', (_, offer) => {
    expect(checkOffer(country, offer).result).toBe('incomplete');
  });

  it('refuses to compare a different currency or period', () => {
    const offer = { pocketMoney: 5500, hoursPerWeek: 20 };
    expect(checkOffer(country, { ...offer, currency: 'DKK' }).result).toBe('currency_mismatch');
    expect(checkOffer(country, { ...offer, period: 'week' }).result).toBe('currency_mismatch');
  });

  describe('regions', () => {
    const regional = {
      ...country,
      regions: [
        { id: 'low' },
        { id: 'high', pocketMoney: { amount: 750 } },
        { id: 'rising', pocketMoney: { announced: { amount: 1100 } } },
        { id: 'unclear', pocketMoney: { mayBeHigher: true } },
      ],
    };
    const check = (pocketMoney, area) => checkOffer(regional, { pocketMoney, hoursPerWeek: 20, area });

    it("uses the region's own minimum", () => {
      expect(check(500, 'low').result).toBe('ok');
      expect(check(500, 'high').issues).toEqual([{ type: 'below_minimum', minimum: 750, offered: 500, shortBy: 250 }]);
      expect(check(750, 'high').result).toBe('ok');
    });

    it('asks for the region unless the offer is too low everywhere', () => {
      expect(check(600).result).toBe('needs_region');
      expect(check(600, 'atlantis').result).toBe('needs_region');
      expect(check(499).result).toBe('below_minimum');
    });

    it("doesn't confirm where a higher minimum may apply", () => {
      expect(check(600, 'unclear').issues).toEqual([{ type: 'unconfirmed', reason: 'local_rules' }]);
      expect(check(600, 'rising').issues).toEqual([{ type: 'unconfirmed', reason: 'rise_announced', announced: 1100 }]);
    });

    it('accepts an announced rise without calling it suspiciously high', () => {
      expect(check(1100, 'rising').result).toBe('ok');
    });
  });

  describe('dated changes', () => {
    const changing = (amount) => ({ ...country, pocketMoney: { ...country.pocketMoney, changes: [{ from: '2027-01-01', amount }] } });
    const offer = { pocketMoney: 500, hoursPerWeek: 20 };

    it('requires a rise that takes effect during the stay', () => {
      expect(checkOffer(changing(550), { ...offer, today: '2026-12-15' }).issues).toEqual([
        { type: 'below_minimum', minimum: 550, offered: 500, shortBy: 50, from: '2027-01-01' },
      ]);
      expect(checkOffer(changing(550), { ...offer, today: '2027-02-01' }).issues).toEqual([
        { type: 'below_minimum', minimum: 550, offered: 500, shortBy: 50 },
      ]);
    });

    it('ignores a rise after the stay ends', () => {
      expect(checkOffer(changing(550), { ...offer, today: '2026-03-01', durationMonths: 6 }).result).toBe('ok');
    });

    it("doesn't confirm against a rate that isn't published", () => {
      for (const today of ['2026-12-15', '2027-06-01']) {
        expect(checkOffer(changing(null), { ...offer, today }).issues).toEqual([{ type: 'unconfirmed', reason: 'rate_pending' }]);
      }
    });
  });

  describe('length of stay', () => {
    const limited = { ...country, contractDuration: { maxMonths: 12 } };
    const offer = { pocketMoney: 500, hoursPerWeek: 20 };

    it.each([-12, 0, 0.5, NaN])('never approves a stay of %s months', (durationMonths) => {
      expect(checkOffer(limited, { ...offer, durationMonths }).result).toBe('incomplete');
    });

    it.each([13, 24, 100000])('flags a stay of %s months where 12 is the limit', (durationMonths) => {
      expect(checkOffer(limited, { ...offer, durationMonths }).result).toBe('over_duration');
    });
  });

  it('says when an offer is already illegal today, not only after a rise', () => {
    const rising = { ...country, pocketMoney: { ...country.pocketMoney, changes: [{ from: '2027-01-01', amount: 550 }] } };
    expect(checkOffer(rising, { pocketMoney: 400, hoursPerWeek: 20, today: '2026-12-15' }).issues[0]).toMatchObject({ minimum: 550, current: 500 });
  });

  it("doesn't confirm a stay that starts after the figures expire", () => {
    const dated = { ...country, pocketMoney: { ...country.pocketMoney, knownUntil: '2027-12-31' } };
    const offer = { pocketMoney: 500, hoursPerWeek: 20, today: '2026-12-15' };
    expect(checkOffer(dated, { ...offer, startDate: '2027-06' }).result).toBe('ok');
    expect(checkOffer(dated, { ...offer, startDate: '2028-06' }).result).toBe('unconfirmed');
    expect(checkOffer(dated, { ...offer, today: '2028-01-02' }).result).toBe('unconfirmed');
  });

  it('allows for much higher local minimums before warning of a scam', () => {
    const local = { ...country, pocketMoney: { ...country.pocketMoney, mayBeHigher: true } };
    expect(checkOffer(local, { pocketMoney: 1400, hoursPerWeek: 20 }).result).toBe('unconfirmed');
    expect(checkOffer(local, { pocketMoney: 2000, hoursPerWeek: 20 }).result).toBe('unusually_high');
  });
});

describe("checkOffer on the destination's day", () => {
  afterEach(() => { vi.useRealTimers(); });
  const denmark = {
    statusForFilipinos: 'open',
    timeZone: 'Europe/Copenhagen',
    pocketMoney: { amount: 500, currency: 'EUR', period: 'month', changes: [{ from: '2027-01-01', amount: 600 }] },
    maxHoursPerWeek: { hours: 30 },
  };
  const offer = { pocketMoney: 550, hoursPerWeek: 30 };

  it('applies a new rate from midnight there, whatever the viewer\'s clock says', () => {
    // 23:30 in Copenhagen on 31 December: the rise is still ahead.
    vi.useFakeTimers({ now: new Date('2026-12-31T22:30:00Z') });
    expect(checkOffer(denmark, offer).issues[0]).toMatchObject({ type: 'below_minimum', minimum: 600, from: '2027-01-01' });
    // 00:30 there on 1 January, though still 31 December in New York: already in force.
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
    const after = checkOffer(denmark, offer).issues[0];
    expect(after).toMatchObject({ type: 'below_minimum', minimum: 600 });
    expect(after).not.toHaveProperty('from');
  });
});
