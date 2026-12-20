import { z } from 'zod';

export const inviteRecruiterSchema = z
  .object({
    email: z.string().email(),
    fullName: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export type InviteRecruiterInput = z.infer<typeof inviteRecruiterSchema>;
