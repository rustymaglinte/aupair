/**
 * The member's own profile: empty shapes, per-step validation and completeness.
 * Shapes match the sample data so the same cards and search rules work for both.
 * Validators return translation keys (namespace "builder").
 */
import { findArea } from './countryRules.js';

export const MIN_BIO_LENGTH = 50;

// The options the builder offers. The server accepts only these, so keep them here.
/** What an au pair can do, and what a family is looking for. */
export const SKILLS = ['cooking', 'swimming', 'firstAid', 'driving', 'tutoring', 'music', 'sports', 'arts'];
export const EDUCATION = ['highSchool', 'college', 'degree'];
/** Languages a family can say it speaks at home. */
export const FAMILY_LANGUAGES = ['en', 'da', 'sv', 'de', 'fr', 'nl', 'fi', 'is', 'lb', 'es', 'tl'];
/** Nobody younger may have an account, even where a country allows 17. */
export const MIN_AGE = 18;

export const emptyAuPair = (user) => ({
  role: 'aupair',
  firstName: user?.firstName ?? '',
  lastInitial: (user?.lastName ?? '').charAt(0).toUpperCase(),
  age: '',
  region: '',
  province: '',
  languages: ['tl', 'en'],
  experienceYears: '',
  ageGroups: [],
  skills: [],
  education: '',
  availableFrom: '',
  durationMonths: 12,
  preferredCountries: [],
  hasVideo: false,
  bio: '',
  bioLang: 'en',
});

export const emptyFamily = (user) => ({
  role: 'family',
  name: user?.lastName ? `The ${user.lastName} family` : '',
  country: '',
  area: '',
  city: '',
  childrenAges: [],
  languages: ['en'],
  lookingFor: [],
  pocketMoney: { amount: '', currency: '', period: 'month' },
  hoursPerWeek: '',
  startDate: '',
  durationMonths: 12,
  pets: false,
  bio: '',
  bioLang: 'en',
});

const blank = (v) => v === '' || v == null;
// The longest au pair stay in any destination (Denmark).
const MAX_STAY_MONTHS = 24;
const validStay = (value, max = MAX_STAY_MONTHS) =>
  !blank(value) && Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= max;

/** Whether the form differs from what is published (numbers may be strings while editing). */
export function hasUnpublishedChanges(profile, published) {
  const empty = profile.role === 'family' ? emptyFamily() : emptyAuPair();
  const fields = Object.keys(empty);
  const comparable = (source) => {
    const clean = normalizeProfile({ ...empty, ...source, role: profile.role });
    return JSON.stringify(fields.map((field) => {
      const value = clean[field];
      if (field === 'pocketMoney') return [value.amount, value.currency, value.period];
      return value;
    }));
  };
  return comparable(profile) !== comparable(published);
}

/** Steps and what each one checks. */
export const STEPS = {
  aupair: ['basics', 'experience', 'preferences', 'about', 'review'],
  family: ['basics', 'children', 'offer', 'about', 'review'],
};

/** `country` is the family's country record: its regions make `area` required. */
export function validateStep(profile, step, country) {
  const e = {};
  if (profile.role === 'aupair') {
    if (step === 'basics') {
      const age = Number(profile.age);
      if (blank(profile.age) || !Number.isInteger(age) || age < MIN_AGE || age > 35) e.age = 'errors.age';
      if (!profile.region) e.region = 'errors.region';
      if (!profile.province.trim()) e.province = 'errors.province';
      if (profile.languages.length === 0) e.languages = 'errors.languages';
    }
    if (step === 'experience') {
      if (blank(profile.experienceYears) || Number(profile.experienceYears) < 0) e.experienceYears = 'errors.experienceYears';
      if (profile.ageGroups.length === 0) e.ageGroups = 'errors.ageGroups';
      if (!profile.education) e.education = 'errors.education';
    }
    if (step === 'preferences') {
      if (profile.preferredCountries.length === 0) e.preferredCountries = 'errors.preferredCountries';
      if (!profile.availableFrom) e.availableFrom = 'errors.availableFrom';
      if (!validStay(profile.durationMonths)) e.durationMonths = 'errors.duration';
    }
  } else {
    if (step === 'basics') {
      if (!profile.name.trim()) e.name = 'errors.familyName';
      if (!profile.country) e.country = 'errors.country';
      if (country?.regions?.length && !findArea(country, profile.area)) e.area = 'errors.area';
      if (!profile.city.trim()) e.city = 'errors.city';
    }
    if (step === 'children') {
      if (profile.childrenAges.length === 0) e.childrenAges = 'errors.children';
      if (profile.languages.length === 0) e.languages = 'errors.languages';
    }
    if (step === 'offer') {
      if (blank(profile.pocketMoney.amount) || Number(profile.pocketMoney.amount) <= 0) e.pocketMoney = 'errors.pocketMoney';
      if (blank(profile.hoursPerWeek) || Number(profile.hoursPerWeek) <= 0) e.hoursPerWeek = 'errors.hours';
      if (!profile.startDate) e.startDate = 'errors.startDate';
      if (!validStay(profile.durationMonths, country?.contractDuration?.maxMonths)) e.durationMonths = 'errors.duration';
    }
  }
  if (step === 'about' && profile.bio.trim().length < MIN_BIO_LENGTH) e.bio = 'errors.bio';
  return e;
}

/** Share of steps (excluding review) that pass validation, 0–100. */
export function completeness(profile, country) {
  if (!profile) return 0;
  const steps = STEPS[profile.role].filter((s) => s !== 'review');
  const done = steps.filter((s) => Object.keys(validateStep(profile, s, country)).length === 0).length;
  return Math.round((done / steps.length) * 100);
}

/** First step that still has problems, or 'review' when everything passes. */
export const firstIncompleteStep = (profile, country) =>
  STEPS[profile.role].find((s) => s !== 'review' && Object.keys(validateStep(profile, s, country)).length) ?? 'review';

/** Converts form strings to the numbers that search and the fair-offer check expect. */
export function normalizeProfile(profile) {
  const num = (v) => (v === '' || v == null ? null : Number(v));
  if (profile.role === 'aupair') {
    return { ...profile, age: num(profile.age), experienceYears: num(profile.experienceYears), durationMonths: num(profile.durationMonths), province: profile.province.trim(), bio: profile.bio.trim() };
  }
  return {
    ...profile,
    name: profile.name.trim(),
    city: profile.city.trim(),
    hoursPerWeek: num(profile.hoursPerWeek),
    durationMonths: num(profile.durationMonths),
    pocketMoney: { ...profile.pocketMoney, amount: num(profile.pocketMoney.amount) },
    bio: profile.bio.trim(),
  };
}
