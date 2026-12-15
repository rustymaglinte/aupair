/**
 * The only functions that turn profile rows into responses. Fields are listed one by one:
 * a column added later stays private until it is added here.
 *
 * Au pairs' names come from the account (`first_name`, `last_name` in the row), never from
 * what they submitted, and only the first name and last initial leave the server.
 */
import { dayIn } from '@aupair/shared/dates';

const MANILA = 'Asia/Manila';
const initial = (name) => ([...(name ?? '')][0] ?? '').toUpperCase();

export function auPairOut(row, { viewerId } = {}) {
  return {
    id: row.id,
    isSample: false,
    isOwn: row.user_id === viewerId,
    firstName: row.first_name,
    lastInitial: initial(row.last_name),
    age: row.age,
    region: row.region,
    province: row.province,
    languages: row.languages,
    experienceYears: row.experience_years,
    ageGroups: row.age_groups,
    skills: row.skills,
    education: row.education,
    availableFrom: row.available_from,
    durationMonths: row.duration_months,
    preferredCountries: row.preferred_countries,
    hasVideo: false,
    joined: dayIn(MANILA, row.joined_at),
    bio: row.bio,
    bioLang: row.bio_lang,
  };
}

/**
 * A family's city and children's ages are only for signed-in members (whose email is
 * confirmed): for anyone else the keys are left out and `restricted` says so.
 */
export function familyOut(row, { viewerId, signedIn = false } = {}) {
  return {
    id: row.id,
    isSample: false,
    isOwn: row.user_id === viewerId,
    name: row.name,
    country: row.country,
    ...(row.area != null && { area: row.area }),
    ...(signedIn ? { city: row.city, childrenAges: row.children_ages } : { restricted: true }),
    languages: row.languages,
    lookingFor: row.looking_for,
    // numeric arrives as a string.
    pocketMoney: { amount: Number(row.pocket_amount), currency: row.pocket_currency, period: row.pocket_period },
    hoursPerWeek: Number(row.hours_per_week),
    startDate: row.start_month,
    durationMonths: row.duration_months,
    pets: row.pets,
    joined: dayIn(MANILA, row.joined_at),
    bio: row.bio,
    bioLang: row.bio_lang,
  };
}

/** A profile row, as its own member sees it. */
export const ownOut = (role, row, user) => (role === 'aupair'
  ? auPairOut(row, { viewerId: user.id })
  : familyOut(row, { viewerId: user.id, signedIn: true }));

/** The stored draft, with the role and names that come from the account. */
export function draftOut(data, user) {
  if (user.accountType === 'aupair') {
    return { ...data, role: 'aupair', firstName: user.firstName, lastInitial: initial(user.lastName), hasVideo: false };
  }
  return { ...data, role: 'family' };
}
