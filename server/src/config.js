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
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).optional(),
  PROXY_SECRET: z.string().min(32).optional(),
  // Signs sessions and links, and keys the rate limits.
  AUTH_SECRET: z.string().min(32),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
  // Where the contact form is delivered (the site shows aupaircentral@gmail.com, src/config.js).
  CONTACT_EMAIL: z.email().optional(),
}).superRefine((env, ctx) => {
  const require = (name, message = 'required in production') => ctx.addIssue({ code: 'custom', path: [name], message });
  if (env.APP_ORIGIN && env.APP_ORIGIN !== new URL(env.APP_ORIGIN).origin) require('APP_ORIGIN', 'an origin only, without a path');
  if (env.NODE_ENV !== 'production') return;
  for (const name of ['PROXY_SECRET', 'RESEND_API_KEY', 'EMAIL_FROM', 'CONTACT_EMAIL']) if (!env[name]) require(name);
  if (env.PROXY_SECRET && env.PROXY_SECRET === env.AUTH_SECRET) require('PROXY_SECRET', 'must differ from AUTH_SECRET');
  if (env.APP_ORIGIN && !env.APP_ORIGIN.startsWith('https://')) require('APP_ORIGIN', 'https in production');
});

const DEFAULT_ORIGIN = { production: 'https://rustymaglinte.com', development: 'http://localhost:5173' };

/** Reads settings from the environment. Throws naming what is wrong, never echoing the values. */
export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid configuration: ${problems.join('; ')}`);
  }
  const { NODE_ENV, PORT, HOST, DATABASE_URL, LOG_LEVEL, APP_ORIGIN, PROXY_SECRET, AUTH_SECRET, RESEND_API_KEY, EMAIL_FROM, CONTACT_EMAIL } = result.data;
  return Object.freeze({
    production: NODE_ENV === 'production',
    port: PORT,
    // Unset in production: Railway's private network needs IPv6 as well as IPv4.
    host: HOST ?? (NODE_ENV === 'development' ? '127.0.0.1' : undefined),
    databaseUrl: DATABASE_URL,
    logLevel: LOG_LEVEL,
    // The only origin writes are accepted from.
    origin: APP_ORIGIN ?? DEFAULT_ORIGIN[NODE_ENV],
    proxySecret: PROXY_SECRET,
    authSecret: AUTH_SECRET,
    email: { apiKey: RESEND_API_KEY, from: EMAIL_FROM },
    // Development prints emails instead of sending them, so any address will do there.
    contactEmail: CONTACT_EMAIL ?? 'contact@localhost.invalid',
  });
}
