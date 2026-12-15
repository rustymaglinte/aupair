import { Router } from 'express';
import { ipKey } from '../../middleware/rateLimit.js';
import { parse } from '../../middleware/validate.js';
import { requireUser } from '../auth/session.js';
import { schemas } from './schemas.js';

export function safetyRouter({ auth, service }) {
  const router = Router();

  // 202 whatever happened to it: the reporter is never shown the report.
  router.post('/me/conversations/:id/report', requireUser(auth), async (req, res) => {
    parse(schemas.noQuery, req.query);
    const report = parse(schemas.report, req.body);
    await service.report(req.user.id, req.params.id, report, { ipKey: ipKey(req.clientIp) });
    res.status(202).end();
  });

  return router;
}
