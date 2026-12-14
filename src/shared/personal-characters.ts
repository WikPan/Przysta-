import { z } from 'zod';
import { characterSchema } from './characters.js';
export const personalLinkSchema = z.object({
  profileId: z.string().uuid(),
  sourceId: z.string().min(1).max(80),
  sourceRevision: z.number().int().nonnegative(),
});
export const personalRequestSchema = z.object({
  id: z.string().uuid(),
  personId: z.string(),
  link: personalLinkSchema,
  character: characterSchema,
  targetId: z.string().nullable(),
  targetRevision: z.number().int().nullable(),
  at: z.string(),
});
export const personalSubmitSchema = z.object({
  requestId: z.string().uuid(),
  link: personalLinkSchema,
  character: characterSchema,
});
export const personalDecisionSchema = z.object({
  requestId: z.string().uuid(),
  id: z.string().uuid(),
  accept: z.boolean(),
});
