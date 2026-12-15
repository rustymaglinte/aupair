/**
 * Profile queries. Who may be seen is decided in one place, `visibleProfiles`, which list,
 * detail, lookup and suggestions all start from. Phase 3 adds suspensions and blocks here.
 */
export const TABLE = { aupair: 'au_pair_profile', family: 'family_profile' };

/** Published profiles of the role whose owners may be seen, with the account's names. */
export function visibleProfiles(db, role) {
  return db.selectFrom(`${TABLE[role]} as p`)
    .innerJoin('user as u', 'u.id', 'p.user_id')
    .where('u.emailVerified', '=', true)
    .selectAll('p')
    .select(['u.firstName as first_name', 'u.lastName as last_name']);
}

/** A member's own published profile, visible or not. */
export const ownProfile = (db, role, userId) => db.selectFrom(`${TABLE[role]} as p`)
  .innerJoin('user as u', 'u.id', 'p.user_id')
  .where('p.user_id', '=', userId)
  .selectAll('p')
  .select(['u.firstName as first_name', 'u.lastName as last_name'])
  .executeTakeFirst();
