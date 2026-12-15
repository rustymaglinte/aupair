import { sql } from 'kysely';
import { HttpError } from '../../middleware/errors.js';
import { consumeAll } from '../../middleware/rateLimit.js';
import { LIMITS } from '../messages/limits.js';
import { conversationOut, publicName } from '../messages/present.js';
import { conversations, lockMember, messages } from '../messages/queries.js';
import { isUuid } from '../messages/schemas.js';
import { notFound } from '../messages/service.js';

const EVIDENCE_MESSAGES = 50;
// Every flagged message from the reported member, however long ago: later filler can't push
// the scam out of the evidence.
const FLAGGED_MESSAGES = 200;

export function createSafetyService({ db, limiter }) {
  return {
    /**
     * Files a report on the other member of a conversation, with a snapshot of the evidence,
     * so erasing messages or deleting an account can't destroy it. One open report per
     * conversation and reporter: another changes nothing. The reporter never sees it again.
     */
    async report(me, conversationId, { reason, details }, { ipKey }) {
      const row = isUuid(conversationId) ? await conversations(db, me).where('c.id', '=', conversationId).executeTakeFirst() : null;
      if (!row) throw notFound();
      const open = await db.selectFrom('report').select('id')
        .where('reporter_id', '=', me).where('conversation_id', '=', row.id).where('status', '=', 'open').executeTakeFirst();
      if (open) return;
      // Only someone who wrote can be reported: an empty thread holds nothing to act on. A
      // member who deleted their account after writing still can: their messages remain.
      const wrote = await db.selectFrom('message').select('id').where('conversation_id', '=', row.id)
        .where('sender_id', 'is distinct from', me).limit(1).executeTakeFirst();
      if (!wrote) return;

      const { refund } = await consumeAll(limiter, [[['reportUser', me], LIMITS.reportUser], [['reportIp', ipKey], LIMITS.reportIp]]);
      // From whoever isn't the reporter: after the reported member deletes their account, their
      // messages have no sender left, and they are still the evidence.
      const flaggedFromThem = db.selectFrom('message')
        .select(['id', 'sender_id', 'body', 'erased_at', 'created_at', 'risks'])
        .where('conversation_id', '=', row.id).where('sender_id', 'is distinct from', me).where(sql`risks <> '{}'`)
        .orderBy('id').limit(FLAGGED_MESSAGES).execute();
      const [recent, flagged, reporter, profile] = await Promise.all([
        messages(db, row.id, { limit: EVIDENCE_MESSAGES }),
        flaggedFromThem,
        db.selectFrom('user as u').leftJoin('family_profile as fp', 'fp.user_id', 'u.id').where('u.id', '=', me)
          .select(['u.firstName', 'u.lastName', 'u.accountType as role', 'fp.name as familyName']).executeTakeFirst(),
        row.other_id ? db.selectFrom(row.other_role === 'family' ? 'family_profile' : 'au_pair_profile')
          .select('bio').where('user_id', '=', row.other_id).executeTakeFirst() : null,
      ]);
      // Deleted a moment ago: as for any request without an account.
      if (!reporter) {
        await refund();
        throw new HttpError(401, 'unauthorized', 'Not signed in');
      }
      // Names as each member saw the other: public names only, never emails or addresses.
      const evidence = {
        reporter: { id: me, name: publicName(reporter) },
        reported: { id: row.other_id, name: conversationOut(row, [], me).with.name, role: row.other_role, bio: profile?.bio ?? null },
        messages: [...new Map([...flagged, ...recent].map((message) => [String(message.id), message])).values()]
          .sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)).map((message) => ({
          from: message.sender_id === me ? 'reporter' : 'reported',
          text: message.body,
          at: new Date(message.created_at).toISOString(),
          risks: message.risks,
        })),
      };
      const stored = await db.transaction().execute(async (trx) => {
        await lockMember(trx, me);
        const { rows } = await sql`
          insert into report (reporter_id, reported_id, conversation_id, reason, details, evidence)
          values (${me}, ${row.other_id}, ${row.id}, ${reason}, ${details || null}, ${JSON.stringify(evidence)}::jsonb)
          on conflict (reporter_id, conversation_id) where status = 'open' do nothing
          returning id
        `.execute(trx);
        return rows.length > 0;
      }).catch(async (error) => {
        await refund();
        throw error;
      });
      if (!stored) await refund();
    },
  };
}
