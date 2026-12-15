import { HttpError } from './errors.js';

/** The valid input, or a 400 naming the bad fields (never their values). */
export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const fields = result.error.issues.flatMap((issue) => (issue.code === 'unrecognized_keys' ? issue.keys : issue.path.slice(0, 1)));
  throw new HttpError(400, 'invalid', 'Some fields are not valid', {
    fields: [...new Set(fields.map((field) => String(field).slice(0, 40)))].slice(0, 20),
  });
}
