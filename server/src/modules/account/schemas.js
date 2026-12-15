import { z } from 'zod';
import { newPassword, password } from '../auth/schemas.js';

export const schemas = {
  noQuery: z.strictObject({}),
  changePassword: z.strictObject({ password, newPassword })
    .refine((body) => body.password !== body.newPassword, { path: ['newPassword'], message: 'must differ' }),
};
