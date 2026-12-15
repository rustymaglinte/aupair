import { sql } from 'kysely';
import { SESSION_MAX_SECONDS } from '../modules/auth/auth.js';

const UNCONFIRMED_DAYS = 7;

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
}
