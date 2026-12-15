/**
 * The `auth` message for a failed request, with its values. Never the server's English
 * message: the page may be in Filipino. Anything unexpected is the generic "try again".
 */
export function authError(error) {
  if (error?.code === 'invalid_token') return ['errors.invalidLink'];
  if (error?.code === 'invalid_credentials' || error?.code === 'wrong_password') return ['errors.wrongPassword'];
  if (error?.status === 429) return ['errors.tooMany', { minutes: Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60)) }];
  if (error?.status === 503) return ['errors.busy'];
  return ['errors.failed'];
}
