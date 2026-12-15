import { AU_PAIR_LANGUAGES, KID_GROUPS, REGIONS } from '@aupair/shared/browse';
import { countries } from '@aupair/shared/countries';
import { findArea, pocketMoneyRule, todayIn } from '@aupair/shared/countryRules';
import { dayIn } from '@aupair/shared/dates';
import {
  EDUCATION, emptyAuPair, emptyFamily, FAMILY_LANGUAGES, normalizeProfile, SKILLS, STEPS, validateStep,
} from '@aupair/shared/profileModel';
import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { draftOut, ownOut } from './present.js';
import { ownProfile, TABLE } from './queries.js';

export const LISTS = {
  regions: REGIONS,
  auPairLanguages: AU_PAIR_LANGUAGES,
  kidGroups: KID_GROUPS,
  skills: SKILLS,
  education: EDUCATION,
  familyLanguages: FAMILY_LANGUAGES,
};

const invalid = (fields) => new HttpError(400, 'invalid', 'Some fields are not valid', { fields: [...new Set(fields)] });
const openCountry = (slug) => countries.find((c) => c.slug === slug && c.statusForFilipinos === 'open');

/** The rules the builder can't be trusted to have applied, beyond the shape of each field. */
function checkRules(role, profile, published) {
  const fields = [];
  const country = role === 'family' ? openCountry(profile.country) : null;
  for (const step of STEPS[role]) fields.push(...Object.keys(validateStep(profile, step, country)));

  // A month in the past is refused, unless it is what was already published.
  const notPast = (field, month, current, before) => {
    if (month < current && month !== before) fields.push(field);
  };
  if (role === 'aupair') {
    if (!profile.preferredCountries.every(openCountry)) fields.push('preferredCountries');
    notPast('availableFrom', profile.availableFrom, dayIn('Asia/Manila').slice(0, 7), published?.available_from);
  } else if (!country) {
    fields.push('country');
  } else {
    const area = findArea(country, profile.area);
    if (country.regions?.length ? !area : profile.area != null) fields.push('area');
    // Pay in the currency and period the rule is in, or euros a month where there is no rule.
    const rule = pocketMoneyRule(country, profile.area);
    const { currency, period } = rule ?? { currency: 'EUR', period: 'month' };
    if (profile.pocketMoney.currency !== currency || profile.pocketMoney.period !== period) fields.push('pocketMoney');
    notPast('startDate', profile.startDate, todayIn(country).slice(0, 7), published?.start_month);
  }
  if (fields.length) throw invalid(fields);
}

function toRow(role, profile) {
  if (role === 'aupair') {
    return {
      age: profile.age, region: profile.region, province: profile.province, languages: profile.languages,
      experience_years: profile.experienceYears, age_groups: profile.ageGroups, skills: profile.skills,
      education: profile.education, available_from: profile.availableFrom, duration_months: profile.durationMonths,
      preferred_countries: profile.preferredCountries, bio: profile.bio, bio_lang: profile.bioLang,
    };
  }
  return {
    name: profile.name, country: profile.country, area: profile.area, city: profile.city,
    children_ages: profile.childrenAges, languages: profile.languages, looking_for: profile.lookingFor,
    pocket_amount: profile.pocketMoney.amount, pocket_currency: profile.pocketMoney.currency,
    pocket_period: profile.pocketMoney.period, hours_per_week: profile.hoursPerWeek, start_month: profile.startDate,
    duration_months: profile.durationMonths, pets: profile.pets, bio: profile.bio, bio_lang: profile.bioLang,
  };
}

export function createProfilesService({ db }) {
  return {
    async getMine(user) {
      const role = user.accountType;
      const [draft, published] = await Promise.all([
        db.selectFrom('profile_draft').select('data').where('user_id', '=', user.id).executeTakeFirst(),
        ownProfile(db, role, user.id),
      ]);
      return {
        draft: draft ? draftOut(draft.data, user) : null,
        published: published ? ownOut(role, published, user) : null,
      };
    },

    /**
     * Saves are sent in order but may arrive out of it: one from the same editor (a page load)
     * with a lower or equal `seq` is ignored. Another editor (tab or device) wins by arriving last.
     */
    async saveDraft(user, data, editor) {
      await sql`
        insert into profile_draft as d (user_id, data, editor_id, editor_seq)
        values (${user.id}, ${JSON.stringify(data)}::jsonb, ${editor.id}, ${editor.seq})
        on conflict (user_id) do update
          set data = excluded.data, editor_id = excluded.editor_id,
              editor_seq = excluded.editor_seq, updated_at = now()
          where d.editor_id is distinct from excluded.editor_id or d.editor_seq < excluded.editor_seq
      `.execute(db);
    },

    /**
     * Publishes `input` (already checked field by field) as the member's profile of their
     * account's role. Keeps the public id and join date, and never touches the draft.
     */
    async publish(user, input) {
      const role = user.accountType;
      const empty = role === 'aupair' ? emptyAuPair(user) : emptyFamily(user);
      // Only the builder's own fields: names and role come from the account.
      const fields = Object.fromEntries(Object.keys(empty).filter((key) => key in input).map((key) => [key, input[key]]));
      const profile = { ...empty, ...fields, role };
      const published = await ownProfile(db, role, user.id);
      checkRules(role, profile, published);
      const row = toRow(role, normalizeProfile(profile));
      await db.insertInto(TABLE[role])
        .values({ user_id: user.id, ...row })
        .onConflict((conflict) => conflict.column('user_id').doUpdateSet({ ...row, published_at: sql`now()` }))
        .execute();
      return ownOut(role, await ownProfile(db, role, user.id), user);
    },
  };
}
