import { CONTACT_TOPICS, MIN_MESSAGE_LENGTH } from '@aupair/shared/validation';
import { z } from 'zod';
import { email, name } from '../auth/schemas.js';

// Postgres isn't involved, but the email service may choke on what JSON can't carry cleanly.
const sound = (value) => value.isWellFormed() && !value.includes('\0');

export const schemas = {
  noQuery: z.strictObject({}),
  // The name follows the account rules (no control or invisible characters), so neither it nor
  // the email can carry a line break into the email's headers.
  contact: z.strictObject({
    name,
    email,
    topic: z.enum(CONTACT_TOPICS),
    message: z.string().max(4000).refine(sound).transform((value) => value.trim()).pipe(z.string().min(MIN_MESSAGE_LENGTH)),
  }),
};
