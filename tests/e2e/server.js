/*
 * The end-to-end server: what production runs (startServer, the built app, the proxy check),
 * on a database of its own that is dropped on exit. Emails are captured and served on a second
 * port, for the tests only: nothing in server/src knows about it.
 *
 * Started by Playwright (playwright.config.js). Needs `npm run build` and Postgres
 * (TEST_DATABASE_URL, or the local one from compose.yaml).
 */
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createLogger } from '../../server/src/logger.js';
import { startServer } from '../../server/src/server.js';
import { createTestDatabase } from '../../server/test/testDatabase.js';

export const PORT = 4322;
export const MAIL_PORT = 4323;
// Only for this local server: each test sends it with a client address of its own, so tests
// running in parallel don't share per-address limits.
export const PROXY_SECRET = 'e2e-proxy-secret-not-for-production-0123456789';
export const CONTACT_EMAIL = 'owner@example.com';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const database = await createTestDatabase(process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:54329/postgres');
  const emails = [];
  const logger = createLogger(process.env.LOG_LEVEL ?? 'warn');
  const shutDown = await startServer({
    logger,
    webRoot: fileURLToPath(new URL('../../dist', import.meta.url)),
    send: async (email) => { emails.push(email); },
    exit: () => {},
    config: {
      // Development: cookies without Secure, over plain http.
      production: false,
      port: PORT,
      host: '127.0.0.1',
      databaseUrl: database.appUrl,
      origin: `http://localhost:${PORT}`,
      proxySecret: PROXY_SECRET,
      authSecret: 'e2e-auth-secret-not-for-production-0123456789',
      email: {},
      contactEmail: CONTACT_EMAIL,
    },
  });

  // GET /?to=address → the emails sent there, oldest first.
  const mail = createServer((req, res) => {
    const to = new URL(req.url, 'http://localhost').searchParams.get('to');
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(emails.filter((email) => email.to === to)));
  }).listen(MAIL_PORT, '127.0.0.1');

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    mail.close();
    shutDown('SIGTERM');
    // startServer's shutdown closes its own database pool; give it a moment, then drop ours.
    setTimeout(async () => {
      await database.drop().catch(() => {});
      process.exit(0);
    }, 1500);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
