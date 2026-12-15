import { Kysely, PostgresDialect, sql } from 'kysely';
import pg from 'pg';

export function createDatabase(connectionString, { logger } = {}) {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    idle_in_transaction_session_timeout: 15000,
    // The server's timeouts can't help when the network drops a connection silently: then only
    // the client notices, by its own timeout, and keep-alive probes find dead idle connections.
    query_timeout: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });
  // Without a listener, a dropped idle connection crashes the process.
  pool.on('error', (error) => logger?.error({ err: error }, 'Idle database connection failed'));
  // The same while one is checked out: the pool only listens to idle ones. The query still rejects.
  pool.on('connect', (client) => {
    client.on('error', (error) => logger?.error({ err: error }, 'Database connection failed'));
  });
  return new Kysely({ dialect: new PostgresDialect({ pool }) });
}

export async function checkDatabase(db) {
  await sql`select 1`.execute(db);
}

/** The app must not be able to change the schema: that is what limits the damage of an injection. */
export async function assertRestrictedRole(db) {
  const { rows } = await sql`
    select r.rolsuper
        or r.rolcreaterole
        or has_schema_privilege(current_user, 'public', 'CREATE') as privileged
    from pg_roles r
    where r.rolname = current_user
  `.execute(db);
  if (rows[0]?.privileged !== false) {
    throw new Error('DATABASE_URL must use the restricted app role, not the owner');
  }
}
