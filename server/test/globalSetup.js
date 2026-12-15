import { checkDatabase, createDatabase } from '../src/db/database.js';

// The local default is the database in compose.yaml.
const LOCAL = 'postgres://postgres:postgres@127.0.0.1:54329/postgres';

/** Fails with instructions rather than skipping: a skipped database test proves nothing. */
export default async function setup({ provide }) {
  const url = process.env.TEST_DATABASE_URL ?? LOCAL;
  const db = createDatabase(url);
  try {
    await checkDatabase(db);
  } catch (cause) {
    throw new Error('The server tests need Postgres: run `npm run db:up`, or set TEST_DATABASE_URL.', { cause });
  } finally {
    await db.destroy();
  }
  provide('databaseUrl', url);
}
