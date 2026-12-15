import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { visibleRows } from '../profiles/queries.js';
import { LIMITS } from './limits.js';
import { conversationOut } from './present.js';
import { conversations, lockPair, mayMessage, messages, PAGE_SIZE, THREAD_SIZE } from './queries.js';
import { isMessageId, isUuid } from './schemas.js';

// Someone else's conversation answers exactly like one that doesn't exist.
export const notFound = () => new HttpError(404, 'not_found', 'Not found');
export const cannotMessage = () => new HttpError(403, 'cannot_message', 'You can\'t send messages in this conversation');

export function createMessagesService({ db, limiter }) {
  /** One of the member's conversations, or a 404. */
  async function find(me, id) {
    const row = isUuid(id) ? await conversations(db, me).where('c.id', '=', id).executeTakeFirst() : null;
    if (!row) throw notFound();
    return row;
  }

  async function get(me, id, { before } = {}) {
    const row = await find(me, id);
    const page = await messages(db, row.id, { before: isMessageId(before) ? before : before == null ? null : '0', limit: THREAD_SIZE + 1 });
    const more = page.length > THREAD_SIZE;
    const shown = page.slice(0, THREAD_SIZE);
    return conversationOut(row, shown, me, { olderCursor: more ? String(shown.at(-1).id) : undefined });
  }

  return {
    get,

    /** A page of the member's conversations, newest first, each with its last message. */
    async list(me, { page = 1 } = {}) {
      const mine = conversations(db, me);
      const [{ total }, rows] = await Promise.all([
        mine.clearSelect().select(sql`count(*)::int`.as('total')).executeTakeFirst(),
        mine.orderBy(sql`coalesce(c.last_message_at, c.created_at)`, 'desc').orderBy('c.id')
          .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE).execute(),
      ]);
      const items = await Promise.all(rows.map(async (row) => conversationOut(row, await messages(db, row.id, { limit: 1 }), me)));
      return { items, total, page, pageSize: PAGE_SIZE };
    },

    /**
     * The conversation with the member behind a public profile, started if there is none.
     * Only one exists per pair, however many start at once. Starting counts against the
     * limits only when one is created.
     */
    async start(me, { id, role }, { ipKey }) {
      const recipient = isUuid(id) ? await visibleRows(db, role).where('p.id', '=', id).executeTakeFirst() : null;
      if (!recipient) throw notFound();
      const them = recipient.user_id;
      if (them === me) throw new HttpError(400, 'self', 'You can\'t message yourself');

      const pair = sql`least(${me}::text, ${them}::text), greatest(${me}::text, ${them}::text)`;
      const existing = () => db.selectFrom('conversation').select('id')
        .where(sql`(member_low, member_high)`, '=', sql`(${pair})`).executeTakeFirst();
      // Starting one the other member started opens it for this one too.
      const open = async (conversationId) => {
        await db.updateTable('participant').set({ opened_at: sql`coalesce(opened_at, now())` })
          .where('conversation_id', '=', conversationId).where('user_id', '=', me).execute();
        return get(me, conversationId);
      };
      const found = await existing();
      if (found) return open(found.id);

      const spent = [
        [['newConversationUser', me], await limiter.consume(['newConversationUser', me], LIMITS.newConversationUser)],
        [['newConversationIp', ipKey], await limiter.consume(['newConversationIp', ipKey], LIMITS.newConversationIp)],
      ];
      const created = await db.transaction().execute(async (trx) => {
        await lockPair(trx, me, them);
        const stillVisible = await visibleRows(trx, role).where('p.id', '=', id).executeTakeFirst();
        if (!stillVisible || !(await mayMessage(trx, me, them))) throw cannotMessage();
        const { rows } = await sql`
          insert into conversation (member_low, member_high, created_by) values (${pair}, ${me})
          on conflict (member_low, member_high) do nothing returning id
        `.execute(trx);
        if (!rows.length) return null;
        await trx.insertInto('participant').values([
          { conversation_id: rows[0].id, user_id: me, opened_at: sql`now()` },
          { conversation_id: rows[0].id, user_id: them },
        ]).execute();
        return rows[0].id;
      }).catch(async (error) => {
        await Promise.all(spent.map(([key, window]) => limiter.refund(key, window)));
        throw error;
      });
      if (created) return get(me, created);
      // Someone started it at the same moment: nothing was created here.
      await Promise.all(spent.map(([key, window]) => limiter.refund(key, window)));
      return open((await existing()).id);
    },
  };
}
