import { describe, expect, it } from 'vitest';
import { countries } from '@aupair/shared/countries';
import { getCountries, getCountry } from '../api/countries';

const STATUSES = ['open', 'restricted', 'suspended', 'not_available'];

describe('country data', () => {
  it.each(countries.map((c) => [c.slug, c]))('%s follows the data conventions', (_, country) => {
    expect(STATUSES).toContain(country.statusForFilipinos);
    expect(country.name.en).toBeTruthy();
    expect(country.statusNote.en).toBeTruthy();
    expect(country.statusNote.fil).toBeTruthy();
    for (const req of country.requirements) {
      expect(req.en).toBeTruthy();
      expect(req.fil).toBeTruthy();
    }
    if (country.pocketMoney?.note) expect(country.pocketMoney.note.fil).toBeTruthy();
    expect(country.embassy.name.fil).toBeTruthy();
    // Closed countries must not show "current" figures that no longer apply.
    if (country.statusForFilipinos === 'not_available') expect(country.pocketMoney).toBeNull();
    expect(country.sources.length).toBeGreaterThan(0);
    for (const source of country.sources) expect(source.url).toMatch(/^https:\/\//);
    // Unverified facts must say so.
    if (!country.lastVerified) expect(country.needsVerification).toBe(true);
    const rules = [country.pocketMoney, ...(country.regions ?? []).map((r) => r.pocketMoney)];
    for (const rule of rules) {
      const dates = (rule?.changes ?? []).map((change) => change.from);
      for (const date of dates) expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(dates).toEqual([...dates].sort());
    }
    for (const region of country.regions ?? []) {
      expect(region.name.fil).toBeTruthy();
      // The country's own amount is shown as "From …", so it must be the lowest.
      expect(region.pocketMoney?.amount ?? country.pocketMoney.amount).toBeGreaterThanOrEqual(country.pocketMoney.amount);
    }
  });

  it('has unique slugs', () => {
    const slugs = countries.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe('countries API', () => {
  it('lists countries', async () => {
    expect(await getCountries()).toHaveLength(countries.length);
  });

  it('finds one by slug and 404s otherwise', async () => {
    expect((await getCountry('norway')).name.en).toBe('Norway');
    await expect(getCountry('atlantis')).rejects.toMatchObject({ status: 404 });
  });

  it.each(countries.map((c) => [c.slug, c.timeZone]))('%s has a real time zone (%s)', (_slug, zone) => {
    expect(() => new Intl.DateTimeFormat('en-US', { timeZone: zone })).not.toThrow();
    expect(zone).toMatch(/^[A-Z][a-z]+\/[A-Za-z_]+$/);
  });
});
