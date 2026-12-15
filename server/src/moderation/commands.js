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
function printedPieces(text, max) {
  const chars = [...String(text ?? '')];
  const pieces = [];
  let length = 0;
  let previous = '';
  let marks = 0;
  for (const char of chars) {
    // A space after a space, and blank symbols (braille blank), too: padding can't wrap.
    let blank = (char === ' ' && previous === ' ') || char === '\u2800';
    // A mark with no letter under it, or a third one stacked, can print as nothing.
    if (/\p{M}/u.test(char)) {
      marks += 1;
      blank ||= marks > 2 || !/[\p{L}\p{N}\p{M}]/u.test(previous);
    } else marks = 0;
    const piece = blank || /[\\\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]|[^\P{Zs} ]/u.test(char)
      ? (char === '\\' ? '\\\\' : `\\u{${char.codePointAt(0).toString(16)}}`)
      : char;
    // The cap is on what is printed, escapes included.
    if (length + piece.length > max) break;
    pieces.push(piece);
    length += piece.length;
    previous = piece === char ? char : '';
  }
  return { pieces, more: chars.length - pieces.length };
}

export function printable(text, max = MAX_PRINTED) {
  const { pieces, more } = printedPieces(text, max);
  return more ? `${pieces.join('')}…(${more} more)` : pieces.join('');
}

// Every line of member text starts with this, so none can pass for a line of the output.
const MEMBER_LINE = '    | ';

/**
 * Member text on lines of its own, each short enough not to wrap in a terminal `columns` wide,
 * so a long text can't wrap a made-up line into view. Anything but ASCII counts as two columns.
 * With no usable width (piped into a pager, say), a narrow one is assumed.
 */
function memberLines(text, { max = MAX_PRINTED, columns } = {}) {
  const width = Math.max(10, (Number.isFinite(columns) && columns > 0 ? columns : 60) - MEMBER_LINE.length);
  const { pieces, more } = printedPieces(text, max);
  if (more) pieces.push(`…(${more} more)`);
  const lines = [];
  let line = '';
  let used = 0;
  for (const piece of pieces) {
    const size = [...piece].reduce((sum, char) => sum + (char.codePointAt(0) < 0x80 ? 1 : 2), 0);
    // A mark stays with its letter: at the start of a line it would sit on the prefix.
    if (used + size > width && line && !/^\p{M}/u.test(piece)) {
      lines.push(line);
      line = '';
      used = 0;
    }
    line += piece;
    used += size;
  }
  lines.push(line);
  return lines.map((part) => MEMBER_LINE + part);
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

  async show(db, write, [reportId], { columns }) {
    const report = await db.selectFrom('report').selectAll().where('id', '=', id(reportId, 'report')).executeTakeFirst();
    if (!report) throw new UsageError('No such report.');
    const { reporter, reported, messages } = report.evidence;
    // Whatever a member wrote is on lines of its own after "    | ", so it can't pass for output.
    const member = (text, max) => memberLines(text, { max, columns }).forEach((line) => write(line));
    write(`Report ${report.id}: ${report.reason}, ${report.status}, ${age(report.created_at)} ago`);
    write(`Reported: user ${reported?.id ?? 'deleted'} (${reported?.role ?? '?'})`);
    member(reported?.name ?? 'former member', 100);
    write(`Reporter: user ${reporter?.id ?? 'deleted'}`);
    member(reporter?.name ?? 'former member', 100);
    if (report.details) {
      write('Details:');
      member(report.details);
    }
    if (reported?.bio) {
      write('Their bio:');
      member(reported.bio);
    }
    write(`Last ${messages.length} messages:`);
    for (const m of messages) {
      write(`  ${m.at} ${m.from}${m.risks.length ? ` [${m.risks.join(',')}]` : ''}${m.text == null ? ' (erased)' : ''}`);
      if (m.text != null) member(m.text);
    }
    if (report.resolution) {
      write('Resolution:');
      member(report.resolution);
    }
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
      // The member's row before the report's, in the order an account deletion takes them
      // (its cascade reaches the report): the two can't deadlock.
      const named = await trx.selectFrom('report').select('reported_id').where('id', '=', id(reportId, 'report')).executeTakeFirst();
      if (named?.reported_id) await trx.selectFrom('user').select('id').where('id', '=', named.reported_id).forUpdate().execute();
      const report = await openReport(trx, reportId);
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

/** Runs one command. Resolves to the exit code; `write` prints a line, `columns` is the terminal's width. */
export async function moderate(db, args, { write, writeError = write, columns }) {
  const [name, ...rest] = args;
  if (!Object.hasOwn(COMMANDS, name ?? '')) {
    writeError(USAGE);
    return 2;
  }
  try {
    await COMMANDS[name](db, write, rest, { columns });
    return 0;
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    writeError(error.message);
    return 1;
  }
}
