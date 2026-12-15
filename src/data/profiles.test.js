import { describe, expect, it } from 'vitest';
import { auPairs } from './auPairs';
import { families } from './families';
import { stories } from '@aupair/shared/stories';
import { countries } from '@aupair/shared/countries';
import { familyOfferResult } from '../components/profiles/profileUtils';
import { detectRisks } from '@aupair/shared/safetyCheck';
import en from '../i18n/en/profile.json';
import fil from '../i18n/fil/profile.json';
import { getAuPair, getAuPairs, getProfilesByIds, getStories } from '../api/profiles';

const slugs = countries.map((c) => c.slug);
const openSlugs = countries.filter((c) => c.statusForFilipinos === 'open').map((c) => c.slug);
const labelled = (group, code) => Boolean(en[group][code] && fil[group][code]);

describe('sample data', () => {
  it('marks every profile and story as a sample, with unique ids', () => {
    for (const list of [auPairs, families, stories]) {
      expect(list.every((x) => x.isSample === true)).toBe(true);
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });

  it('only uses codes that have labels in both languages', () => {
    for (const p of auPairs) {
      p.languages.forEach((l) => expect(labelled('languages', l), l).toBe(true));
      p.skills.forEach((s) => expect(labelled('skills', s), s).toBe(true));
      p.ageGroups.forEach((g) => expect(labelled('kids', g), g).toBe(true));
      expect(labelled('regions', p.region)).toBe(true);
      expect(labelled('education', p.education)).toBe(true);
    }
    for (const f of families) {
      f.languages.forEach((l) => expect(labelled('languages', l), l).toBe(true));
      f.lookingFor.forEach((s) => expect(labelled('skills', s), s).toBe(true));
    }
  });

  it('refers only to known countries, and families only to countries open to Filipinos', () => {
    auPairs.forEach((p) => p.preferredCountries.forEach((c) => expect(openSlugs, `${p.id} → ${c}`).toContain(c)));
    families.forEach((f) => expect(openSlugs, f.id).toContain(f.country));
    stories.forEach((s) => expect(slugs, s.id).toContain(s.country));
  });

  it('only the two demo families break the rules', () => {
    const broken = families.filter((f) => {
      const { result } = familyOfferResult(f, countries.find((c) => c.slug === f.country));
      return !['ok', 'unconfirmed'].includes(result);
    });
    expect(broken.map((f) => f.id).sort()).toEqual(['fam-huber', 'fam-korhonen']);
  });

  it('would not set off the scam warning with ordinary bios', () => {
    for (const p of [...auPairs, ...families]) expect(detectRisks(p.bio), p.id).toEqual([]);
  });
});

describe('profiles API', () => {
  it('filters au pairs and finds one by id', async () => {
    const all = await getAuPairs({});
    expect(all).toHaveLength(auPairs.length);
    expect((await getAuPairs({ region: 'mindanao' })).every((p) => p.region === 'mindanao')).toBe(true);
    expect((await getAuPair(auPairs[0].id)).firstName).toBe(auPairs[0].firstName);
    await expect(getAuPair('nobody')).rejects.toMatchObject({ status: 404 });
  });

  it('returns shortlisted profiles in order and skips unknown ids', async () => {
    const result = await getProfilesByIds({ aupairs: [auPairs[2].id, 'gone', auPairs[0].id], families: [families[1].id] });
    expect(result.aupairs.map((p) => p.id)).toEqual([auPairs[2].id, auPairs[0].id]);
    expect(result.families.map((f) => f.id)).toEqual([families[1].id]);
  });

  it('filters stories by country', async () => {
    const danish = await getStories({ country: 'denmark' });
    expect(danish.length).toBeGreaterThan(0);
    expect(danish.every((s) => s.country === 'denmark')).toBe(true);
  });
});
