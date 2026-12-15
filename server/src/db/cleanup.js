import { sql } from 'kysely';
import { SESSION_MAX_SECONDS } from '../modules/auth/auth.js';

const UNCONFIRMED_DAYS = 7;
// D10, to confirm with a lawyer. The audit log's matches it in migration 0007.
const RETENTION_MONTHS = 12;
const EMPTY_CONVERSATION_DAYS = 30;

/** Deletes what has expired, and sign-ups nobody confirmed (we keep no data we don't need). */
export async function deleteExpired(db) {
  await sql`
    delete from "session"
    where "expiresAt" < now() or "createdAt" < now() - make_interval(secs => ${SESSION_MAX_SECONDS})
  `.execute(db);
  await sql`delete from "verification" where "expiresAt" < now()`.execute(db);
  await sql`delete from rate_limit where reset_at < now()`.execute(db);
  await sql`
    delete from "user"
    where not "emailVerified" and "createdAt" < now() - make_interval(days => ${UNCONFIRMED_DAYS})
  `.execute(db);
  await sql`delete from email_change where expires_at < now()`.execute(db);
  // Closed reports, with their evidence, 12 months after closing (D10). Open ones never.
  await sql`
    delete from report
    where status <> 'open' and resolved_at < now() - make_interval(months => ${RETENTION_MONTHS})
  `.execute(db);
  // The app can't delete audit entries itself: this function removes those over 12 months old.
  await sql`select purge_audit_log()`.execute(db);
  // Opened and never written in: nothing in them for anyone.
  await sql`
    delete from conversation
    where last_message_at is null and created_at < now() - make_interval(days => ${EMPTY_CONVERSATION_DAYS})
  `.execute(db);
}
