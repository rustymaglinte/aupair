import { z } from 'zod';

const storable = (value) => !value.includes('\u0000') && !/\p{Cs}/u.test(value);

export const REASONS = ['money', 'documents', 'offPlatform', 'harassment', 'fake', 'other'];

export const schemas = {
  noQuery: z.strictObject({}),
  report: z.strictObject({
    reason: z.enum(REASONS),
    details: z.string().max(4000).transform((text) => text.trim())
      .pipe(z.string().max(1000).refine(storable)).optional(),
  }),
};
