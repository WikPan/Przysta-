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
export const blastInvocations = [
  'Agonizing Blast',
  'Eldritch Spear',
  'Repelling Blast',
  'Grasp of Hadar',
] as const;
export const traitBlockSchema = z
  .object({
    name: z.string().trim().min(1).max(64),
    level: z.number().int().min(1).max(20),
    effect: z.enum([
      'tag',
      'resist',
      'immune',
      'vision',
      'language',
      'ac',
      'speed',
      'initiative',
      'attack',
      'damage',
      'spellDC',
      'spellAttack',
      'saves',
      'pool',
      'hp',
      'skill',
      'score',
      'magicSave',
      'invocation',
      'strikeDice',
      'domainPower',
    ]),
    powerDC: z.number().int().min(1).max(40).optional(),
    vision: z.number().int().min(5).max(240).optional(),
    duration: z.number().int().min(1).max(6000).optional(),
    quantity: z.number().int().min(1).max(10).optional(),
    trigger: z.enum(['weapon', 'spell', 'both']).optional(),
    sides: z.enum(['4', '6', '8', '10', '12']).optional(),
    frequency: z.enum(['own', 'every']).optional(),
    value: z.number().int().min(1).max(5280),
    key: z.string().max(48),
    cost: z.enum(['free', 'action', 'bonus', 'reaction']),
    recharge: rechargeSchema,
    scale: z.enum(['fixed', 'level', 'proficiency']),
    note: z.string().max(300),
  })
  .superRefine((v, ctx) => {
    const invalid = () =>
      ctx.addIssue({ code: 'custom', message: 'Niepoprawne ustawienia bloczka ' + v.name });
    if (v.effect === 'invocation' && !blastInvocations.includes(v.key as never)) invalid();
    if (v.effect === 'strikeDice' && v.value > 6) invalid();
    if (
      ['resist', 'immune', 'strikeDice'].includes(v.effect) &&
      !damageTypes.some((k) => k === v.key)
    )
      invalid();
    if (v.effect === 'score' && !['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(v.key))
      invalid();
    if (v.effect === 'skill' && !/^[a-zA-Z]+$/.test(v.key)) invalid();
    if (['language', 'tag'].includes(v.effect) && !v.key.trim()) invalid();
    if (v.effect === 'domainPower' && v.value > 120) invalid();
    if (!['pool', 'vision', 'domainPower'].includes(v.effect) && v.value > 30) invalid();
  });
export const lineageSchema = z.object({
  layout: z
    .record(
      z.string().regex(/^(root|b\d+)$/),
      z.object({ x: z.number().min(0).max(20000), y: z.number().min(0).max(20000) }),
    )
    .optional(),
  size: z.enum(['tiny', 'small', 'medium', 'large']).optional(),
  creature: z
    .enum([
      'humanoid',
      'fey',
      'construct',
      'undead',
      'elemental',
      'fiend',
      'celestial',
      'dragon',
      'beast',
      'plant',
      'giant',
      'aberration',
      'other',
    ])
    .optional(),
  type: z.enum(['race', 'class', 'subclass']),
  name: z.string().trim().min(1).max(48),
  base: z.string().min(1).max(50),
  branch: z.string().max(50),
  tags: z.array(z.string().trim().min(1).max(48)).max(12),
  die: z.enum(['6', '8', '10', '12']),
  speed: z.number().int().min(0).max(150),
  blocks: z.array(traitBlockSchema).max(24),
  description: z.string().max(500),
});
export type Lineage = z.infer<typeof lineageSchema>;
export type TraitBlock = z.infer<typeof traitBlockSchema>;
export const progressionSchema = z.object({
  designs: z.array(lineageSchema).max(25).optional(),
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
      order: z.string().max(60).optional(),
      controllerId: z.string(),
      parentId: z.string(),
      projection: z.boolean().optional(),
      guest: z.enum(['monodrone', 'flumph', 'unicorn']).optional(),
      wildGuest: z.boolean().optional(),
      beastBond: z.string().max(40).optional(),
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
