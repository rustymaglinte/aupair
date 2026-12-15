import { z } from 'zod';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// A message id: a bigint, as Postgres stores it. Anything else finds nothing.
const MESSAGE_ID = /^[1-9]\d{0,17}$/;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);
export const isMessageId = (value) => typeof value === 'string' && MESSAGE_ID.test(value);

export const schemas = {
  noQuery: z.strictObject({}),
  list: z.strictObject({
    page: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(200)).optional(),
  }),
  // A cursor that isn't a message id finds no older messages rather than failing.
  thread: z.strictObject({ before: z.string().max(40).optional() }),
  // `id` is the public profile id of the member to write to.
  start: z.strictObject({ id: z.string().max(100), role: z.enum(['aupair', 'family']) }),
};
