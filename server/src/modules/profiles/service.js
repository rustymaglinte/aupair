import { AU_PAIR_LANGUAGES, KID_GROUPS, kidGroup, REGIONS } from '@aupair/shared/browse';
import { countries } from '@aupair/shared/countries';
import { findArea, pocketMoneyRule, todayIn } from '@aupair/shared/countryRules';
import { addMonths, dayIn } from '@aupair/shared/dates';
import {
  EDUCATION, emptyAuPair, emptyFamily, FAMILY_LANGUAGES, normalizeProfile, SKILLS, STEPS, validateStep,
} from '@aupair/shared/profileModel';
import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { lockMember } from '../messages/queries.js';
import { auPairOut, draftOut, familyOut, ownOut } from './present.js';
import { filtersFor, NAMES, orderFor, ownProfile, TABLE, visibleProfiles, visibleRows } from './queries.js';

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

  // A month in the past is refused, unless it is what was already published, and so is one
  // more than two years ahead: no stay is planned that far out.
  const notPast = (field, month, current, before) => {
    if (month < current && month !== before) fields.push(field);
    if (month > addMonths(`${current}-01`, 24).slice(0, 7)) fields.push(field);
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const PAGE_SIZE = 24;

/** A profile as `viewer` (a signed-in member, or null) may see it. */
export const shown = (role, row, viewer) => (role === 'aupair'
  ? auPairOut(row, { viewerId: viewer?.id })
  : familyOut(row, { viewerId: viewer?.id, signedIn: Boolean(viewer) }));

export function createProfilesService({ db }) {
  return {
    /** One page of a role's profiles, filtered and sorted as browse.js does. */
    async browse(role, { page = 1, pageSize = PAGE_SIZE, sort, ...filters }, viewer) {
      const matching = filtersFor(role, filters).reduce((query, condition) => query.where(condition), visibleProfiles(db, role, viewer?.id));
      const [{ total }, rows] = await Promise.all([
        matching.select(sql`count(*)::int`.as('total')).executeTakeFirst(),
        orderFor(role, sort).reduce((query, order) => query.orderBy(order), matching.selectAll('p').select(NAMES))
          .limit(pageSize).offset((page - 1) * pageSize).execute(),
      ]);
      return { items: rows.map((row) => shown(role, row, viewer)), total, page, pageSize };
    },

    /** One profile by its public id, or a 404, like a missing one. */
    async detail(role, id, viewer) {
      const row = UUID.test(id) ? await visibleRows(db, role, viewer?.id).where('p.id', '=', id).executeTakeFirst() : null;
      if (!row) throw new HttpError(404, 'not_found', 'Not found');
      return shown(role, row, viewer);
    },

    /**
     * Up to 3 profiles of the other role, as suggestFamilies and suggestAuPairs choose them,
     * from what the member saved (the draft, else the published profile), never the request.
     * Something missing gives none, not an error.
     */
    async suggestions(user) {
      const role = user.accountType;
      const draft = await db.selectFrom('profile_draft').select('data').where('user_id', '=', user.id).executeTakeFirst();
      const published = draft ? null : await ownProfile(db, role, user.id);
      const saved = draft?.data ?? (published && ownOut(role, published, user)) ?? {};
      const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);
      const other = role === 'aupair' ? 'family' : 'aupair';
      let query = visibleRows(db, other, user.id).where('p.user_id', '<>', user.id);

      if (role === 'aupair') {
        const wanted = strings(saved.preferredCountries);
        if (!wanted.length) return [];
        query = query.where('p.country', 'in', wanted).orderBy(sql`p.start_month collate "C"`);
      } else {
        if (typeof saved.country !== 'string' || !saved.country) return [];
        const ages = Array.isArray(saved.childrenAges) ? saved.childrenAges : [];
        const groups = [...new Set(ages.map(kidGroup))];
        query = query.where(sql`${saved.country} = any(p.preferred_countries)`);
        if (groups.length) query = query.where(sql`p.age_groups && ${groups}::text[]`);
        query = query.orderBy('p.experience_years', 'desc');
      }
      const rows = await query.orderBy('p.joined_at', 'desc').orderBy('p.id').limit(3).execute();
      return rows.map((row) => shown(other, row, user));
    },

    /** Profiles by id, in the order asked for. Unknown or malformed ids are skipped. */
    async lookup({ aupairs, families }, viewer) {
      const find = async (role, ids) => {
        const wanted = [...new Set(ids)].filter((id) => UUID.test(id));
        if (!wanted.length) return [];
        const rows = await visibleRows(db, role, viewer?.id).where('p.id', 'in', wanted).execute();
        const byId = new Map(rows.map((row) => [row.id, row]));
        return wanted.filter((id) => byId.has(id)).map((id) => shown(role, byId.get(id), viewer));
      };
      const [foundAuPairs, foundFamilies] = await Promise.all([find('aupair', aupairs), find('family', families)]);
      return { aupairs: foundAuPairs, families: foundFamilies };
    },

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
      // After the member's row, so a save racing their account's deletion answers 401, not 500.
      await db.transaction().execute(async (trx) => {
        await lockMember(trx, user.id);
        await sql`
          insert into profile_draft as d (user_id, data, editor_id, editor_seq)
          values (${user.id}, ${JSON.stringify(data)}::jsonb, ${editor.id}, ${editor.seq})
          on conflict (user_id) do update
            set data = excluded.data, editor_id = excluded.editor_id,
                editor_seq = excluded.editor_seq, updated_at = now()
            where d.editor_id is distinct from excluded.editor_id or d.editor_seq < excluded.editor_seq
        `.execute(trx);
      });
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
      await db.transaction().execute(async (trx) => {
        await lockMember(trx, user.id);
        await trx.insertInto(TABLE[role])
          .values({ user_id: user.id, ...row })
          .onConflict((conflict) => conflict.column('user_id').doUpdateSet({ ...row, published_at: sql`now()` }))
          .execute();
      });
      // Deleted just after it was saved: as for any request without an account.
      const saved = await ownProfile(db, role, user.id);
      if (!saved) throw new HttpError(401, 'unauthorized', 'Not signed in');
      return ownOut(role, saved, user);
    },

    /** Takes the published profile down. The draft stays, so it can be published again. */
    async unpublish(user) {
      await db.deleteFrom(TABLE[user.accountType]).where('user_id', '=', user.id).execute();
    },
  };
}
