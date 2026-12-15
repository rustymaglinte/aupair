import { Router } from 'express';
import { HttpError } from '../../middleware/errors.js';

/** For Railway's deploy check: up, and able to reach the database. */
export function readinessRouter({ checkDatabase }) {
  const router = Router();
  router.get('/health', async (req, res) => {
    try {
      await checkDatabase();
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
