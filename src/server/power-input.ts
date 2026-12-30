import { z } from 'zod';
export const powerInput = z.object({
  key: z.string().max(40),
  mode: z.enum(['on', 'off', 'lightning', 'thunder']).optional(),
  targets: z
    .array(
      z.object({ id: z.string().max(80), amount: z.number().int().min(0).max(100).default(0) }),
    )
    .max(50)
    .default([]),
  protectedIds: z.array(z.string().min(1).max(80)).max(50).default([]),
  choice: z.string().trim().max(120).default(''),
  points: z
    .array(z.object({ x: z.number(), y: z.number() }))
    .max(4)
    .default([]),
});
