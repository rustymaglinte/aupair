import { describe, expect, it } from 'vitest';
import { kidGroup, monthlyPhp, searchAuPairs, searchFamilies, suggestAuPairs, suggestFamilies } from './browse.js';

// Tiny made-up lists so tests don't depend on the sample data.
const aupairs = [
  { id: 'a', age: 21, region: 'luzon', languages: ['tl', 'en'], experienceYears: 1, ageGroups: ['toddler'], preferredCountries: ['sweden'], availableFrom: '2027-06', joined: '2026-12-01' },
  { id: 'b', age: 25, region: 'visayas', languages: ['ceb', 'en'], experienceYears: 4, ageGroups: ['baby', 'toddler'], preferredCountries: ['denmark', 'sweden'], availableFrom: '2027-02', joined: '2026-11-01' },
  { id: 'c', age: 28, region: 'mindanao', languages: ['ceb', 'tl'], experienceYears: 6, ageGroups: ['school'], preferredCountries: ['denmark'], availableFrom: '2027-04', joined: '2026-12-10' },
];
const families = [
  { id: 'x', country: 'denmark', childrenAges: [0, 3], startDate: '2027-07', joined: '2026-12-01', pocketMoney: { amount: 5250, currency: 'DKK', period: 'month' } },
  { id: 'y', country: 'sweden', childrenAges: [9], startDate: '2027-02', joined: '2026-12-05', pocketMoney: { amount: 6000, currency: 'SEK', period: 'month' } },
  { id: 'z', country: 'united-states', childrenAges: [14], startDate: '2027-01', joined: '2026-11-20', pocketMoney: { amount: 200, currency: 'USD', period: 'week' } },
];
const rates = { DKK: 9, SEK: 6, USD: 60 };
const ids = (list) => list.map((x) => x.id);

describe('searchAuPairs', () => {
  it('returns everyone, newest first, with no filters', () => {
    expect(ids(searchAuPairs(aupairs))).toEqual(['c', 'a', 'b']);
  });

  it('combines filters', () => {
    expect(ids(searchAuPairs(aupairs, { country: 'sweden', language: 'ceb' }))).toEqual(['b']);
    expect(ids(searchAuPairs(aupairs, { region: 'luzon' }))).toEqual(['a']);
    expect(ids(searchAuPairs(aupairs, { age: '23-26' }))).toEqual(['b']);
    expect(ids(searchAuPairs(aupairs, { experience: '3', kids: 'school' }))).toEqual(['c']);
    expect(ids(searchAuPairs(aupairs, { available: '2027-04' }))).toEqual(['c', 'b']);
  });

  it('sorts by availability or experience, and ignores unknown values', () => {
    expect(ids(searchAuPairs(aupairs, { sort: 'available' }))).toEqual(['b', 'c', 'a']);
    expect(ids(searchAuPairs(aupairs, { sort: 'experience' }))).toEqual(['c', 'b', 'a']);
    expect(ids(searchAuPairs(aupairs, { sort: 'nonsense', age: 'nonsense' }))).toEqual(['c', 'a', 'b']);
  });
});

describe('searchFamilies', () => {
  it('filters by country, children and start date', () => {
    expect(ids(searchFamilies(families, { country: 'sweden' }))).toEqual(['y']);
    expect(ids(searchFamilies(families, { kids: 'baby' }))).toEqual(['x']);
    expect(ids(searchFamilies(families, { kids: 'teen' }))).toEqual(['z']);
    expect(ids(searchFamilies(families, { start: '2027-02' }))).toEqual(['y', 'z']);
  });

  it('sorts by start date or by monthly pocket money in pesos', () => {
    expect(ids(searchFamilies(families, { sort: 'start' }))).toEqual(['z', 'y', 'x']);
    // x: 5250×9=47,250 · y: 6000×6=36,000 · z: 200×52/12×60=52,000
    expect(ids(searchFamilies(families, { sort: 'pocketMoney' }, rates))).toEqual(['z', 'x', 'y']);
  });
});

describe('helpers', () => {
  it('groups children by age', () => {
    expect([0, 1, 2, 4, 5, 12, 13].map(kidGroup)).toEqual(['baby', 'baby', 'toddler', 'toddler', 'school', 'school', 'teen']);
  });

  it('converts weekly pocket money to a monthly peso amount', () => {
    expect(monthlyPhp({ amount: 120, currency: 'USD', period: 'week' }, rates)).toBe(31200);
    expect(monthlyPhp(null, rates)).toBeNull();
  });
});

describe('suggestions', () => {
  it('suggests families in the au pair\'s countries, starting soonest', () => {
    expect(ids(suggestFamilies(families, { preferredCountries: ['denmark', 'sweden'] }))).toEqual(['y', 'x']);
    expect(suggestFamilies(families, { preferredCountries: [] })).toEqual([]);
  });

  it('suggests au pairs for the family\'s country and children, most experienced first', () => {
    expect(ids(suggestAuPairs(aupairs, { country: 'denmark', childrenAges: [3] }))).toEqual(['b']);
    expect(ids(suggestAuPairs(aupairs, { country: 'denmark', childrenAges: [] }))).toEqual(['c', 'b']);
    expect(suggestAuPairs(aupairs, { country: '' })).toEqual([]);
  });
});

describe('filters named like built-in properties', () => {
  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])('ignore age=%s, like any unknown band', (age) => {
    const list = [{ age: 20, joined: '2026-01-01' }, { age: 30, joined: '2026-01-02' }].map((p) => ({
      ...p, preferredCountries: [], languages: [], ageGroups: [], availableFrom: '2027-01', experienceYears: 1, region: 'luzon',
    }));
    expect(searchAuPairs(list, { age })).toHaveLength(2);
  });
});
