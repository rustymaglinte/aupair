import { describe, expect, it } from 'vitest';
import { countries } from './countries';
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
});
