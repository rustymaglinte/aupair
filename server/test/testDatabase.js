import { randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { createDatabase } from '../src/db/database.js';
import { migrateToLatest } from '../src/db/migrate.js';

/**
 * An empty migrated database of its own, with the two connections production has:
 * `owner` (migrations) and `app` (the restricted login the server uses).
 */
export async function createTestDatabase(adminUrl) {
  const id = randomBytes(6).toString('hex');
  const name = `aupair_test_${id}`;
  const login = `aupair_test_app_${id}`;
  const password = randomBytes(16).toString('hex');

  const admin = createDatabase(adminUrl);
  await sql.raw(`create database ${name}`).execute(admin);

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const owner = createDatabase(url.href);
  await migrateToLatest(owner);

  await sql.raw(`create role ${login} login password '${password}' in role aupair_app`).execute(admin);
  url.username = login;
  url.password = password;
  const app = createDatabase(url.href);

  return {
    owner,
    app,
    appUrl: url.href,
    async drop() {
      await app.destroy();
      await owner.destroy();
      await sql.raw(`drop database if exists ${name} with (force)`).execute(admin);
      await sql.raw(`drop role if exists ${login}`).execute(admin);
      await admin.destroy();
    },
  };
}
