import { z } from 'zod';

export const fogSchema = z.object({
  enabled: z.boolean().default(false),
  revealed: z
    .array(z.string().regex(/^-?\d+,-?\d+$/))
    .max(50000)
    .default([]),
});
export const proposalSchema = z.object({
  id: z.string(),
  personId: z.string(),
  actorId: z.string(),
  label: z.string(),
  at: z.string(),
  input: z.record(z.string(), z.unknown()),
});
export const compendiumEntrySchema = z.object({
  id: z.string().max(80),
  ownerId: z.string().max(80),
  name: z.string().min(1).max(100),
  kind: z.enum(['spell', 'item', 'creature', 'map', 'races', 'classes']),
  shared: z.boolean().default(false),
  tags: z.array(z.string().max(60)).max(80).default([]),
  data: z.record(z.string(), z.unknown()),
});
export const familiarSchema = z.object({
  parentId: z.string(),
  form: z.string(),
  nature: z.enum(['celestial', 'fey', 'fiend']),
  dismissed: z.boolean().default(false),
});
export const fogCell = (
  p: { x: number; y: number },
  grid: { size: number; offsetX: number; offsetY: number },
) =>
  `${Math.floor((p.x - grid.offsetX) / grid.size)},${Math.floor((p.y - grid.offsetY) / grid.size)}`;
export function fogReveals(
  scene: {
    fog?: z.infer<typeof fogSchema>;
    grid: { size: number; offsetX: number; offsetY: number };
  },
  point: { x: number; y: number },
) {
  return !scene.fog?.enabled || scene.fog.revealed.includes(fogCell(point, scene.grid));
}
