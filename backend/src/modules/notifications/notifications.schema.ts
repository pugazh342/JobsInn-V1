import { z } from 'zod';

export const pushSubscriptionSchema = z
  .object({
    token: z.string().trim().min(20).max(4096),
    platform: z.literal('web'),
  })
  .strict();

export const deletePushSubscriptionSchema = z
  .object({
    token: z.string().trim().min(20).max(4096),
  })
  .strict();
