import { Router } from 'express';
import { HttpError } from '../../middleware/errors.js';

const READY_CACHE_MS = 1000;

/**
 * For Railway's deploy check: up, and able to reach the database. It's public and skips
 * the proxy, so however often it's called it queries at most once a second.
 */
export function readinessRouter({ checkDatabase, cacheMs = READY_CACHE_MS }) {
  const router = Router();
  let last = null;
  const check = () => {
    if (!last || (last.done && Date.now() - last.at >= cacheMs)) {
      const entry = { done: false };
      entry.result = Promise.resolve().then(checkDatabase).finally(() => {
        entry.done = true;
        entry.at = Date.now();
      });
      last = entry;
    }
    return last.result;
  };
  router.get('/health', async (req, res) => {
    try {
      await check();
    } catch (error) {
      req.log.error({ err: error }, 'Database is unreachable');
      throw new HttpError(503, 'unavailable', 'Not ready');
    }
    res.json({ status: 'ok' });
  });
  return router;
}

/** Public liveness check. It doesn't touch the database, so it can't be used to load it. */
export function livenessRouter() {
  const router = Router();
  router.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  return router;
}
