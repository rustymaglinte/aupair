import { ROLES } from '@aupair/shared/validation';
import { z } from 'zod';
import { HttpError } from '../../middleware/errors.js';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './auth.js';

// ASCII only, so look-alike letters can't make a second account for the same inbox.
const email = z.string().max(254).trim().toLowerCase().pipe(z.email().max(254));

// Control, text-direction, line-breaking and invisible characters can disguise a name; NUL
// can't be stored. The zero-width (non-)joiner stays: Persian and Indic names need it.
const name = z.string().max(200).transform((value) => value.normalize('NFC').trim())
  // It must have a letter that shows: some letters, like the Hangul fillers, are invisible.
  .pipe(z.string().min(1).max(80).regex(/^(?=.*[\p{L}--\p{Default_Ignorable_Code_Point}])[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}[\p{Default_Ignorable_Code_Point}--[\u200C\u200D]]]+$/v));

// Better Auth measures UTF-16 units, Zod characters: an emoji is two and one.
const fits = (value) => value.length <= MAX_PASSWORD_LENGTH;
const newPassword = z.string().min(MIN_PASSWORD_LENGTH).refine(fits);
// Signing in doesn't apply the minimum, so raising it later locks nobody out.
const password = z.string().min(1).refine(fits);
const token = z.string().min(1).max(1024).regex(/^[\w.-]+$/);

// Strict: an unknown field (accountType, emailVerified…) is an error, not ignored.
export const schemas = {
  register: z.strictObject({
    role: z.enum(ROLES),
    firstName: name,
    lastName: name,
    email,
    password: newPassword,
    language: z.enum(['en', 'fil']).default('en'),
    isAdult: z.literal(true),
  }),
  login: z.strictObject({ email, password }),
  logout: z.strictObject({}),
  verifyEmail: z.strictObject({ token, password }),
  emailOnly: z.strictObject({ email }),
  resetPassword: z.strictObject({ token, password: newPassword }),
  updateAccount: z.strictObject({ firstName: name.optional(), lastName: name.optional() })
    .refine((changes) => Object.keys(changes).length > 0),
};

/** The valid input, or a 400 naming the bad fields (never their values). */
export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const fields = result.error.issues.flatMap((issue) => (issue.code === 'unrecognized_keys' ? issue.keys : issue.path.slice(0, 1)));
  throw new HttpError(400, 'invalid', 'Some fields are not valid', {
    fields: [...new Set(fields.map((field) => String(field).slice(0, 40)))].slice(0, 20),
  });
}
