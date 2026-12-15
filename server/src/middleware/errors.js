/**
 * An error whose status and code are meant for the client (the statuses in docs/API_CONTRACT.md).
 * `fields` names invalid input (never its values); `retryAfter` is in seconds.
 */
export class HttpError extends Error {
  constructor(status, code, message = code, { fields, retryAfter } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

export function notFound() {
  throw new HttpError(404, 'not_found', 'Not found');
}

// What express.json(), express.static() and the router report, in our words.
const CLIENT_ERRORS = {
  400: ['bad_request', 'The request could not be read'],
  403: ['forbidden', 'Forbidden'],
  404: ['not_found', 'Not found'],
  413: ['too_large', 'The request is too large'],
  415: ['unsupported_media_type', 'Unsupported content type'],
};

// Express recognizes error handlers by their four arguments.
export function handleErrors(error, _req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let code = 'internal';
  let message = 'Something went wrong';
  let fields;
  if (error instanceof HttpError) {
    ({ status, code, message, fields } = error);
    if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
  } else if (Object.hasOwn(CLIENT_ERRORS, error?.status)) {
    status = error.status;
    [code, message] = CLIENT_ERRORS[status];
  }

  if (status >= 500) res.err = error; // Logged by requestLog, never sent.
  return res.status(status).json({ error: { code, message, fields } });
}
