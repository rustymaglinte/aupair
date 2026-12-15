/**
 * A member's own data, as a file. Built from allow-lists like every response: what is left out
 * stays out however the tables grow. Other people appear only by their public names.
 *
 * In: account fields, the draft and published profile, every conversation with the member's
 * messages and those received, their blocks, the reports they made, their sessions.
 * Out: the password hash, tokens, other members' emails, ids and private fields, who blocked
 * them, report evidence, moderators' notes, and reports about them.
 */
import { conversationOut } from '../messages/present.js';
import { conversations } from '../messages/queries.js';
import { createProfilesService } from '../profiles/service.js';

const iso = (date) => (date ? new Date(date).toISOString() : null);

export async function exportData(db, user) {
  const me = user.id;
  const [account, profile, threads, blocks, reports, sessions] = await Promise.all([
    db.selectFrom('user as u').leftJoin('email_change as ec', 'ec.user_id', 'u.id')
      .select(['u.id', 'u.accountType', 'u.firstName', 'u.lastName', 'u.email', 'u.language', 'u.createdAt', 'u.adultConfirmedAt', 'ec.new_email', 'ec.created_at as change_requested_at'])
      .where('u.id', '=', me).executeTakeFirstOrThrow(),
    createProfilesService({ db }).getMine(user),
    conversations(db, me).orderBy('c.created_at').execute(),
    db.selectFrom('block').select(['blocked_id', 'created_at']).where('blocker_id', '=', me).execute(),
    db.selectFrom('report').select(['reason', 'details', 'created_at', 'status']).where('reporter_id', '=', me).orderBy('created_at').execute(),
    db.selectFrom('session').select(['createdAt', 'expiresAt', 'ipAddress', 'userAgent']).where('userId', '=', me).orderBy('createdAt').execute(),
  ]);
  const ids = threads.map((row) => row.id);
  const messages = ids.length ? await db.selectFrom('message').select(['conversation_id', 'sender_id', 'body', 'erased_at', 'created_at'])
    .where('conversation_id', 'in', ids).orderBy('id').execute() : [];

  const nameOf = new Map(threads.map((row) => [row.id, conversationOut(row, [], me).with.name]));
  const nameByUser = new Map(threads.filter((row) => row.other_id).map((row) => [row.other_id, nameOf.get(row.id)]));
  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: account.id,
      role: account.accountType,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      language: account.language,
      createdAt: iso(account.createdAt),
      adultConfirmedAt: iso(account.adultConfirmedAt),
      pendingEmailChange: account.new_email ? { newEmail: account.new_email, requestedAt: iso(account.change_requested_at) } : null,
    },
    profile,
    conversations: threads.map((row) => ({
      with: nameOf.get(row.id) ?? 'Former member',
      startedAt: iso(row.created_at),
      messages: messages.filter((m) => m.conversation_id === row.id).map((m) => ({
        from: m.sender_id === me ? 'me' : 'them',
        text: m.body,
        erased: Boolean(m.erased_at),
        at: iso(m.created_at),
      })),
    })),
    blocks: blocks.map((row) => ({ name: nameByUser.get(row.blocked_id) ?? null, at: iso(row.created_at) })),
    reportsMade: reports.map((row) => ({ reason: row.reason, details: row.details, at: iso(row.created_at), status: row.status })),
    sessions: sessions.map((row) => ({ createdAt: iso(row.createdAt), expiresAt: iso(row.expiresAt), ipAddress: row.ipAddress, userAgent: row.userAgent })),
  };
}
