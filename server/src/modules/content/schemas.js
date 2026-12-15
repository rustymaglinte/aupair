import { z } from 'zod';

const slug = z.string().regex(/^[a-z][a-z-]{0,39}$/);

export const schemas = {
  slug,
  id: z.string().regex(/^[\w-]{1,80}$/),
  noQuery: z.strictObject({}),
  stories: z.strictObject({ country: slug.optional() }),
};
