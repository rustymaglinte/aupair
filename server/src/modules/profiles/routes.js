import { Router } from 'express';
import { HttpError } from '../../middleware/errors.js';
import { parse } from '../../middleware/validate.js';
import { ipKey } from '../../middleware/rateLimit.js';
import { loadUser, requireUser } from '../auth/session.js';
import { LIMITS } from './limits.js';
import { publishSchema, schemas, storedDraft } from './schemas.js';
import { LISTS } from './service.js';

// Under the 64 KB body limit, which a draft sent while leaving the page (keepalive) must fit.
const MAX_DRAFT_BYTES = 32 * 1024;

export function profilesRouter({ auth, service, limiter }) {
  const router = Router();
  const signedIn = requireUser(auth);
  const limit = (name, ...key) => limiter.consume([name, ...key], LIMITS[name]);

  /*
   * Public lists, details and lookup. Signed in or not: a family's city and children's ages
   * are only for signed-in members (present.js), and filtering by children's ages would
   * reveal them, so it needs a session too. Responses differ by viewer, so they are never
   * cached (the API default).
   */
  const viewer = (req, res) => loadUser(auth, req, res);
  const browsed = (req) => limit('browseIp', ipKey(req.clientIp));

  for (const [role, path] of [['aupair', '/au-pairs'], ['family', '/families']]) {
    router.get(path, async (req, res) => {
      const filters = parse(schemas.browse[role], req.query);
      await browsed(req);
      const user = await viewer(req, res);
      if (role === 'family' && filters.kids && !user) {
        throw new HttpError(401, 'sign_in_required', 'Sign in to filter by children\'s ages');
      }
      res.json(await service.browse(role, filters, user));
    });

    router.get(`${path}/:id`, async (req, res) => {
      parse(schemas.noQuery, req.query);
      await browsed(req);
      res.json(await service.detail(role, req.params.id, await viewer(req, res)));
    });
  }

  // A read, but a POST for the length of the lists: it still gets the origin and JSON checks.
  router.post('/profiles/lookup', async (req, res) => {
    parse(schemas.noQuery, req.query);
    const wanted = parse(schemas.lookup, req.body);
    await browsed(req);
    res.json(await service.lookup(wanted, await viewer(req, res)));
  });

  router.get('/me/suggestions', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    res.json(await service.suggestions(req.user));
  });

  router.get('/me/profile', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    res.json(await service.getMine(req.user));
  });

  router.put('/me/profile/draft', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    if (Buffer.byteLength(JSON.stringify(req.body?.draft ?? null)) > MAX_DRAFT_BYTES) {
      throw new HttpError(413, 'too_large', 'The draft is too large');
    }
    const { draft, editor } = parse(schemas.saveDraft(req.user.accountType), req.body);
    await limit('draftUser', req.user.id);
    await service.saveDraft(req.user, storedDraft(draft), editor);
    res.json({ persisted: true });
  });

  router.post('/me/profile/publish', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    // The role is the account's, whatever the body says.
    const profile = parse(publishSchema(req.user.accountType, LISTS), req.body);
    await limit('publishUser', req.user.id);
    res.json(await service.publish(req.user, profile));
  });

  // Idempotent. Its public id goes with it: a new publish gets a new one.
  router.delete('/me/profile', signedIn, async (req, res) => {
    parse(schemas.noQuery, req.query);
    parse(schemas.noQuery, req.body ?? {});
    await limit('publishUser', req.user.id);
    await service.unpublish(req.user);
    res.status(204).end();
  });

  return router;
}
