/**
 * auth.schema.ts
 * Zod schemas for authentication and onboarding
 */

import { z } from 'zod';
import { safeHttpUrlSchema } from '../../utils/safeUrl';

export const onboardSchema = z.object({
  role: z.enum(['talent', 'company_admin']),
}).strict();

export type OnboardInput = z.infer<typeof onboardSchema>;

export const sendOtpSchema = z
  .object({
    turnstileToken: z.string().trim().min(1).max(2048).optional(),
  })
  .strict();

export type SendOtpInput = z.infer<typeof sendOtpSchema>;

export const verifyOtpSchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, 'Code must be a 6-digit number'),
  })
  .strict();

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const userProfileSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  linkedinUrl: safeHttpUrlSchema.optional(),
  githubUrl: safeHttpUrlSchema.optional(),
  headline: z.string().max(200).optional(),
  skills: z.array(z.string().trim().min(1).max(50)).max(50).default([]),
  experienceLevel: z.enum(['student', 'experienced']).optional(),
  talentType: z.enum(['student', 'experienced']).optional(),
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
  website: safeHttpUrlSchema.optional(),
  blockedDomains: z.array(z.string().trim().min(3).max(253)).max(100).default([]),
  resumeFileName: z.string().optional(),
  // V2 talent fields (backward-compatible / optional)
  college: z.string().trim().max(200).optional(),
  graduationYear: z.number().int().min(1990).max(2040).optional(),
  cgpa: z.number().min(0).max(10).optional(),
  projectLinks: z.array(safeHttpUrlSchema).max(3).optional(),
  opportunityType: z.enum(['internship', 'full_time', 'both']).optional(),
  noticePeriod: z.enum(['immediate', '15d', '30d', '60d', '90d']).optional(),
  buyoutNegotiable: z.boolean().optional(),
}).strict();

export type UserProfileInput = z.infer<typeof userProfileSchema>;