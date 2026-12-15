import { sql } from 'kysely';
import { member } from './authHarness.js';

const later = () => `${new Date().getFullYear() + 1}-03`;

/** A signed-in member with a published profile: `profileId` is its public id. */
export async function publishedMember(app, role = 'aupair', change = {}) {
  const who = await member(app, { role, ...change });
  const profile = role === 'family'
    ? {
      name: `The ${who.lastName} family`, country: 'denmark', area: '', city: 'Aarhus', childrenAges: [4], languages: ['en'],
      lookingFor: [], pocketMoney: { amount: 4600, currency: 'DKK', period: 'month' }, hoursPerWeek: 30, startDate: later(),
      durationMonths: 12, pets: false, bio: 'We are a family of three in Aarhus who love cooking.', bioLang: 'en',
    }
    : {
      age: 24, region: 'visayas', province: 'Cebu', languages: ['en'], experienceYears: 2, ageGroups: ['school'], skills: [],
      education: 'college', availableFrom: later(), durationMonths: 12, preferredCountries: ['denmark'],
      bio: 'I have looked after my cousins for years and love it.', bioLang: 'en',
    };
  const { status, body } = await who.browser.post('/me/profile/publish', profile, { 'x-apc-user': who.user.id });
  if (status !== 200) throw new Error(`publish failed: ${status}`);
  return { ...who, profileId: body.id, role };
}

export const as = (who) => ({ 'x-apc-user': who.user.id });

/** `who` starts (or opens) the conversation with `other`. */
export const start = (who, other, headers = as(who)) =>
  who.browser.post('/me/conversations', { id: other.profileId, role: other.role }, headers);

/** Every row of the tables this phase writes, to prove a request changed nothing. */
export async function snapshot(database) {
  const tables = ['conversation', 'participant', 'message', 'block', 'report', 'audit_log'];
  const rows = await Promise.all(tables.map((table) => sql`select * from ${sql.table(table)} order by 1, 2`.execute(database.app)));
  return JSON.stringify(rows.map((result) => result.rows));
}
