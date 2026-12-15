/**
 * Search and sort rules for sample profiles. They live here (not in the
 * components) so a real backend can replace them with the same inputs/outputs.
 * Filters come from the URL, so every value is a string or empty.
 */
import { toPhp } from './currency.js';

export const REGIONS = ['luzon', 'visayas', 'mindanao'];
// Languages offered as a filter: Philippine languages first, then others au pairs list.
export const AU_PAIR_LANGUAGES = ['tl', 'ceb', 'hil', 'ilo', 'bik', 'war', 'pam', 'cbk', 'fil-sign', 'en', 'da', 'sv', 'de'];
export const AGE_BANDS = { '18-22': [18, 22], '23-26': [23, 26], '27-30': [27, 30] };
export const MIN_EXPERIENCE = ['1', '2', '3', '5'];
export const KID_GROUPS = ['baby', 'toddler', 'school', 'teen'];
export const AU_PAIR_SORTS = ['newest', 'available', 'experience'];
export const FAMILY_SORTS = ['newest', 'start', 'pocketMoney'];

/** Which age group a child of this age belongs to. */
export function kidGroup(age) {
  if (age <= 1) return 'baby';
  if (age <= 4) return 'toddler';
  if (age <= 12) return 'school';
  return 'teen';
}

const byNewest = (a, b) => b.joined.localeCompare(a.joined);

export function searchAuPairs(list, filters = {}) {
  const { country, region, language, age, experience, kids, available, sort } = filters;
  // Own keys only: `age=constructor` must not find Object.prototype's.
  const band = Object.hasOwn(AGE_BANDS, age ?? '') ? AGE_BANDS[age] : undefined;
  const result = list.filter((p) =>
    (!country || p.preferredCountries.includes(country))
    && (!region || p.region === region)
    && (!language || p.languages.includes(language))
    && (!band || (p.age >= band[0] && p.age <= band[1]))
    && (!experience || p.experienceYears >= Number(experience))
    && (!kids || p.ageGroups.includes(kids))
    // available = 'YYYY-MM': can start by that month.
    && (!available || p.availableFrom <= available));

  const sorters = {
    newest: byNewest,
    available: (a, b) => a.availableFrom.localeCompare(b.availableFrom) || byNewest(a, b),
    experience: (a, b) => b.experienceYears - a.experienceYears || byNewest(a, b),
  };
  return [...result].sort(sorters[AU_PAIR_SORTS.includes(sort) ? sort : 'newest']);
}

/** Pocket money per month in pesos (weekly amounts × 52/12), for sorting. */
export function monthlyPhp(pocketMoney, rates) {
  if (!pocketMoney) return null;
  const monthly = pocketMoney.period === 'week' ? (pocketMoney.amount * 52) / 12 : pocketMoney.amount;
  return toPhp(monthly, pocketMoney.currency, rates);
}

export function searchFamilies(list, filters = {}, rates = {}) {
  const { country, kids, start, sort } = filters;
  const result = list.filter((f) =>
    (!country || f.country === country)
    && (!kids || f.childrenAges.some((age) => kidGroup(age) === kids))
    // start = 'YYYY-MM': families wanting someone by that month.
    && (!start || f.startDate <= start));

  const sorters = {
    newest: byNewest,
    start: (a, b) => a.startDate.localeCompare(b.startDate) || byNewest(a, b),
    pocketMoney: (a, b) => (monthlyPhp(b.pocketMoney, rates) ?? -1) - (monthlyPhp(a.pocketMoney, rates) ?? -1),
  };
  return [...result].sort(sorters[FAMILY_SORTS.includes(sort) ? sort : 'newest']);
}

/** Families in the countries an au pair would go to, starting soonest first. */
export function suggestFamilies(list, profile, limit = 3) {
  const wanted = profile?.preferredCountries ?? [];
  if (wanted.length === 0) return [];
  return list
    .filter((f) => wanted.includes(f.country))
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, limit);
}

/** Au pairs who'd go to the family's country and are comfortable with its children's ages, most experienced first. */
export function suggestAuPairs(list, profile, limit = 3) {
  if (!profile?.country) return [];
  const groups = new Set((profile.childrenAges ?? []).map(kidGroup));
  return list
    .filter((p) => p.preferredCountries.includes(profile.country) && (groups.size === 0 || p.ageGroups.some((g) => groups.has(g))))
    .sort((a, b) => b.experienceYears - a.experienceYears)
    .slice(0, limit);
}
