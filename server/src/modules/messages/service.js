import { detectRisksAfter } from '@aupair/shared/safetyCheck';
import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { consumeAll } from '../../middleware/rateLimit.js';
import { visibleRows } from '../profiles/queries.js';
import { LIMITS } from './limits.js';
import { conversationOut, messageOut } from './present.js';
import { conversations, keepMember, lockMember, lockPair, mayMessage, messages, PAGE_SIZE, THREAD_SIZE } from './queries.js';
import { isMessageId, isUuid } from './schemas.js';

// Someone else's conversation answers exactly like one that doesn't exist.
export const notFound = () => new HttpError(404, 'not_found', 'Not found');
export const cannotMessage = () => new HttpError(403, 'cannot_message', 'You can\'t send messages in this conversation');

// Flagged in this many conversations in a day, a sender is worth an alert (D7).
const ALERT_CONVERSATIONS = 3;

export function createMessagesService({ db, limiter, logger }) {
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

  const byClient = (trx, conversationId, me, clientId) => trx.selectFrom('message')
    .select(['id', 'sender_id', 'body', 'erased_at', 'created_at', 'risks'])
    .where('conversation_id', '=', conversationId).where('sender_id', '=', me).where('client_id', '=', clientId)
    .executeTakeFirst();

  /**
   * Warns, once a day per sender, when their messages were flagged in several conversations:
   * the sender's user id, counts and flag names, never text. The count only claims the alert,
   * so sends at the same moment can't skip it, nor repeat it.
   */
  async function watchFlags(me, risks) {
    const { rows: [{ conversations: count }] } = await sql`
      select count(distinct conversation_id)::int as conversations from message
      where sender_id = ${me} and risks <> '{}' and created_at > now() - interval '1 day'
    `.execute(db);
    if (count < ALERT_CONVERSATIONS) return;
    const { count: alerts } = await limiter.tally(['flagAlert', me], { seconds: 24 * 60 * 60 });
    if (alerts === 1) logger?.warn({ userId: me, conversations: count, risks }, 'A member\'s messages were flagged in several conversations today');
  }

  return {
    get,

    /**
     * Blocks or unblocks the other member of a conversation. Idempotent. Under the pair lock,
     * so a send that started before it either committed already or will find the block.
     */
    async setBlock(me, conversationId, blocked) {
      const row = await find(me, conversationId);
      if (!row.other_id) return;
      await limiter.consume(['blockUser', me], LIMITS.blockUser);
      await db.transaction().execute(async (trx) => {
        await lockMember(trx, me);
        // Deleted meanwhile: there is no one left to block or unblock.
        if (!(await keepMember(trx, row.other_id))) return;
        await lockPair(trx, me, row.other_id);
        if (blocked) {
          await trx.insertInto('block').values({ blocker_id: me, blocked_id: row.other_id })
            .onConflict((conflict) => conflict.doNothing()).execute();
        } else {
          await trx.deleteFrom('block').where('blocker_id', '=', me).where('blocked_id', '=', row.other_id).execute();
        }
      });
    },

    /** Whom the member has blocked, by conversation and public name. */
    async blocks(me) {
      const rows = await conversations(db, me)
        .innerJoin('block as mine', (join) => join.on('mine.blocker_id', '=', me).onRef('mine.blocked_id', '=', 'o.id'))
        .select('mine.created_at as blocked_at')
        .orderBy('blocked_at', 'desc').execute();
      return rows.map((row) => ({ conversationId: row.id, name: conversationOut(row, [], me).with.name, at: new Date(row.blocked_at).toISOString() }));
    },

    /** Messages from others the member hasn't read, in all their conversations. */
    async unreadCount(me) {
      const { rows: [{ unread }] } = await sql`
        select count(*)::int as unread from participant p
        join message m on m.conversation_id = p.conversation_id
        where p.user_id = ${me} and m.sender_id is distinct from ${me} and m.id > p.last_read_id
      `.execute(db);
      return unread;
    },

    /** Marks messages read up to `upTo`, never past the newest one there and never backwards. */
    async read(me, conversationId, upTo) {
      const row = await find(me, conversationId);
      await sql`
        update participant set last_read_id = greatest(last_read_id,
          least(${upTo}::bigint, (select coalesce(max(id), 0) from message where conversation_id = ${row.id})))
        where conversation_id = ${row.id} and user_id = ${me}
      `.execute(db);
    },

    /**
     * Sends once per `clientId`: a retry gets the original message back, whatever its text.
     * The scam flags are the server's. Blocks and suspensions are read again under the pair
     * lock, so once a block has returned, no later send can commit.
     */
    async send(me, conversationId, { text, clientId }) {
      const row = await find(me, conversationId);
      const sent = await byClient(db, row.id, me, clientId);
      if (sent) return messageOut(sent, me);

      const { refund } = await consumeAll(limiter, [
        [['messageUserMinute', me], LIMITS.messageUserMinute],
        [['messageUserDay', me], LIMITS.messageUserDay],
      ]);
      // Read after the sender's last few messages of the past minutes too, so a word split
      // across them is caught, without joining today's message to one from days ago.
      const previous = await db.selectFrom('message').select('body').where('conversation_id', '=', row.id)
        .where('sender_id', '=', me).where('body', 'is not', null).where(sql`created_at > now() - interval '10 minutes'`)
        .orderBy('id', 'desc').limit(4).execute();
      const risks = detectRisksAfter(previous.reverse().map((m) => m.body), text);
      let created = false;
      const message = await db.transaction().execute(async (trx) => {
        await lockMember(trx, me);
        await lockPair(trx, me, row.other_id);
        if (!(await mayMessage(trx, me, row.other_id))) throw cannotMessage();
        const { rows } = await sql`
          insert into message (conversation_id, sender_id, client_id, body, risks)
          values (${row.id}, ${me}, ${clientId}, ${text}, ${risks})
          on conflict (conversation_id, sender_id, client_id) do nothing
          returning id, sender_id, body, erased_at, created_at, risks
        `.execute(trx);
        if (!rows.length) return byClient(trx, row.id, me, clientId);
        created = true;
        await trx.updateTable('conversation').set({ last_message_at: rows[0].created_at }).where('id', '=', row.id).execute();
        // The sender has read what they wrote.
        await trx.updateTable('participant').set({ last_read_id: sql`greatest(last_read_id, ${rows[0].id})` })
          .where('conversation_id', '=', row.id).where('user_id', '=', me).execute();
        return rows[0];
      }).catch(async (error) => {
        await refund();
        throw error;
      });
      if (!created) await refund();
      else if (risks.length) await watchFlags(me, risks).catch((error) => logger?.error({ err: error }, 'Could not count flagged messages'));
      return messageOut(message, me);
    },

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
      const recipient = isUuid(id) ? await visibleRows(db, role, me).where('p.id', '=', id).executeTakeFirst() : null;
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

      const { refund } = await consumeAll(limiter, [
        [['newConversationUser', me], LIMITS.newConversationUser],
        [['newConversationIp', ipKey], LIMITS.newConversationIp],
      ]);
      const created = await db.transaction().execute(async (trx) => {
        await lockMember(trx, me);
        if (!(await keepMember(trx, them))) throw cannotMessage();
        await lockPair(trx, me, them);
        const stillVisible = await visibleRows(trx, role, me).where('p.id', '=', id).executeTakeFirst();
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
        await refund();
        throw error;
      });
      if (created) return get(me, created);
      // Someone started it at the same moment: nothing was created here.
      await refund();
      return open((await existing()).id);
    },
  };
}
