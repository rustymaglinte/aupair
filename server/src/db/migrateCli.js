// npm run db:migrate — runs as the schema owner, before the new version starts.
import { createLogger } from '../logger.js';
import { createDatabase } from './database.js';
import { migrateToLatest } from './migrate.js';

const logger = createLogger();
const url = process.env.MIGRATION_DATABASE_URL;

if (!url) {
  logger.fatal('MIGRATION_DATABASE_URL is not set (the schema owner, not the app role)');
  process.exitCode = 1;
} else {
  const db = createDatabase(url, { logger });
  try {
    const applied = await migrateToLatest(db);
    logger.info({ applied }, applied.length ? 'Migrations applied' : 'Already up to date');
  } catch (error) {
    // Unlike request errors, the message is needed here and comes from our own SQL.
    logger.fatal({ err: error, reason: error.message }, 'Migration failed, nothing was applied');
    process.exitCode = 1;
  } finally {
    await db.destroy();
  }
}
