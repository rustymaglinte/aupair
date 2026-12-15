import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { assertRestrictedRole, checkDatabase, createDatabase } from './db/database.js';
import { createLogger } from './logger.js';

const SHUTDOWN_MS = 10000;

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

const app = createApp({
  logger,
  origin: config.origin,
  proxySecret: config.proxySecret,
  checkDatabase: () => checkDatabase(db),
});
const server = app.listen({ port: config.port, host: config.host }, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'Could not start listening');
    process.exit(1);
  }
  logger.info({ port: server.address().port }, 'Listening');
});

// Railway and Docker send SIGTERM, then kill the process.
let stopping = false;
function shutDown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_MS).unref();
  server.close(async () => {
    await db.destroy();
    logger.info('Stopped');
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
