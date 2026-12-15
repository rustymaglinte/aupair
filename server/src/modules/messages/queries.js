/**
 * Conversation queries. `participant` decides who may see a conversation: every query
 * starts from the signed-in member's own participant row. An empty conversation is only
 * seen by whoever started it until the first message, so opening threads can't fill inboxes.
 */
import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';

export const PAGE_SIZE = 20;
export const THREAD_SIZE = 50;

/** The other member of a conversation: null once their account is deleted. */
const otherOf = (me) => sql`case when c.member_low = ${me} then c.member_high else c.member_low end`;

/** A member's conversations, with what the list and the thread show about each. */
export function conversations(db, me) {
  return db.selectFrom('participant as p')
    .innerJoin('conversation as c', 'c.id', 'p.conversation_id')
    .leftJoin('user as o', (join) => join.on(sql`o.id = ${otherOf(me)}`))
    .leftJoin('au_pair_profile as ap', 'ap.user_id', 'o.id')
    .leftJoin('family_profile as fp', 'fp.user_id', 'o.id')
    .where('p.user_id', '=', me)
    .where((eb) => eb.or([eb('c.last_message_at', 'is not', null), eb('p.opened_at', 'is not', null)]))
    .select([
      'c.id', 'c.created_at', 'c.last_message_at',
      'o.id as other_id', 'o.firstName as other_first_name', 'o.lastName as other_last_name',
      'o.accountType as other_role', 'o.emailVerified as other_verified', 'o.suspendedAt as other_suspended_at',
      'ap.id as other_aupair_id', 'fp.id as other_family_id', 'fp.name as other_family_name',
      sql`(select count(*)::int from message m
           where m.conversation_id = c.id and m.sender_id is distinct from ${me} and m.id > p.last_read_id)`.as('unread'),
      sql`exists (select 1 from block b where b.blocker_id = ${me} and b.blocked_id = o.id)`.as('blocked_by_me'),
      sql`exists (select 1 from block b where b.blocker_id = o.id and b.blocked_id = ${me})`.as('blocked_me'),
      // Every flag on the other person's messages, not only the page loaded.
      sql`array(select distinct r from message m, unnest(m.risks) r
                where m.conversation_id = c.id and m.sender_id is distinct from ${me} order by r)`.as('risks'),
    ]);
}

/** Messages of a thread, newest first, older than `before` if given. */
export const messages = (db, conversationId, { before, limit }) => db.selectFrom('message')
  .select(['id', 'sender_id', 'body', 'erased_at', 'created_at', 'risks'])
  .where('conversation_id', '=', conversationId)
  .$if(before != null, (query) => query.where('id', '<', before))
  .orderBy('id', 'desc')
  .limit(limit)
  .execute();

/**
 * First in a transaction that writes for the member: their own row, locked so an account
 * deletion either finished already (401, as for any request without an account) or waits for
 * this. Without it, a write racing the deletion fails on a foreign key with a 500.
 */
export async function lockMember(trx, me) {
  const row = await trx.selectFrom('user').select('id').where('id', '=', me).forShare().executeTakeFirst();
  if (!row) throw new HttpError(401, 'unauthorized', 'Not signed in');
}

/**
 * Whether the other member still exists, keeping them so until the transaction ends: a row
 * written about them (a block, a participant) would otherwise fail on its foreign key when their
 * account is deleted meanwhile.
 */
export async function keepMember(trx, id) {
  if (!id) return false;
  return Boolean(await trx.selectFrom('user').select('id').where('id', '=', id).forKeyShare().executeTakeFirst());
}

/** Serializes sending, starting, blocking and unblocking for a pair, for the transaction. */
export const lockPair = (trx, a, b) => sql`
  select pg_advisory_xact_lock(hashtextextended(least(${a}::text, ${b}::text) || ':' || greatest(${a}::text, ${b}::text), 0))
`.execute(trx);

/**
 * Whether `from` may write to `to` now: both confirmed and not suspended, neither has
 * blocked the other. Read inside the transaction, after the pair lock.
 */
export async function mayMessage(trx, from, to) {
  if (!to) return false;
  const { rows: [row] } = await sql`
    select count(*) filter (where u."emailVerified" and u."suspendedAt" is null)::int = 2 as members,
      exists (select 1 from block b where (b.blocker_id, b.blocked_id) in ((${from}, ${to}), (${to}, ${from}))) as blocked
    from "user" u where u.id in (${from}, ${to})
  `.execute(trx);
  return row.members && !row.blocked;
}
