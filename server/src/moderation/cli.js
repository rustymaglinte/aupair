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
    columns: process.stdout.columns,
  });
} finally {
  await db.destroy();
}
