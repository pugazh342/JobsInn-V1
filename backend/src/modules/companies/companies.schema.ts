import { z } from 'zod';
import { safeHttpUrlSchema } from '../../utils/safeUrl';

export const inviteRecruiterSchema = z
  .object({
    email: z.string().email(),
    fullName: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export type InviteRecruiterInput = z.infer<typeof inviteRecruiterSchema>;

const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export const updateCompanyProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(253)
      .regex(DOMAIN_REGEX, 'Must be a valid lowercase domain (e.g. example.com)'),
    website: safeHttpUrlSchema.optional().or(z.literal('')),
    size: z.enum(['1-10', '11-50', '51-200', '201-500', '500+']),
    location: z.string().trim().max(120).optional().or(z.literal('')),
  })
  .strict();

export type UpdateCompanyProfileInput = z.infer<typeof updateCompanyProfileSchema>;
