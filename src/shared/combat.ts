import { weatherNames } from './weather.js';
import { strikeRule } from './strikes.js';
import { doseEffect } from './doses.js';
import { z } from 'zod';

export const impactSchema = z.object({
  condition: z.enum([
    'burning',
    'poisoned',
    'prone',
    'paralyzed',
    'stunned',
    'blinded',
    'frightened',
    'restrained',
    'charmed',
    'deafened',
    'incapacitated',
    'unconscious',
  ]),
  ability: z.enum(['none', 'str', 'dex', 'con', 'int', 'wis', 'cha']),
  dc: z.number().int().min(1).max(40),
  rounds: z.number().int().min(1).max(600),
  repeat: z.boolean(),
});
export const conditionNames = {
  itemEffect: 'Efekt przedmiotu',
  jumpSpell: 'Skok ×3',
  blinded: 'Oślepienie',
  charmed: 'Zauroczenie',
  deafened: 'Ogłuszenie słuchu',
  frightened: 'Przerażenie',
  grappled: 'Pochwycenie',
  incapacitated: 'Obezwładnienie',
  invisible: 'Niewidzialność',
  paralyzed: 'Paraliż',
  petrified: 'Skamienienie',
  poisoned: 'Zatrucie',
  prone: 'Powalenie',
  restrained: 'Unieruchomienie',
  stunned: 'Ogłuszenie',
  unconscious: 'Nieprzytomność',
  haste: 'Haste',
  lethargy: 'Osłabienie po Haste',
  resistance: 'Odporność z mikstury',
  burning: 'Podpalenie',
  blessed: 'Bless',
  hexed: 'Hex',
  dodging: 'Dodge',
  disengaged: 'Disengage',
  hidden: 'Ukrycie',
  mageArmor: 'Mage Armor',
  enlarged: 'Powiększenie',
  reduced: 'Pomniejszenie',
  flying: 'Lot',
  guided: 'Guiding Bolt',
  crusherExposed: 'Odsłonięcie (Crusher)',
  slowed: 'Spowolnienie',
  healingBlocked: 'Blokada leczenia (Chill Touch)',
  domain: 'Moc domeny',
  shocked: 'Brak reakcji (Shocking Grasp)',
} as const;
export const conditionIds = Object.keys(conditionNames) as [
  keyof typeof conditionNames,
  ...(keyof typeof conditionNames)[],
];
export type Condition = keyof typeof conditionNames;
export const disabledConditions: Condition[] = [
  'incapacitated',
  'paralyzed',
  'petrified',
  'stunned',
  'unconscious',
];
export const targetingSchema = z.object({
  support: z.enum(['auto', 'anchored', 'surface', 'none']).optional(),
  kind: z.enum(['creatures', 'self', 'area']).default('creatures'),
  rangeFeet: z.number().min(0).max(10000).default(60),
  forward: z.boolean().optional(),
  clusterFeet: z.number().int().min(0).max(1000).optional(),
  baseTargets: z.number().int().min(1).max(40).default(1),
  extraTargetsPerSlot: z.number().int().min(0).max(10).default(0),
  scaleCantripTargets: z.boolean().default(false),
  shape: z.enum(['circle', 'cone', 'line', 'cube']).default('circle'),
  sizeFeet: z.number().min(5).max(1000).default(20),
  heightFeet: z.number().min(1).max(1000).optional(),
  ring: z.boolean().optional(),
  widthFeet: z.number().min(5).max(1000).default(5),
  extraSizePerSlot: z.number().min(0).max(100).default(0),
  origin: z.enum(['point', 'caster']).default('point'),
  persistent: z.boolean().default(false),
});
export type Targeting = z.infer<typeof targetingSchema>;
export const defaultTargeting = () => targetingSchema.parse({});
export const pointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  altitude: z.number().min(0).max(5000).optional(),
});
export const areaSchema = pointSchema.extend({
  angle: z
    .number()
    .finite()
    .min(-Math.PI * 2)
    .max(Math.PI * 2),
  shape: z.enum(['circle', 'cone', 'line', 'cube']),
  sizeFeet: z.number().min(5).max(1000),
  heightFeet: z.number().min(1).max(1000).optional(),
  ring: z.boolean().optional(),
  widthFeet: z.number().min(5).max(1000),
});
export type Area = z.infer<typeof areaSchema>;
export type CastIntent = {
  characterId: string;
  kind: 'weapon' | 'spell';
  key: string;
  slotLevel?: number;
  ritual?: boolean;
  mode?: 'normal' | 'advantage' | 'disadvantage';
  slotSource?: 'spellcasting' | 'pact' | 'item' | 'invocation' | 'ancestry';
  itemId?: string;
  metamagic?: import('./magic.js').Metamagic;
  offhand?: boolean;
  polearmBonus?: boolean;
  maneuver?: string;
  repelAll?: boolean;
  reactionTo?: string;
  opportunityId?: string;
  improvisedItemId?: string;
  targetIds?: string[];
};
const actorSchema = z.object({
  id: z.string(),
  initiative: z.number().int(),
  action: z.boolean(),
  bonus: z.boolean(),
  reaction: z.boolean(),
  attacks: z.number().int().min(0).max(20),
  attackAction: z.boolean(),
  usedItemRules: z.array(z.string().max(130)).optional(),
  flurryRemaining: z.number().int().min(0).max(2).optional(),
  windStep: z.boolean().optional(),
  attackWeapons: z.array(z.string()).max(40).optional(),
  moved: z.number().min(0),
  walked: z.number().min(0).optional(),
  bonusSpell: z.boolean(),
  incompatibleSpell: z.boolean(),
  turnNaturalFlight: z.boolean().optional(),
  turnStart: pointSchema.nullable().default(null),
  hasteAction: z.boolean().optional(),
  extraMovement: z.number().min(0).optional(),
});
const checkSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  kind: z.enum(['concentration', 'save', 'condition']),
  ability: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']),
  dc: z.number().int().min(0).max(1000),
  label: z.string(),
  entryId: z.string().nullable(),
  effectId: z.string().nullable(),
  concentrationId: z.string().nullable(),
  result: z.number().nullable(),
  success: z.boolean().nullable(),
  condition: z.enum(conditionIds).nullable().default(null),
  spell: z.boolean().default(false),
  magical: z.boolean().optional(),
  disadvantage: z.boolean().optional(),
  advantage: z.boolean().optional(),
  forcedSuccess: z.boolean().optional(),
  impact: impactSchema.optional(),
  impactSource: z.string().optional(),
  maneuverSourceId: z.string().optional(),
});
export const effectSchema = z.object({
  wound: z.object({ rule: strikeRule, stacks: z.number().int().positive() }).optional(),
  dose: doseEffect
    .extend({
      gear: z.string(),
      left: z.number().int(),
      ammo: z.boolean(),
      anchor: z.object({ x: z.number(), y: z.number() }).optional(),
    })
    .optional(),
  id: z.string(),
  actorId: z.string(),
  condition: z.enum(conditionIds),
  sourceId: z.string().nullable(),
  concentrationId: z.string().nullable(),
  label: z.string().max(100),
  saveAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).nullable(),
  dc: z.number().int().min(0).max(1000),
  timing: z.enum(['start', 'end']),
  expiresRound: z.number().int().nullable(),
  tags: z.array(z.string()).default([]),
  position: z.object({ x: z.number(), y: z.number() }).optional(),
  radius: z.number().optional(),
  recipients: z.array(z.string()).optional(),
  expiresAt: z.number().nonnegative().optional(),
});
export const relationSchema = z.enum(['all', 'ally', 'enemy', 'self']);
const junction = z.object({ op: z.enum(['AND', 'OR']), not: z.boolean() });
const term = z
  .object({ subject: z.enum(['target', 'caster']), not: z.boolean() })
  .and(
    z.discriminatedUnion('field', [
      z.object({ field: z.literal('condition'), value: z.enum(conditionIds) }),
      z.object({ field: z.literal('tag'), value: z.string().trim().min(1).max(60) }),
      z.object({ field: z.literal('hpValue'), value: z.number().int().min(0).max(9999) }),
      z.object({ field: z.literal('hp'), value: z.number().int().min(0).max(100) }),
      z.object({ field: z.enum(['self', 'ally', 'concentration', 'airborne']) }),
    ]),
  );
const group = junction.extend({ terms: z.array(term).min(1).max(6) });
export const stepSchema = z.object({
  logic: junction.extend({ groups: z.array(group).min(1).max(6) }).optional(),
  scale: z
    .object({
      mode: z.enum(['slot', 'tier', 'level']),
      every: z.number().int().min(1).max(20),
      dice: z.number().int().min(0).max(5),
      bonus: z.number().int().min(0).max(20),
      rounds: z.number().int().min(0).max(100),
      units: z.number().int().min(0).max(19).optional(),
    })
    .optional(),
  id: z.string().regex(/^fx\d{1,3}$/),
  parent: z.string().regex(/^(cast|state|fx\d{1,3})$/),
  when: z.enum([
    'combined',
    'applied',
    'hit',
    'failed',
    'passed',
    'start',
    'end',
    'enter',
    'after',
  ]),
  kind: z.enum(['damage', 'heal', 'condition', 'temp', 'cleanse', 'move', 'kill', 'stabilize']),
  distance: z.number().int().min(-100).max(100).optional(),
  repeat: z.enum(['none', 'str', 'dex', 'con', 'int', 'wis', 'cha']).optional(),
  choices: z.array(z.enum(conditionIds)).max(12).optional(),
  optionalMove: z.boolean().optional(),
  untilSaved: z.boolean().optional(),
  onlyLargeOrSmaller: z.boolean().optional(),
  relation: relationSchema,
  count: z.number().int().min(0).max(20),
  sides: z.enum(['4', '6', '8', '10', '12', '20']),
  bonus: z.number().int().min(-30).max(30),
  damage: z.string().max(40),
  condition: z.enum(conditionIds),
  rounds: z.number().int().min(1).max(600),
  save: z.enum(['none', 'str', 'dex', 'con', 'int', 'wis', 'cha']),
  half: z.boolean(),
});
export type SpellStep = z.infer<typeof stepSchema>;
export const stepsSchema = z
  .array(stepSchema)
  .max(16)
  .refine((rows) => {
    const seen = new Set<string>();
    for (const r of rows) {
      if (
        (r.when === 'combined' &&
          (r.kind !== 'damage' || r.save !== 'none' || r.logic || r.relation !== 'all')) ||
        seen.has(r.id) ||
        (r.when === 'after') !== (r.parent !== 'cast') ||
        (r.parent.startsWith('fx') &&
          (!seen.has(r.parent) || !rows.some((p) => p.id === r.parent && p.kind === 'condition')))
      )
        return false;
      seen.add(r.id);
    }
    return true;
  }, 'Połącz efekt po zakończeniu z wcześniejszym stanem.');
const concentrationSchema = z.object({
  moveZoneFeet: z.number().int().min(0).max(500).optional(),
  driftFeet: z.number().int().min(0).max(100).optional(),
  driftRound: z.number().int().optional(),
  autoAnchored: z.boolean().optional(),
  burns: z
    .array(
      pointSchema.extend({
        top: z.number().nonnegative().optional(),
        until: z.number().int().nullable(),
        actor: z.string(),
      }),
    )
    .optional(),
  steps: stepsSchema.optional(),
  spellDC: z.number().optional(),
  relation: relationSchema.optional(),
  id: z.string(),
  actorId: z.string(),
  label: z.string(),
  targetIds: z.array(z.string()),
  area: areaSchema.nullable(),
  expiresRound: z.number().int().nullable(),
  spellId: z.string().optional(),
  durationText: z.string().optional(),
  tags: z.array(z.string()).optional(),
});
export const combatSchema = z.object({
  followups: z
    .array(
      z.object({
        anchor: z.string(),
        target: z.string(),
        source: z.string(),
        label: z.string(),
        dc: z.number(),
        steps: stepsSchema,
        parent: z.string(),
      }),
    )
    .optional(),
  active: z.boolean(),
  phase: z.enum(['initiative', 'active']).default('active'),
  revision: z.number().int(),
  round: z.number().int().min(0),
  currentId: z.string().nullable(),
  legendaryPause: z.boolean().optional(),
  weather: z.enum(weatherNames).optional(),
  currentWeather: z.enum(weatherNames).optional(),
  actors: z.array(actorSchema),
  opportunities: z
    .array(
      z.object({
        id: z.string(),
        actorId: z.string(),
        targetId: z.string(),
        projectionId: z.string().optional(),
        weaponId: z.string(),
        from: pointSchema,
      }),
    )
    .max(50)
    .optional(),
  pendingMovement: z
    .object({
      actorId: z.string(),
      from: pointSchema,
      to: pointSchema,
      cost: z.number(),
      airborne: z.boolean().optional(),
      walkedAfter: z.number().nonnegative().optional(),
    })
    .nullable()
    .optional(),
  help: z
    .array(z.object({ helperId: z.string(), targetId: z.string() }))
    .max(50)
    .optional(),
  checks: z.array(checkSchema),
  effects: z.array(effectSchema),
  concentrations: z.array(concentrationSchema),
  zones: z
    .array(
      z.object({
        id: z.string(),
        actorId: z.string(),
        label: z.string(),
        area: areaSchema,
        spellId: z.string().optional(),
        steps: stepsSchema.optional(),
        spellDC: z.number().optional(),
        relation: relationSchema.optional(),
        slipDC: z.number().int().min(1).max(30).optional(),
        untilEnd: z.boolean().optional(),
        ground: z.string().max(40).optional(),
        expiresRound: z.number().int().nullable(),
      }),
    )
    .default([]),
  zoneTravel: z
    .array(
      z.object({ actorId: z.string(), zoneId: z.string(), remainder: z.number().min(0).max(5) }),
    )
    .optional(),
  settings: z.object({
    concentrationAuto: z.boolean(),
    concentrationMinDC: z.number().int().min(1).max(50),
  }),
});
export type Combat = z.infer<typeof combatSchema>;
export type CombatCheck = z.infer<typeof checkSchema>;
export const emptyCombat = (): Combat => ({
  active: false,
  phase: 'active',
  revision: 0,
  round: 0,
  currentId: null,
  actors: [],
  checks: [],
  effects: [],
  concentrations: [],
  zones: [],
  settings: { concentrationAuto: false, concentrationMinDC: 10 },
});
type SpatialPoint = { x: number; y: number; altitude?: number };
export const feetDistance = (a: SpatialPoint, b: SpatialPoint, gridSize: number) =>
  Math.hypot(
    ((a.x - b.x) * 5) / gridSize,
    ((a.y - b.y) * 5) / gridSize,
    (a.altitude ?? 0) - (b.altitude ?? 0),
  );
export function areaContains(area: Area, point: SpatialPoint, gridSize: number) {
  const dz = Math.abs((point.altitude ?? 0) - (area.altitude ?? 0));
  const dx = ((point.x - area.x) / gridSize) * 5,
    dy = ((point.y - area.y) / gridSize) * 5;
  const x = dx * Math.cos(area.angle) + dy * Math.sin(area.angle),
    y = -dx * Math.sin(area.angle) + dy * Math.cos(area.angle);
  if (area.heightFeet && ((point.altitude ?? 0) < (area.altitude ?? 0) || dz > area.heightFeet))
    return false;
  if (area.shape === 'circle' && (area.ring || area.heightFeet)) {
    const radius = Math.hypot(dx, dy);
    return (
      radius <= area.sizeFeet + 0.01 &&
      (!area.ring || radius >= area.sizeFeet - area.widthFeet - 0.01)
    );
  }
  if (area.shape === 'line' && area.heightFeet)
    return x >= -0.01 && x <= area.sizeFeet + 0.01 && Math.abs(y) <= area.widthFeet / 2 + 0.01;
  if (area.shape === 'circle') return Math.hypot(dx, dy, dz) <= area.sizeFeet + 0.01;
  if (area.shape === 'cube')
    return (
      (area.heightFeet !== undefined || dz <= area.sizeFeet / 2 + 0.01) &&
      Math.abs(x) <= area.sizeFeet / 2 + 0.01 &&
      Math.abs(y) <= area.sizeFeet / 2 + 0.01
    );
  if (area.shape === 'line')
    return (
      x >= -0.01 && x <= area.sizeFeet + 0.01 && Math.hypot(y, dz) <= area.widthFeet / 2 + 0.01
    );
  return x > 0 && x <= area.sizeFeet + 0.01 && Math.hypot(y, dz) <= x / 2 + 0.01;
}
export const targetCount = (t: Targeting, spellLevel: number, slot: number, level: number) =>
  Math.min(
    40,
    t.baseTargets *
      (spellLevel === 0 && t.scaleCantripTargets
        ? level >= 17
          ? 4
          : level >= 11
            ? 3
            : level >= 5
              ? 2
              : 1
        : 1) +
      Math.max(0, slot - spellLevel) * t.extraTargetsPerSlot,
  );

export function forwardArea(a: Area, t: Targeting, size: number) {
  if (!t.forward || t.origin !== 'caster' || a.shape !== 'cube') return a;
  const d = ((a.sizeFeet / 2 + 2.5) * size) / 5;
  return { ...a, x: a.x + d * Math.cos(a.angle), y: a.y + d * Math.sin(a.angle) };
}
