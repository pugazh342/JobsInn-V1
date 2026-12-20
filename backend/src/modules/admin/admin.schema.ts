import { z } from 'zod';

export const listCompaniesQuerySchema = z
  .object({
    status: z.enum(['pending', 'verified', 'rejected']).optional(),
  })
  .strict();

export const verifyCompanyParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const verifyCompanyBodySchema = z
  .object({
    status: z.enum(['verified', 'rejected']),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export type VerifyCompanyBody = z.infer<typeof verifyCompanyBodySchema>;
