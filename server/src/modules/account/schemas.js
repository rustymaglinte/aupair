import { z } from 'zod';
import { email, newPassword, password, token } from '../auth/schemas.js';

export const schemas = {
  noQuery: z.strictObject({}),
  changePassword: z.strictObject({ password, newPassword })
    .refine((body) => body.password !== body.newPassword, { path: ['newPassword'], message: 'must differ' }),
  changeEmail: z.strictObject({ password, newEmail: email }),
  confirmEmailChange: z.strictObject({ token, password }),
  passwordOnly: z.strictObject({ password }),
};
