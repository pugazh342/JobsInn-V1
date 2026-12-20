import { z } from 'zod';

export const uploadSignatureBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    contentType: z.literal('application/pdf'),
    sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
  })
  .strict();

export const resumeUrlParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();
