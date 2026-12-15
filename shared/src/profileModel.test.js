import { describe, expect, it } from 'vitest';
import { completeness, emptyAuPair, emptyFamily, firstIncompleteStep, hasUnpublishedChanges, normalizeProfile, validateStep } from './profileModel.js';

const user = { firstName: 'Maria', lastName: 'santos' };
const fullAuPair = {
  ...emptyAuPair(user), age: '24', region: 'visayas', province: 'Iloilo', experienceYears: '3', ageGroups: ['toddler'],
  education: 'degree', preferredCountries: ['denmark'], availableFrom: '2027-03', bio: 'x'.repeat(60),
};

describe('profile model', () => {
  it('starts from the account', () => {
    expect(emptyAuPair(user)).toMatchObject({ firstName: 'Maria', lastInitial: 'S', role: 'aupair' });
    expect(emptyFamily(user).name).toBe('The santos family');
  });

  it('validates each step with translation keys', () => {
    expect(validateStep(emptyAuPair(user), 'basics')).toEqual({ age: 'errors.age', region: 'errors.region', province: 'errors.province' });
    expect(validateStep({ ...fullAuPair, age: '17' }, 'basics')).toEqual({ age: 'errors.age' });
    expect(validateStep({ ...fullAuPair, age: '18' }, 'basics')).toEqual({});
    expect(validateStep({ ...fullAuPair, bio: 'too short' }, 'about')).toEqual({ bio: 'errors.bio' });
    expect(validateStep(fullAuPair, 'review')).toEqual({});
  });

  it('validates the family offer step', () => {
    const family = { ...emptyFamily(user), pocketMoney: { amount: '0', currency: 'EUR', period: 'month' } };
    expect(Object.keys(validateStep(family, 'offer')).sort()).toEqual(['hoursPerWeek', 'pocketMoney', 'startDate']);
  });

  it('measures completeness and finds the first unfinished step', () => {
    expect(completeness(emptyAuPair(user))).toBe(0);
    expect(firstIncompleteStep(emptyAuPair(user))).toBe('basics');
    expect(completeness(fullAuPair)).toBe(100);
    expect(firstIncompleteStep(fullAuPair)).toBe('review');
    expect(completeness({ ...fullAuPair, bio: '' })).toBe(75);
    expect(completeness(null)).toBe(0);
  });

  it('turns form strings into numbers when publishing', () => {
    expect(normalizeProfile(fullAuPair)).toMatchObject({ age: 24, experienceYears: 3 });
    const family = normalizeProfile({ ...emptyFamily(user), hoursPerWeek: '25', pocketMoney: { amount: '450', currency: 'EUR', period: 'month' } });
    expect(family).toMatchObject({ hoursPerWeek: 25, pocketMoney: { amount: 450 } });
  });

  it('requires a region only in countries that have them', () => {
    const family = { ...emptyFamily(user), country: 'x', city: 'Namur' };
    const country = { regions: [{ id: 'wallonia' }] };
    expect(validateStep(family, 'basics')).toEqual({});
    expect(validateStep(family, 'basics', country)).toEqual({ area: 'errors.area' });
    expect(validateStep({ ...family, area: 'wallonia' }, 'basics', country)).toEqual({});
  });

  it('compares the form with what is published, whatever the number types', () => {
    const published = { ...normalizeProfile(fullAuPair), id: 'me-1', publishedAt: 'x' };
    expect(hasUnpublishedChanges(fullAuPair, published)).toBe(false);
    expect(hasUnpublishedChanges({ ...fullAuPair, province: 'Cebu' }, published)).toBe(true);
  });
});
