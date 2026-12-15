import { z } from 'zod';

/** The app is served from this path on rustymaglinte.com; the Cloudflare Worker keeps it. */
export const BASE_PATH = '/aupaircentral';
export const API_PATH = `${BASE_PATH}/api`;

const schema = z.object({
  // No 'test': libraries switch security checks off under it (Better Auth's origin check).
  NODE_ENV: z.enum(['development', 'production']).default('production'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
});

/** Reads settings from the environment. Throws naming what is wrong, never echoing the values. */
export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid configuration: ${problems.join('; ')}`);
  }
  const { NODE_ENV, PORT, HOST, DATABASE_URL, LOG_LEVEL } = result.data;
  return Object.freeze({
    production: NODE_ENV === 'production',
    port: PORT,
    // Unset in production: Railway's private network needs IPv6 as well as IPv4.
    host: HOST ?? (NODE_ENV === 'development' ? '127.0.0.1' : undefined),
    databaseUrl: DATABASE_URL,
    logLevel: LOG_LEVEL,
  });
}
