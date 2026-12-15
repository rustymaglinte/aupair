import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { assertRestrictedRole, checkDatabase, createDatabase } from './db/database.js';
import { deleteExpired } from './db/cleanup.js';
import { createMailer } from './email/mailer.js';
import { consoleTransport, resendTransport } from './email/transports.js';
import { createLogger } from './logger.js';
import { createAuthModule } from './modules/auth/index.js';

const SHUTDOWN_MS = 10000;
// Requests get this long to finish, then their connections are closed.
const DRAIN_MS = 4000;
const CLEANUP_MS = 60 * 60 * 1000;

let config;
try {
  config = loadConfig();
} catch (error) {
  createLogger().fatal(error.message); // Names settings, never their values.
  process.exit(1);
}

const logger = createLogger(config.logLevel);
const db = createDatabase(config.databaseUrl, { logger });

if (config.production) {
  try {
    await assertRestrictedRole(db);
  } catch (error) {
    logger.fatal({ err: error }, 'Refusing to start: database unreachable, or DATABASE_URL is not the restricted app role');
    await db.destroy();
    process.exit(1);
  }
}

const mail = createMailer({
  origin: config.origin,
  logger,
  send: config.production ? resendTransport(config.email) : consoleTransport(),
});
const auth = createAuthModule({
  db,
  secret: config.authSecret,
  origin: config.origin,
  production: config.production,
  mail,
  logger,
});

const app = createApp({
  logger,
  origin: config.origin,
  proxySecret: config.proxySecret,
  checkDatabase: () => checkDatabase(db),
  routers: [auth.router],
});

const cleanup = setInterval(() => {
  deleteExpired(db).catch((error) => logger.error({ err: error }, 'Cleanup failed'));
}, CLEANUP_MS);
cleanup.unref();
const server = app.listen({ port: config.port, host: config.host }, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'Could not start listening');
    process.exit(1);
  }
  logger.info({ port: server.address().port }, 'Listening');
});

// Railway and Docker send SIGTERM, then kill the process.
let stopping = false;
// So a busy keep-alive client moves on instead of holding this process open.
server.prependListener('request', (_req, res) => {
  if (stopping) res.setHeader('Connection', 'close');
});

function shutDown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_MS).unref();
  clearInterval(cleanup);
  const drain = setTimeout(() => server.closeAllConnections(), DRAIN_MS);
  server.close(async () => {
    clearTimeout(drain);
    await auth.settled();
    await mail.flush();
    await db.destroy();
    logger.info('Stopped');
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
