import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { API_PATH } from '../config.js';
import { safeError } from '../logger.js';

const QUIET = new Set(['/health', `${API_PATH}/health`]);

/**
 * One line per request: id, method, route and status. Not the URL (ids and tokens
 * can be in it), headers, cookies or client address.
 */
export function requestLog(logger) {
  return pinoHttp({
    logger,
    genReqId(_req, res) {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    autoLogging: { ignore: (req) => QUIET.has(req.url) },
    // pino-http would otherwise swap in serializers that log the message and every error field.
    wrapSerializers: false,
    serializers: {
      err: safeError,
      req: (req) => ({ id: req.id, method: req.method }),
      res: (res) => ({ status: res.statusCode }),
    },
    customProps: (req) => {
      if (!req.route) return {};
      // The route's pattern, never the URL. Express has reset `baseUrl` by the time this runs.
      const prefix = req.originalUrl.startsWith(`${API_PATH}/`) ? API_PATH : '';
      return { route: `${prefix}${req.route.path}` };
    },
    // Otherwise pino-http makes up an error whose stack points at itself.
    customErrorObject: (_req, res, _error, value) => ({ ...value, err: res.err }),
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      return res.statusCode >= 400 ? 'warn' : 'info';
    },
  });
}
