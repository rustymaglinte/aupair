import { join } from 'node:path';
import express, { Router } from 'express';
import { API_PATH, BASE_PATH } from '../../config.js';
import { HttpError } from '../../middleware/errors.js';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * The built app (`root` is Vite's `dist`), after the API. Hashed assets are cached for good and a
 * missing one is a 404: answering index.html instead would make the browser run HTML as script
 * after a deploy. Every other path below the base is the app itself, which routes in the browser.
 */
export function webRouter({ root }) {
  const router = Router();
  const files = { index: false, dotfiles: 'deny', redirect: false };

  // Relative, so it stays right behind the Worker whatever the host.
  router.get(BASE_PATH, (req, res, next) => {
    if (req.path !== BASE_PATH) return next();
    const at = req.originalUrl.indexOf('?');
    res.redirect(308, `${BASE_PATH.slice(1)}/${at === -1 ? '' : req.originalUrl.slice(at)}`);
  });

  router.use(`${BASE_PATH}/assets`, express.static(join(root, 'assets'), { ...files, immutable: true, maxAge: YEAR_MS, fallthrough: false }));
  router.use(BASE_PATH, express.static(root, { ...files, maxAge: HOUR_MS }));

  router.use(BASE_PATH, (req, res, next) => {
    const api = req.originalUrl === API_PATH || req.originalUrl.startsWith(`${API_PATH}/`) || req.originalUrl.startsWith(`${API_PATH}?`);
    if (api || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(root, 'index.html'), { dotfiles: 'deny' }, (error) => {
      if (error) next(new HttpError(404, 'not_found', 'Not found'));
    });
  });

  return router;
}
