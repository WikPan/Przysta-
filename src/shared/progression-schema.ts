import { z } from 'zod';

export const classIds = [
  'barbarian',
  'bard',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'paladin',
  'ranger',
  'rogue',
  'sorcerer',
  'warlock',
  'wizard',
] as const;
export const damageTypes = [
  'acid',
  'bludgeoning',
  'cold',
  'fire',
  'force',
  'lightning',
  'necrotic',
  'piercing',
  'poison',
  'psychic',
  'radiant',
  'slashing',
  'thunder',
] as const;
export const damageNames: Record<string, string> = {
  acid: 'Kwas',
  bludgeoning: 'Obuchowe',
  cold: 'Zimno',
  fire: 'Ogień',
  force: 'Moc',
  lightning: 'Błyskawice',
  necrotic: 'Nekrotyczne',
  piercing: 'Kłute',
  poison: 'Trucizna',
  psychic: 'Psychiczne',
  radiant: 'Promieniste',
  slashing: 'Cięte',
  thunder: 'Grzmot',
};
export function damageKey(value: string) {
  const text = value.toLowerCase().trim();
  return (
    damageTypes.find((key) => key === text || damageNames[key].toLowerCase() === text) ??
    (
      {
        fizyczne: 'physical',
        physical: 'physical',
        poison: 'poison',
        electric: 'lightning',
      } as Record<string, string>
    )[text] ??
    text
  );
}
export const rechargeSchema = z.enum(['short', 'long', 'dawn', 'none']);
export const resourcePoolSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  max: z.number().int().min(0).max(1000),
  remaining: z.number().int().min(0).max(1000),
  recharge: rechargeSchema.default('long'),
  recovery: z.string().max(100).default(''),
  cost: z.enum(['action', 'bonus', 'reaction', 'free']).default('free'),
  active: z.boolean().default(false),
  description: z.string().max(600).default(''),
  selections: z.array(z.string().max(80)).max(30).default([]),
});
export type ResourcePool = z.infer<typeof resourcePoolSchema>;
export const progressionSchema = z.object({
  speedBonus: z.number().int().min(0).max(60).default(0),
  raceId: z.string().max(80),
  subraceId: z.string().max(80).default(''),
  classes: z
    .array(
      z.object({
        classId: z.enum(classIds),
        level: z.number().int().min(1).max(20),
        subclassId: z.string().max(80).default(''),
      }),
    )
    .min(1)
    .max(12),
  feats: z.array(z.string().max(80)).max(12).default([]),
  choices: z.record(z.string(), z.array(z.string().max(80)).max(100)).default({}),
  hpHistory: z
    .array(
      z.object({
        classId: z.enum(classIds),
        value: z.number().int().min(1).max(30),
        method: z.enum(['maximum', 'average', 'roll', 'manual']),
      }),
    )
    .max(20)
    .default([]),
  automatic: z.boolean().default(true),
});
export type Progression = z.infer<typeof progressionSchema>;
export const characterRulesSchema = {
  experience: z.number().int().min(0).max(1000000000).default(0),
  progression: progressionSchema.nullable().default(null),
  resources: z.array(resourcePoolSchema).max(60).default([]),
  pactSlots: z
    .object({
      level: z.number().int().min(1).max(5),
      max: z.number().int().min(0).max(4),
      remaining: z.number().int().min(0).max(4),
    })
    .default({ level: 1, max: 0, remaining: 0 }),
  hitDice: z
    .array(
      z.object({
        classId: z.string(),
        sides: z.number().int().min(6).max(12),
        max: z.number().int().min(1).max(20),
        remaining: z.number().int().min(0).max(20),
      }),
    )
    .max(12)
    .default([]),
  summon: z
    .object({
      itemSource: z.string().optional(),
      remainingRounds: z.number().int().min(0).optional(),
      controllerId: z.string(),
      parentId: z.string(),
      initiativeMode: z.enum(['own', 'after-owner']).default('after-owner'),
      expiresOn: z.enum(['dismiss', 'concentration', 'long']).default('dismiss'),
    })
    .nullable()
    .default(null),
  rage: z
    .object({
      active: z.boolean(),
      startedRound: z.number().int(),
      attacked: z.boolean(),
      damaged: z.boolean(),
    })
    .default({ active: false, startedRound: 0, attacked: false, damaged: false }),
  portents: z.array(z.number().int().min(1).max(20)).max(3).default([]),
  flight: z
    .object({ active: z.boolean(), expiresRound: z.number().int().nullable() })
    .default({ active: false, expiresRound: null }),
};
export const campaignSettingsSchema = z.object({
  advancement: z.enum(['milestone', 'xp']).default('milestone'),
  flanking: z.boolean().default(false),
  hpMethod: z.enum(['average', 'roll', 'manual']).default('average'),
  allowMulticlass: z.boolean().default(true),
  allowFeats: z.boolean().default(true),
  packs: z
    .array(z.enum(['phb-2014', 'tasha-2020', 'wildemount-2020']))
    .min(1)
    .default(['phb-2014']),
  reviewRolls: z.boolean().default(false),
  actionApproval: z.boolean().optional(),
  autoResolve: z.boolean().optional(),
});
export type CampaignSettings = z.infer<typeof campaignSettingsSchema>;
export const rollReviewSchema = z.object({
  status: z.enum(['pending', 'accepted']),
  actorId: z.string(),
  kind: z.enum(['initiative', 'attack', 'save', 'ability']),
  natural: z.number().int(),
  candidates: z.array(z.number().int()).max(6),
  luckyUsed: z.boolean().default(false),
  replacement: z.string().optional(),
  checkId: z.string().optional(),
  deathSave: z.boolean().optional(),
  indomitableUsed: z.boolean().optional(),
});
