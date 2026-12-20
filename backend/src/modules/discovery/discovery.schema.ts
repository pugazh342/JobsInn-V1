import { z } from 'zod';

export const discoveryTalentQuerySchema = z
  .object({
    query: z.string().optional(),
    skills: z.string().optional(),
    experienceLevel: z.enum(['student', 'experienced', '']).optional(),
    availability: z.enum(['active', 'open', 'paused', '']).optional(),
    remotePreference: z.enum(['remote', 'hybrid', 'onsite', '']).optional(),
    minComp: z.coerce.number().nonnegative().optional(),
    maxComp: z.coerce.number().nonnegative().optional(),
  })
  .strict();
