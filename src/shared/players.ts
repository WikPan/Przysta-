import { z } from 'zod';

const name = z.string().trim().min(1).max(60);
const id = z.string().min(1).max(80);
export const playerCommandSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('create'), requestId: z.string().uuid(), name }),
  z.object({ kind: z.literal('rename'), requestId: z.string().uuid(), playerId: id, name }),
  z.object({ kind: z.literal('revoke'), requestId: z.string().uuid(), playerId: id }),
  z.object({ kind: z.literal('renew'), requestId: z.string().uuid(), playerId: id }),
  z.object({
    kind: z.literal('assign'),
    requestId: z.string().uuid(),
    characterId: id,
    ownerId: id,
  }),
]);
export type PlayerCommand = z.infer<typeof playerCommandSchema>;
