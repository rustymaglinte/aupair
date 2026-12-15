/**
 * Profile queries. Who may be seen is decided in one place, `visibleProfiles`, which list,
 * detail, lookup and suggestions all start from.
 *
 * Filters and sorts are those of shared/src/browse.js, in SQL, with the same results (a test
 * compares them). Text is compared byte by byte (`collate "C"`), as JavaScript does.
 */
import { AGE_BANDS } from '@aupair/shared/browse';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { sql } from 'kysely';

export const TABLE = { aupair: 'au_pair_profile', family: 'family_profile' };

export const NAMES = ['u.firstName as first_name', 'u.lastName as last_name'];

/**
 * Published profiles of the role whose owners may be seen by `viewerId` (a member, or
 * null): confirmed, not suspended, and not someone who blocked the viewer. To the blocked
 * member, a blocker looks exactly like a suspended member, so the block isn't announced.
 */
export function visibleProfiles(db, role, viewerId = null) {
  return db.selectFrom(`${TABLE[role]} as p`)
    .innerJoin('user as u', 'u.id', 'p.user_id')
    .where('u.emailVerified', '=', true)
    .where('u.suspendedAt', 'is', null)
    .$if(Boolean(viewerId), (query) => query.where(sql`not exists (select 1 from block b where b.blocker_id = p.user_id and b.blocked_id = ${viewerId})`));
}

/** Every column of a visible profile, with the account's names. */
export const visibleRows = (db, role, viewerId) => visibleProfiles(db, role, viewerId).selectAll('p').select(NAMES);

/** A member's own published profile, visible or not. */
export const ownProfile = (db, role, userId) => db.selectFrom(`${TABLE[role]} as p`)
  .innerJoin('user as u', 'u.id', 'p.user_id')
  .where('p.user_id', '=', userId)
  .selectAll('p')
  .select(NAMES)
  .executeTakeFirst();

const nothing = sql`false`;
const byte = (column) => sql`${sql.ref(column)} collate "C"`;

/** `column >= n` as JavaScript compares a number: NaN matches nobody, -Infinity everybody. */
function atLeast(column, n) {
  if (Number.isNaN(n) || n === Infinity) return nothing;
  if (n === -Infinity) return sql`true`;
  return sql`${sql.ref(column)} >= ${n}::double precision`;
}

// Children's ages in each group, as kidGroup() in browse.js has them.
const KID_AGES = { baby: [0, 1], toddler: [2, 4], school: [5, 12], teen: [13, 17] };

/** The conditions for the filters given, as browse.js applies them. */
export function filtersFor(role, filters) {
  const where = [];
  const add = (value, condition) => { if (value) where.push(condition()); };
  if (role === 'aupair') {
    const { country, region, language, age, experience, kids, available } = filters;
    add(country, () => sql`${country} = any(p.preferred_countries)`);
    add(region, () => sql`p.region = ${region}`);
    add(language, () => sql`${language} = any(p.languages)`);
    const band = Object.hasOwn(AGE_BANDS, age ?? '') ? AGE_BANDS[age] : null;
    if (band) where.push(sql`p.age between ${band[0]} and ${band[1]}`);
    add(experience, () => atLeast('p.experience_years', Number(experience)));
    add(kids, () => sql`${kids} = any(p.age_groups)`);
    add(available, () => sql`${byte('p.available_from')} <= ${available} collate "C"`);
  } else {
    const { country, kids, start } = filters;
    add(country, () => sql`p.country = ${country}`);
    add(kids, () => {
      const ages = Object.hasOwn(KID_AGES, kids) ? KID_AGES[kids] : null;
      return ages ? sql`exists (select 1 from unnest(p.children_ages) a where a between ${ages[0]} and ${ages[1]})` : nothing;
    });
    add(start, () => sql`${byte('p.start_month')} <= ${start} collate "C"`);
  }
  return where;
}

// Pocket money per month in pesos, as monthlyPhp() in browse.js: the same steps in the same
// floating point, so equal amounts tie exactly as they do there. Unknown currencies are null.
const RATES = Object.entries({ PHP: 1, ...exchangeRates.rates });
const monthlyPhp = sql`(case when p.pocket_period = 'week'
    then (p.pocket_amount::float8 * 52) / 12 else p.pocket_amount::float8 end)
  * (case p.pocket_currency ${sql.join(RATES.map(([currency, rate]) => sql`when ${currency} then ${rate}::float8`), sql` `)} end)`;

/** The order for a sort, ending with the id so that pages never overlap. */
export function orderFor(role, sort) {
  const newest = [sql`p.joined_at desc`, sql`p.id`];
  const orders = role === 'aupair'
    ? { available: [sql`${byte('p.available_from')}`, ...newest], experience: [sql`p.experience_years desc`, ...newest] }
    : { start: [sql`${byte('p.start_month')}`, ...newest], pocketMoney: [sql`${monthlyPhp} desc nulls last`, ...newest] };
  return Object.hasOwn(orders, sort) ? orders[sort] : newest;
}
