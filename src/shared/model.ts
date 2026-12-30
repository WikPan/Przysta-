import { strikeInput, strikeRule } from './strikes.js';
import { areaSchema, stepsSchema, impactSchema } from './combat.js';
import { personalRequestSchema } from './personal-characters.js';
import { drawingSchema, shopSchema } from './table-tools.js';
import { z } from 'zod';
import { characterSchema, diceSpecSchema, type Character } from './characters.js';
import { combatSchema, emptyCombat, type Combat } from './combat.js';
import { rollGroupSchema } from './dice.js';
import { campaignSettingsSchema, rollReviewSchema } from './progression-schema.js';
import { fogSchema, proposalSchema, compendiumEntrySchema } from './encounter-schema.js';

export const positionSchema = z.object({ x: z.number().finite(), y: z.number().finite() });
export const credentialSchema = z.string().min(16).max(128);
export const authSchema = z.object({ credential: credentialSchema });
export const beginSchema = z.object({ tokenId: z.string().max(80), dragId: z.string().uuid() });
export const previewSchema = beginSchema.extend({
  x: z.number().finite(),
  y: z.number().finite(),
  seq: z.number().int().nonnegative(),
});
export const commitSchema = previewSchema.extend({
  requestId: z.string().uuid(),
  revision: z.number().int().nonnegative(),
});
export const messageSchema = z.object({
  requestId: z.string().uuid(),
  text: z.string().trim().min(1).max(500),
});
export const rollSchema = z.object({
  requestId: z.string().uuid(),
  mode: z.enum(['normal', 'advantage', 'disadvantage']),
});
export const customRollSchema = z.object({
  requestId: z.string().uuid(),
  expression: z.string().trim().min(1).max(100),
});
export const gridSchema = z.object({
  size: z.number().int().min(24).max(200),
  offsetX: z.number().int().min(0).max(200),
  offsetY: z.number().int().min(0).max(200),
});
export const roleSchema = z.enum(['dm', 'player']);
export const tokenSchema = z.object({
  cuts: z
    .array(
      z.object({
        x: z.number().int().min(0).max(3),
        y: z.number().int().min(0).max(3),
        z: z.number().int().min(0).max(3),
        span: z.number().int().min(1).max(4),
      }),
    )
    .max(64)
    .optional(),
  id: z.string(),
  name: z.string(),
  subtitle: z.string(),
  initials: z.string(),
  kind: z.enum(['hero', 'creature']),
  color: z.string(),
  ownerId: z.string().nullable(),
  x: z.number(),
  y: z.number(),
  revision: z.number().int(),
  visible: z.boolean(),
  portrait: z.string().optional(),
  footprint: z.number().min(0.5).max(4).optional(),
  visualScale: z.number().min(0.4).max(4).optional(),
  flying: z.boolean().optional(),
  naturalFlight: z.boolean().optional(),
  altitude: z.number().int().min(0).max(5000).optional(),
  declaredSize: z.enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']).optional(),
  concentrating: z.boolean().optional(),
  wardLights: z
    .array(
      z.object({
        x: z.number(),
        y: z.number(),
        altitude: z.number().optional(),
        radius: z.number(),
      }),
    )
    .optional(),
  auraBonus: z.number().optional(),
  light: z.object({ bright: z.number(), outer: z.number() }).optional(),
  summoned: z.boolean().optional(),
  vitals: z
    .object({ state: z.enum(['alive', 'unconscious', 'dead']), tempHP: z.number() })
    .optional(),
});
export const sceneSchema = z.object({
  name: z.string(),
  subtitle: z.string(),
  mapUrl: z.string(),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  grid: gridSchema,
  tokens: z.array(tokenSchema),
  fog: fogSchema.optional(),
  drawings: z.array(drawingSchema).max(200).optional(),
});
export const identitySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: roleSchema,
  credential: credentialSchema,
  disabled: z.boolean().optional(),
});
export const chatSchema = z.object({
  id: z.string(),
  author: z.string(),
  at: z.string(),
  kind: z.enum(['message', 'roll', 'system']),
  text: z.string(),
  actors: z.array(z.string()).optional(),
  readers: z.array(z.string()).optional(),
  visibility: z.enum(['public', 'dm']).optional(),
  roll: z
    .object({
      mode: rollSchema.shape.mode,
      dice: z.array(z.number()),
      result: z.number(),
      label: z.string().optional(),
      bonus: z.number().optional(),
      detail: z.string().optional(),
      formula: z.string().optional(),
      groups: z.array(rollGroupSchema).optional(),
      review: rollReviewSchema.optional(),
    })
    .optional(),
  action: z
    .object({
      characterId: z.string(),
      sourceId: z.string(),
      attackTags: z.array(z.string()).optional(),
      strike: strikeInput
        .extend({ inactive: z.boolean().optional(), ammo: strikeRule.array().optional() })
        .optional(),
      sourceType: z.enum(['weapon', 'spell']),
      melee: z.boolean().optional(),
      ignoreHalfCover: z.boolean().optional(),
      ignoreCover: z.boolean().optional(),
      rangeDisadvantage: z.boolean().optional(),
      savageAttacker: z.boolean().optional(),
      ignition: areaSchema.optional(),
      sculpted: z.array(z.string()).optional(),
      overchannel: z.boolean().optional(),
      originClass: z.string().optional(),

      genieWrath: z.boolean().optional(),
      crusherDirection: z.enum(['none', 'north', 'east', 'south', 'west']).optional(),
      sneakAttack: z.boolean().optional(),
      smiteSlot: z.number().int().min(0).max(9).optional(),
      smitePact: z.boolean().optional(),
      empowered: z.boolean().optional(),
      empoweredDiceLeft: z.number().int().min(0).optional(),
      maneuver: z.string().optional(),
      reductions: z.record(z.string(), z.number()).optional(),
      label: z.string(),
      parts: z.array(
        diceSpecSchema.extend({
          count: z.number().int().min(0).max(400),
          bonus: z.number().int().min(-100).max(100),
        }),
      ),
      critical: z.boolean(),
      automaticCritical: z.boolean().optional(),
      utility: z
        .object({
          choice: z.string().max(80),
          count: z.number().int().min(1).max(10),
          itemId: z.string().max(80),
        })
        .optional(),
      wardAsked: z.array(z.string()).optional(),
      wardWindow: z.enum(['intercept', 'snare', 'rescue']).optional(),
      redirected: z.boolean().optional(),
      reflected: z.boolean().optional(),
      sourceCreature: z.string().optional(),
      school: z.string().optional(),
      singleTargetCast: z.boolean().optional(),
      maximizedParts: z.number().int().array().optional(),
      entropic: z.boolean().optional(),
      criticalThreshold: z.number().int().min(18).max(20).optional(),
      pushFeet: z.number().optional(),
      resolved: z.boolean(),
      targets: z
        .array(
          z.object({
            id: z.string(),
            applied: z.boolean(),
            checkId: z.string().nullable(),
            blockedReason: z.string().optional(),
          }),
        )
        .optional(),
      effect: z.enum(['damage', 'healing', 'pool', 'utility']).optional(),
      condition: z.string().nullable().optional(),
      saveHalf: z.boolean().optional(),
      damageTotal: z.number().optional(),
      concentrationId: z.string().nullable().optional(),
      durationRounds: z.number().int().optional(),
      repeatSave: z.boolean().optional(),
      saveAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).optional(),
      dc: z.number().int().optional(),
      resolution: z.enum(['attack', 'save', 'pool', 'healing', 'utility']).optional(),
      steps: stepsSchema.optional(),
      effectTags: z.array(z.string()).optional(),
      damageByType: z.array(z.object({ type: z.string(), amount: z.number() })).optional(),
      cancelled: z.boolean().optional(),
      reactionTo: z.string().optional(),
      castId: z.string().optional(),
      counterSuccess: z.boolean().optional(),
      counterDC: z.number().int().optional(),
      slotLevel: z.number().int().optional(),
      reactionOpen: z.boolean().optional(),
      automatic: z.boolean().optional(),
      waitingReactions: z.boolean().optional(),
      coverBonus: z.number().optional(),
      curseItemId: z.string().max(80).optional(),
      impacts: z.array(impactSchema).max(2).optional(),
      magical: z.boolean().optional(),
      outcome: z.enum(['hit', 'miss', 'save', 'applied', 'cancelled']).optional(),
    })
    .optional(),
});
export const campaignSchema = z.object({
  personalRequests: z.array(personalRequestSchema).max(40).default([]),
  shop: shopSchema.default(() => shopSchema.parse({})),
  version: z.literal(2),
  revision: z.number().int(),
  scene: sceneSchema,
  identities: z.array(identitySchema),
  chat: z.array(chatSchema),
  processed: z.array(z.string()),
  characters: z.array(characterSchema),
  combat: combatSchema.default(emptyCombat),
  settings: campaignSettingsSchema.default(() => campaignSettingsSchema.parse({})),
  proposals: z.array(proposalSchema).max(40).default([]),
  compendium: z.array(compendiumEntrySchema).max(1000).default([]),
  replacements: z
    .array(
      z.object({
        id: z.string(),
        sourceId: z.string(),
        targetId: z.string(),
        value: z.number().int().min(1).max(20),
      }),
    )
    .default([]),
});

export type Token = z.infer<typeof tokenSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type ChatEntry = z.infer<typeof chatSchema>;
export type Campaign = z.infer<typeof campaignSchema>;
export type RollMode = z.infer<typeof rollSchema>['mode'];
export type CommitInput = z.infer<typeof commitSchema>;
export type Grid = z.infer<typeof gridSchema>;
export type Preview = z.infer<typeof previewSchema> & { by: string };
export type Person = Pick<Identity, 'id' | 'name' | 'role'> & {
  online: boolean;
  latencyMs?: number;
};
export type Snapshot = {
  teams?: Record<string, number>;
  campaignName?: string;
  personalLibrary?: boolean;
  personalRequests?: Campaign['personalRequests'];
  revision: number;
  scene: Scene;
  chat: ChatEntry[];
  me: Person;
  people: Person[];
  characters: Character[];
  combat: Combat;
  settings: z.infer<typeof campaignSettingsSchema>;
  replacements: Campaign['replacements'];
  proposals?: Campaign['proposals'];
  compendium?: Campaign['compendium'];
  shop?: Campaign['shop'];
  invites?: Pick<Identity, 'id' | 'name' | 'credential' | 'disabled'>[];
};
export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export function snapPosition(position: { x: number; y: number }, scene: Scene, footprint = 1) {
  const { size, offsetX, offsetY } = scene.grid;
  const snap = (value: number, offset: number, maximum: number) =>
    Math.max(
      (size * footprint) / 2,
      Math.min(
        maximum - (size * footprint) / 2,
        Math.round((value - offset) / size - footprint / 2) * size +
          offset +
          (size * footprint) / 2,
      ),
    );
  return { x: snap(position.x, offsetX, scene.width), y: snap(position.y, offsetY, scene.height) };
}

export function canControl(person: Pick<Identity, 'id' | 'role'>, token: Token) {
  return person.role === 'dm' || token.ownerId === person.id;
}
