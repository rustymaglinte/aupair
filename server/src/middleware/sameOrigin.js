import { HttpError } from './errors.js';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection for every write: the browser's Origin must be this site, and the body
 * JSON (which a cross-site form can't send). There is no CORS, so other origins can't read
 * replies either. This is ours rather than Better Auth's, whose check is off in test mode.
 */
export function sameOrigin(origin) {
  return (req, _res, next) => {
    if (READ_ONLY.has(req.method)) return next();
    if (req.get('origin') !== origin) throw new HttpError(403, 'bad_origin', 'Forbidden');

    const type = req.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') throw new HttpError(415, 'unsupported_media_type', 'Send JSON');
    return next();
  };
}
