import { Router } from 'express';
import { ipKey } from '../../middleware/rateLimit.js';
import { parse } from '../../middleware/validate.js';
import { requireUser } from '../auth/session.js';
import { schemas } from './schemas.js';

/** Every route needs a session; writes also name their account in X-APC-User. */
export function messagesRouter({ auth, service }) {
  const router = Router();
  router.use('/me/conversations', requireUser(auth));

  router.get('/me/conversations', async (req, res) => {
    const { page } = parse(schemas.list, req.query);
    res.json(await service.list(req.user.id, { page }));
  });

  router.post('/me/conversations', async (req, res) => {
    parse(schemas.noQuery, req.query);
    const wanted = parse(schemas.start, req.body);
    res.json(await service.start(req.user.id, wanted, { ipKey: ipKey(req.clientIp) }));
  });

  router.post('/me/conversations/:id/messages', async (req, res) => {
    parse(schemas.noQuery, req.query);
    const message = parse(schemas.send, req.body);
    res.json(await service.send(req.user.id, req.params.id, message));
  });

  router.get('/me/conversations/:id', async (req, res) => {
    const { before } = parse(schemas.thread, req.query);
    res.json(await service.get(req.user.id, req.params.id, { before }));
  });

  return router;
}
