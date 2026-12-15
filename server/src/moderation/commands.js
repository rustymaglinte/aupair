/**
 * The owner's moderation commands (D8). No HTTP route reaches them. Each change writes
 * the audit log in the same transaction: ids and event names only.
 */
import { sql } from 'kysely';

const ACTOR = 'moderation-cli';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const USAGE = `Usage: npm run moderation -- <command>
  list [--all]               open reports (--all: every report): id, age, reason, flags
  show <report>              the evidence of a report
  dismiss <report> "<note>"  closes it, changing nothing else
  suspend <report> "<note>"  suspends the reported member, ends their sessions, closes it
  unsuspend <user>           lifts a suspension`;

const MAX_PRINTED = 500;

/**
 * Text written by members, made safe for a terminal: control, text-direction and invisible
 * characters (an ANSI escape, a right-to-left override) and every space but the plain one
 * are shown as \u{…}, and a backslash as \\, so nothing can pass for an escape. Capped, so
 * padding can't wrap a fake line into view.
 */
export function printable(text, max = MAX_PRINTED) {
  const chars = [...String(text ?? '')];
  let shown = '';
  let used = 0;
  for (const char of chars) {
    // A space after a space, and blank symbols (braille blank), too: padding can't wrap.
    const blank = (char === ' ' && shown.endsWith(' ')) || char === '\u2800';
    const piece = blank || /[\\\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]|[^\P{Zs} ]/u.test(char)
      ? (char === '\\' ? '\\\\' : `\\u{${char.codePointAt(0).toString(16)}}`)
      : char;
    // The cap is on what is printed, escapes included.
    if (shown.length + piece.length > max) break;
    shown += piece;
    used += 1;
  }
  return used < chars.length ? `${shown}…(${chars.length - used} more)` : shown;
}

function age(date) {
  const hours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  return hours < 48 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

const flags = (evidence) => [...new Set((evidence?.messages ?? []).filter((m) => m.from === 'reported').flatMap((m) => m.risks))];

class UsageError extends Error {}

function note(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed || trimmed.length > 1000) throw new UsageError('A note of 1 to 1,000 characters is required.');
  return trimmed;
}

function id(text, what) {
  if (!UUID.test(text ?? '')) throw new UsageError(`Give the ${what}'s id.`);
  return text;
}

async function openReport(trx, reportId) {
  const report = await trx.selectFrom('report').selectAll().where('id', '=', reportId).forUpdate().executeTakeFirst();
  if (!report) throw new UsageError('No such report.');
  if (report.status !== 'open') throw new UsageError(`That report is already ${report.status}.`);
  return report;
}

const audit = (trx, event, subjectId) => trx.insertInto('audit_log').values({ actor: ACTOR, event, subject_id: subjectId }).execute();

const COMMANDS = {
  async list(db, write, [option]) {
    const all = option === '--all';
    const reports = await db.selectFrom('report').select(['id', 'created_at', 'reason', 'status', 'evidence'])
      .$if(!all, (query) => query.where('status', '=', 'open')).orderBy('created_at').execute();
    if (!reports.length) return write(all ? 'No reports.' : 'No open reports.');
    for (const r of reports) {
      write([r.id, age(r.created_at).padStart(4), r.reason.padEnd(11), flags(r.evidence).join(',') || '-', ...(all ? [r.status] : [])].join('  '));
    }
  },

  async show(db, write, [reportId]) {
    const report = await db.selectFrom('report').selectAll().where('id', '=', id(reportId, 'report')).executeTakeFirst();
    if (!report) throw new UsageError('No such report.');
    const { reporter, reported, messages } = report.evidence;
    write(`Report ${report.id}: ${report.reason}, ${report.status}, ${age(report.created_at)} ago`);
    // Whatever a member wrote comes after "| ", so it can't pass for a line of this output.
    write(`Reported: user ${reported?.id ?? 'deleted'} (${reported?.role ?? '?'}) | ${printable(reported?.name ?? 'former member', 100)}`);
    write(`Reporter: user ${reporter?.id ?? 'deleted'} | ${printable(reporter?.name ?? 'former member', 100)}`);
    if (report.details) write(`Details | ${printable(report.details)}`);
    if (reported?.bio) write(`Their bio | ${printable(reported.bio)}`);
    write(`Last ${messages.length} messages:`);
    for (const m of messages) {
      write(`  ${m.at} ${m.from.padEnd(8)} ${m.risks.length ? `[${m.risks.join(',')}] ` : ''}| ${m.text == null ? '(erased)' : printable(m.text)}`);
    }
    if (report.resolution) write(`Resolution | ${printable(report.resolution)}`);
  },

  async dismiss(db, write, [reportId, text]) {
    const resolution = note(text);
    await db.transaction().execute(async (trx) => {
      const report = await openReport(trx, id(reportId, 'report'));
      await trx.updateTable('report').set({ status: 'dismissed', resolved_at: sql`now()`, resolution }).where('id', '=', report.id).execute();
      await audit(trx, 'report.dismissed', report.id);
    });
    write('Dismissed.');
  },

  async suspend(db, write, [reportId, text]) {
    const resolution = note(text);
    const suspended = await db.transaction().execute(async (trx) => {
      const report = await openReport(trx, id(reportId, 'report'));
      if (report.reported_id) {
        // In one transaction with ending the sessions: sign-in checks again after making one.
        await trx.updateTable('user').set({ suspendedAt: sql`coalesce("suspendedAt", now())` }).where('id', '=', report.reported_id).execute();
        await trx.deleteFrom('session').where('userId', '=', report.reported_id).execute();
        // And the reset links already sent, as a new password would (migration 0003).
        await trx.deleteFrom('verification').where('value', '=', report.reported_id).execute();
        await audit(trx, 'member.suspended', report.reported_id);
      }
      await trx.updateTable('report').set({ status: 'actioned', resolved_at: sql`now()`, resolution }).where('id', '=', report.id).execute();
      await audit(trx, 'report.actioned', report.id);
      return Boolean(report.reported_id);
    });
    write(suspended ? 'Suspended, and the report closed.' : 'The account no longer exists; the report is closed.');
  },

  async unsuspend(db, write, [userId]) {
    if (!userId || userId.length > 100) throw new UsageError('Give the user id.');
    const lifted = await db.transaction().execute(async (trx) => {
      const { numUpdatedRows } = await trx.updateTable('user').set({ suspendedAt: null })
        .where('id', '=', userId).where('suspendedAt', 'is not', null).executeTakeFirst();
      if (numUpdatedRows) await audit(trx, 'member.unsuspended', userId);
      return numUpdatedRows > 0n;
    });
    write(lifted ? 'Suspension lifted.' : 'No suspended member with that id.');
  },
};

/** Runs one command. Resolves to the exit code; `write` prints a line. */
export async function moderate(db, args, { write, writeError = write }) {
  const [name, ...rest] = args;
  if (!Object.hasOwn(COMMANDS, name ?? '')) {
    writeError(USAGE);
    return 2;
  }
  try {
    await COMMANDS[name](db, write, rest);
    return 0;
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    writeError(error.message);
    return 1;
  }
}
