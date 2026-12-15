import { readdir, readFile } from 'node:fs/promises';
import { sql } from 'kysely';
import { Migrator } from 'kysely/migration';

const DIRECTORY = new URL('./migrations/', import.meta.url);
const FILE_NAME = /^\d{4}_[a-z0-9_]+\.sql$/;

/** Supplies the SQL files to Kysely's Migrator, which records, orders and locks them. */
export function sqlMigrations(directory = DIRECTORY) {
  return {
    async getMigrations() {
      const files = (await readdir(directory)).filter((file) => file.endsWith('.sql'));
      const badName = files.find((file) => !FILE_NAME.test(file));
      if (badName) throw new Error(`Migration files are named NNNN_name.sql: ${badName}`);

      return Object.fromEntries(await Promise.all(files.sort().map(async (file) => {
        const statements = await readFile(new URL(file, directory), 'utf8');
        return [file.slice(0, -4), { up: (db) => sql.raw(statements).execute(db) }];
      })));
    },
  };
}

/** Applies what is pending. Resolves with the names applied; throws if any failed. */
export async function migrateToLatest(db, { directory } = {}) {
  const migrator = new Migrator({ db, provider: sqlMigrations(directory) });
  const { error, results = [] } = await migrator.migrateToLatest();
  if (error) throw error;
  return results.filter((result) => result.status === 'Success').map((result) => result.migrationName);
}
