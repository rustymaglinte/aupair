// npm run moderation -- <command>: see commands.js and docs/MODERATION.md.
import { createDatabase } from '../db/database.js';
import { moderate } from './commands.js';

if (!process.env.DATABASE_URL) {
  process.stderr.write('Set DATABASE_URL (the restricted app login is enough).\n');
  process.exit(2);
}
const db = createDatabase(process.env.DATABASE_URL);
try {
  process.exitCode = await moderate(db, process.argv.slice(2), {
    write: (line) => process.stdout.write(`${line}\n`),
    writeError: (line) => process.stderr.write(`${line}\n`),
    // Piped (into a pager, say), stdout has no width: the terminal's may still be known.
    columns: process.stdout.columns ?? process.stderr.columns ?? Number(process.env.COLUMNS),
  });
} finally {
  await db.destroy();
}
