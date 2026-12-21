import { z } from 'zod';

export const consentSchema = z
  .object({
    version: z.literal('v1'),
    functional: z.boolean(),
    analytics: z.boolean(),
    marketing: z.boolean(),
    source: z.enum(['banner', 'settings', 'api']).optional(),
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    confirm: z.literal('DELETE'),
  })
  .strict();
