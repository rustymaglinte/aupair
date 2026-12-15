import pino from 'pino';

/*
 * JSON to stdout. Logs must never hold personal data or secrets, so errors are reduced
 * to what locates them: no Postgres `detail` (it quotes row values) and no request bodies.
 */
export function createLogger(level = 'info', destination) {
  return pino({ level, base: undefined, serializers: { err: safeError } }, destination);
}

export function safeError(error) {
  return {
    type: error?.name,
    // Better Auth's errors keep theirs in the body.
    code: error?.code ?? error?.body?.code,
    // The first line of a stack repeats the message, which can quote input.
    stack: error?.stack?.split('\n').filter((line) => /^\s+at /.test(line)).join('\n'),
  };
}
