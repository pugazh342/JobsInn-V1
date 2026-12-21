import { z } from 'zod';

export const discoveryTalentQuerySchema = z
  .object({
    query: z.string().optional(),
    skills: z.string().optional(),
    experienceLevel: z.enum(['student', 'experienced', '']).optional(),
    talentType: z.enum(['student', 'experienced', '']).optional(),
    opportunityType: z.enum(['internship', 'full_time', 'both', '']).optional(),
    noticePeriod: z.enum(['immediate', '15d', '30d', '60d', '90d', '']).optional(),
    availability: z.enum(['active', 'open', 'paused', '']).optional(),
    remotePreference: z.enum(['remote', 'hybrid', 'onsite', '']).optional(),
    minComp: z.coerce.number().nonnegative().optional(),
    maxComp: z.coerce.number().nonnegative().optional(),
  })
  .strict();
