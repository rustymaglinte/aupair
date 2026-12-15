import express from 'express';
import helmet from 'helmet';
import { API_PATH } from './config.js';
import { handleErrors, notFound } from './middleware/errors.js';
import { trustProxy } from './middleware/proxy.js';
import { requestLog } from './middleware/requestLog.js';
import { sameOrigin } from './middleware/sameOrigin.js';
import { livenessRouter, readinessRouter } from './modules/health/routes.js';

const BODY_LIMIT = '64kb'; // Also the most a keepalive fetch (the autosave on leaving) can send.

/**
 * Builds the app without starting it. `routers` are mounted under the API path, behind the
 * proxy check, the origin check and the body parser. Better Auth has no handler of its own
 * here (see modules/auth/auth.js), so nothing needs to run before the parser.
 */
export function createApp({ logger, checkDatabase, readyTimeoutMs, origin, proxySecret, routers = [] }) {
  const app = express();
  app.disable('x-powered-by');

  app.use(requestLog(logger));
  app.use(helmet());
  app.use(readinessRouter({ checkDatabase, timeoutMs: readyTimeoutMs })); // Railway calls this directly, not through the proxy.
  app.use(trustProxy(proxySecret));

  app.use(API_PATH, (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(API_PATH, livenessRouter());
  app.use(API_PATH, sameOrigin(origin));
  app.use(API_PATH, express.json({ limit: BODY_LIMIT }));
  for (const router of routers) app.use(API_PATH, router);

  app.use(notFound);
  app.use(handleErrors);
  return app;
}
