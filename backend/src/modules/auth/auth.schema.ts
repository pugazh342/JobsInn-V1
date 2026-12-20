/**
 * auth.schema.ts
 * Zod schemas for authentication and onboarding
 */

import { z } from 'zod';

export const onboardSchema = z.object({
  role: z.enum(['talent', 'company_admin']),
});

export type OnboardInput = z.infer<typeof onboardSchema>;

export const userProfileSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  linkedinUrl: z.string().url().optional(),
  githubUrl: z.string().url().optional(),
  headline: z.string().max(200).optional(),
  skills: z.array(z.string()).default([]),
  experienceLevel: z.enum(['student', 'experienced']).optional(),
  availability: z.enum(['active', 'open', 'paused']).optional(),
  locationPreference: z.string().optional(),
  remoteOnly: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  expectedCompMin: z.number().optional(),
  expectedCompMax: z.number().optional(),
  currency: z.string().default('USD'),
  companyName: z.string().optional(),
  domain: z.string().optional(),
  industry: z.string().optional(),
  size: z.string().optional(),
  website: z.string().url().optional(),
  blockedDomains: z.array(z.string()).default([]),
  resumeFileName: z.string().optional(),
});

export type UserProfileInput = z.infer<typeof userProfileSchema>;