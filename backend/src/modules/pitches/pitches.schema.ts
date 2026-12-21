import { z } from 'zod';

export const createPitchSchema = z
  .object({
    talentId: z.string().trim().min(1),
    roleTitle: z.string().trim().min(1).max(120),
    location: z.string().trim().min(1).max(120),
    workMode: z.enum(['remote', 'hybrid', 'onsite']),
    compensation: z.object({
      min: z.number().nonnegative(),
      max: z.number().nonnegative(),
      currency: z.string().trim().min(1).max(10).default('USD'),
      period: z.enum(['annual', 'monthly']).default('annual'),
    }),
    pitchMessage: z.string().trim().min(1).max(2000),
  })
  .strict()
  .refine((v) => v.compensation.max >= v.compensation.min, {
    message: 'compensation.max must be >= compensation.min',
    path: ['compensation', 'max'],
  });

export const respondPitchParamsSchema = z.object({ id: z.string().trim().min(1) }).strict();

export const respondPitchBodySchema = z
  .object({
    decision: z.enum(['accepted', 'declined']),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

export const getPitchesQuerySchema = z
  .object({
    view: z.enum(['inbox', 'pipeline']).optional(),
  })
  .strict();

export const sendMessageParamsSchema = z
  .object({
    pitchId: z.string().trim().min(1),
  })
  .strict();

export const sendMessageBodySchema = z
  .object({
    body: z.string().trim().min(1).max(2000),
  })
  .strict();

export const updatePitchStageParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const updatePitchStageBodySchema = z
  .object({
    pipelineStage: z.enum(['shortlisted', 'interviewing', 'offer', 'rejected', 'hired']),
  })
  .strict();

export const createPitchNoteParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const createPitchNoteBodySchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    note: z.string().trim().min(1).max(1000),
  })
  .strict();
