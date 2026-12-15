import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { assertRestrictedRole, checkDatabase, createDatabase } from './db/database.js';
import { deleteExpired } from './db/cleanup.js';
import { createMailer } from './email/mailer.js';
import { consoleTransport, resendTransport } from './email/transports.js';
import { createAccountModule } from './modules/account/index.js';
import { createAuthModule } from './modules/auth/index.js';
import { createContactModule } from './modules/contact/index.js';
import { createContentModule } from './modules/content/index.js';
import { createMessagesModule } from './modules/messages/index.js';
import { createProfilesModule } from './modules/profiles/index.js';
import { createSafetyModule } from './modules/safety/index.js';

// Long enough for accepted emails to go out, Resend's retries included: they were promised
// with a 202. Railway's draining time must be longer (docs/backend/PHASE_6_PRODUCTION.md).
const SHUTDOWN_MS = 25000;
// Requests get this long to finish, then their connections are closed.
const DRAIN_MS = 4000;
const CLEANUP_MS = 60 * 60 * 1000;
// The built app (`npm run build`), served after the API when it is there.
const DIST = fileURLToPath(new URL('../../dist', import.meta.url));

/**
 * Starts the server. `send` replaces the email transport (tests); `exit` is process.exit.
 * Resolves to `shutDown(signal)`, which stops taking requests, finishes the work already
 * accepted, sends its emails and exits.
 */
export async function startServer({ config, logger, send, exit = (code) => process.exit(code), webRoot = existsSync(DIST) ? DIST : undefined }) {
  const db = createDatabase(config.databaseUrl, { logger });

  if (config.production) {
    try {
      await assertRestrictedRole(db);
    } catch (error) {
      logger.fatal({ err: error }, 'Refusing to start: database unreachable, or DATABASE_URL is not the restricted app role');
      await db.destroy();
      exit(1);
      return null;
    }
  }

  const mail = createMailer({
    origin: config.origin,
    logger,
    send: send ?? (config.production ? resendTransport(config.email) : consoleTransport()),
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
    production: config.production,
    webRoot,
    checkDatabase: () => checkDatabase(db),
    routers: [
      auth.router,
      createContentModule({ production: config.production }).router,
      createProfilesModule({ db, auth: auth.auth, secret: config.authSecret }).router,
      createMessagesModule({ db, auth: auth.auth, secret: config.authSecret, logger }).router,
      createSafetyModule({ db, auth: auth.auth, secret: config.authSecret }).router,
      createAccountModule({ db, authModule: auth, secret: config.authSecret, mail, logger }).router,
      createContactModule({ db, secret: config.authSecret, mail, contactEmail: config.contactEmail, logger }).router,
    ],
  });

  const cleanup = setInterval(() => {
    deleteExpired(db).catch((error) => logger.error({ err: error }, 'Cleanup failed'));
  }, CLEANUP_MS);
  cleanup.unref();
  const server = app.listen({ port: config.port, host: config.host }, (error) => {
    if (error) {
      logger.fatal({ err: error }, 'Could not start listening');
      exit(1);
      return;
    }
    logger.info({ port: server.address().port }, 'Listening');
  });

  let stopping = false;
  // So a busy keep-alive client moves on instead of holding this process open.
  server.prependListener('request', (_req, res) => {
    if (stopping) res.setHeader('Connection', 'close');
  });

  return function shutDown(signal) {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'Shutting down');
    setTimeout(() => {
      logger.error('Shutdown took too long: accepted work may be lost');
      exit(1);
    }, SHUTDOWN_MS).unref();
    clearInterval(cleanup);
    const drain = setTimeout(() => server.closeAllConnections(), DRAIN_MS);
    server.close(async () => {
      clearTimeout(drain);
      // Handlers of connections closed by force may still be running: they get no new work.
      auth.stop();
      await auth.settled();
      await mail.flush();
      await db.destroy();
      logger.info('Stopped');
    });
    server.closeIdleConnections();
  };
}
