import { domainPower } from './domain-powers.js';
import { designModifiers } from './designs.js';
import { bondSchema } from './bonds.js';
import { wardSchema, wardState } from './ward.js';
import { travelSchema, journey } from './travel.js';
import { arsenalSchema, chargeState } from './strikes.js';
import { mixSchema } from './doses.js';
import { z } from 'zod';
import { conditionIds, type Condition } from './combat.js';
import type { Character, Spell, Weapon } from './characters.js';
import { normalizeSpellTags } from './spell-tags.js';
import { damageKey, damageTypes, rechargeSchema } from './progression-schema.js';

export const namedBonusSchema = z
  .object({
    id: z.string().min(1).max(80),
    label: z.string().trim().min(1).max(80),
    target: z
      .string()
      .regex(
        /^((scoreFloor|scoreAdd):(str|dex|con|int|wis|cha)|proficiency|checks|weaponTraining|saveTraining:(str|dex|con|int|wis|cha)|(skillTraining|skillEdge|skillPlus):[a-zA-Z]+|spellHalfCover|minSpeed|jumpMultiplier|speed|ac|attack|damage|spellAttack|spellDC|initiative|saves|save:(str|dex|con|int|wis|cha)|ability:(str|dex|con|int|wis|cha)|skill:[a-zA-Z]+)$/,
      ),
    value: z.number().int().min(-30).max(30),
    scoreCap: z.number().int().min(1).max(30).optional(),
    enabled: z.boolean(),
    requiresTags: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
    note: z.string().max(300).default(''),
  })
  .refine(
    (b) => !b.target.startsWith('score') || b.value >= 1,
    'Wartość modyfikacji cechy musi wynosić od 1 do 30.',
  );
import { impactSchema } from './combat.js';
export const featureSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  source: z.enum(['ancestry', 'class', 'item', 'custom']).default('custom'),
  description: z.string().max(1000),
  enabled: z.boolean(),
  exceptRace: z.string().min(1).max(40).optional(),
  absorption: z
    .object({ rate: z.number().int().min(1).max(10), overflow: z.enum(['cap', 'burst', 'reject']) })
    .optional(),
  burst: z
    .object({
      radius: z.number().int().min(3).max(300),
      dc: z.number().int().min(1).max(40),
      escape: z.number().int().min(0).max(100),
      multiplier: z.number().int().min(1).max(20),
      type: z.enum(damageTypes),
    })
    .optional(),
  darkvision: z
    .object({ feet: z.number().int().min(1).max(1000), mode: z.enum(['minimum', 'add']) })
    .optional(),
  language: z.string().trim().min(1).max(50).optional(),
  dawnAppearance: z
    .object({ chance: z.number().int().min(1).max(100), trait: z.string().trim().min(1).max(50) })
    .optional(),
  immuneConditions: z.array(z.enum(conditionIds)).max(14).default([]),
  advantageConditions: z.array(z.enum(conditionIds)).max(14).default([]),
  immuneTags: z
    .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
    .max(15)
    .default([]),
  damageResistances: z.array(z.enum(damageTypes)).max(13).optional(),
  damageImmunities: z.array(z.enum(damageTypes)).max(13).optional(),
  damageVulnerabilities: z.array(z.enum(damageTypes)).max(13).optional(),
  light: z
    .object({
      alignment: z.enum(['good', 'neutral', 'evil', 'all']).optional(),
      minutes: z.number().int().min(0).max(1440).optional(),
      bright: z.number().int().min(0).max(1000),
      dim: z.number().int().min(0).max(1000),
      cost: z.enum(['free', 'action', 'bonus', 'always']),
    })
    .refine((r) => r.bright + r.dim > 0)
    .optional(),
  maximizeObjects: z.boolean().optional(),
  criticalProtection: z.boolean().optional(),
  freeAction: z.boolean().optional(),
  mindShielding: z.boolean().optional(),
  magicMissileImmunity: z.boolean().optional(),
  regrowth: z
    .object({
      unit: z.enum(['minutes', 'hours', 'days']),
      bonus: z.number().int().min(0).max(1000),
      sides: z.union([
        z.literal(0),
        z.literal(4),
        z.literal(6),
        z.literal(8),
        z.literal(10),
        z.literal(12),
        z.literal(20),
      ]),
    })
    .refine((r) => r.sides + r.bonus > 0, 'Czas odrastania musi być dodatni')
    .optional(),
  regeneration: z
    .object({
      minutes: z.number().int().min(1).max(1440),
      amount: z.number().int().min(1).max(100),
      sides: z.union([
        z.literal(0),
        z.literal(4),
        z.literal(6),
        z.literal(8),
        z.literal(10),
        z.literal(12),
        z.literal(20),
      ]),
    })
    .optional(),
  stabilizeDying: z.boolean().optional(),
  doubleHitDieHealing: z.boolean().optional(),
  magicResistance: z.boolean().optional(),
  magicSaveAbilities: z
    .array(z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']))
    .max(6)
    .optional(),
  saveAdvantageDamageTypes: z.array(z.enum(damageTypes)).max(13).optional(),
  nonmagicalResistances: z.array(z.enum(damageTypes)).max(13).optional(),
  nonmagicalImmunities: z.array(z.enum(damageTypes)).max(13).optional(),
  magicalResistances: z.array(z.enum(damageTypes)).max(13).optional(),
  tags: z.array(z.string().max(60)).max(20).optional(),
});
const ruleTags = z.array(z.string().trim().min(1).max(60)).max(12);
export const itemRuleSchema = z.object({
  id: z.string().uuid(),
  enabled: z.boolean(),
  trigger: z.enum(['weapon', 'spell']),
  frequency: z.enum(['turn', 'own', 'always']),
  criticalOnly: z.boolean(),
  whileLit: z.boolean().optional(),
  creaturesOnly: z.boolean().optional(),
  natural20: z.boolean().optional(),
  severAt: z.number().int().min(1).max(20).optional(),
  attackTags: ruleTags,
  ownerTags: ruleTags,
  targetTags: ruleTags,
  effect: z.enum(['damage', 'temp']),
  type: z.enum(damageTypes),
  count: z.number().int().min(1).max(10),
  sides: z.enum(['4', '6', '8', '10', '12', '20']),
  bonus: z.number().int().min(0).max(30),
});
export type ItemRule = z.infer<typeof itemRuleSchema>;
const forgeSchema = z.object({
  requiresFocus: z.string().max(80).optional(),
  tool: z.string().max(60).optional(),
  action: z.enum(['action', 'bonus', 'free']).optional(),
  maxLevel: z.number().int().min(1).max(9).optional(),
  rounds: z.number().int().min(1).max(10000).optional(),
  areaFeet: z.number().int().min(5).max(1000).optional(),
  rangeFeet: z.number().int().min(1).max(10000).optional(),
  target: z.enum(['beast', 'simple-beast', 'object', 'humanoid', 'self', 'aquatic']).optional(),
  scroll: z.boolean().optional(),
  castLevel: z.number().int().min(1).max(9).optional(),
  ability: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).optional(),
  attack: z.number().int().min(-10).max(30).optional(),
  slot: z.boolean(),
  restore: z.number().int().min(1).max(100),
  onKill: z.boolean(),
});
const poolSchema = z.object({
  risk: z.number().int().min(1).max(100).optional(),
  overdraws: z.number().int().min(0).max(100).optional(),
  empty: z.enum(['mundane', 'lose', 'consume']).optional(),
  surge: z.string().max(40).optional(),
  max: z.number().int().min(1).max(100),
  remaining: z.number().int().min(0).max(100),
  recharge: rechargeSchema,
  recovery: z.string().max(100),
  destroyOnEmpty: z.boolean().default(false),
});
export const tiers = [
  'common',
  'magic',
  'uncommon',
  'rare',
  'very rare',
  'legendary',
  'artifact',
] as const;
import { creatureTemplateSchema } from './creature-template.js';
export const relicSchema = z
  .object({
    form: z.string().min(1).max(54),
    template: creatureTemplateSchema.optional(),
    bond: bondSchema.optional(),
    minutes: z.number().int().min(1).max(1440),
    max: z.number().int().min(1).max(100),
    remaining: z.number().int().min(0).max(100),
    recharge: z.enum(['short', 'long', 'dawn', 'none']),
    cost: z.enum(['action', 'bonus']),
    mode: z.enum(['own', 'after-owner']).default('after-owner'),
  })
  .refine((r) => r.remaining <= r.max);
export type RelicPower = z.infer<typeof relicSchema>;
export const curseSchema = z.object({
  target: z.enum(['attack', 'saves', 'ac', 'initiative', 'damage', 'vulnerability', 'binding']),
  value: z.number().int().min(1).max(10),
  damage: z.enum(damageTypes),
  secondDamage: z.enum(damageTypes).optional(),
  note: z.string().max(200),
});
export const inventoryItemSchema = z.object({
  ward: wardSchema.optional(),
  protection: wardState.optional(),
  travel: travelSchema.optional(),
  journey: journey.optional(),
  reservoir: z
    .object({ capacity: z.number().int().min(1).max(800), full: z.boolean().default(false) })
    .optional(),
  waterPints: z.number().int().min(0).max(80000000).optional(),
  arsenal: arsenalSchema.optional(),
  armState: chargeState.optional(),
  planted: z.object({ x: z.number(), y: z.number() }).optional(),
  lit: z.boolean().optional(),
  burnLeft: z.number().int().min(0).max(14400).optional(),
  mindState: z
    .object({
      invisible: z.boolean().default(false),
      releasedSoulId: z.string().max(80).default(''),
      lastLivingWearer: z.string().max(80).default(''),
      allowedSenders: z.array(z.string().max(80)).max(100).default([]),
      soul: z
        .object({
          actorId: z.string().max(80),
          ownerId: z.string().max(80),
          name: z.string().max(80),
        })
        .nullable()
        .default(null),
    })
    .optional(),
  tier: z.enum(tiers).optional(),
  impact: impactSchema.optional(),
  reflectPercent: z.number().int().min(0).max(100).optional(),
  layout: z
    .record(
      z.string().regex(/^[a-z]+-?\d*$/),
      z.object({ x: z.number().finite(), y: z.number().finite() }),
    )
    .optional(),
  hitRules: z
    .array(itemRuleSchema)
    .max(6)
    .refine(
      (rs) => new Set(rs.map((r) => r.id)).size === rs.length,
      'Powielony identyfikator efektu.',
    )
    .optional(),
  forge: forgeSchema.optional(),
  customTags: z.array(z.string().min(1).max(60)).max(8).optional(),
  extraPowers: z
    .array(
      z.object({
        key: z.string().min(1).max(80),
        pool: poolSchema.optional(),
        casting: z
          .object({ baseCost: z.number().int().min(0).max(100), upcast: z.boolean() })
          .optional(),
        poolKey: z.string().min(1).max(80).optional(),
        config: forgeSchema,
        dc: z.number().int().min(0).max(40).nullable(),
      }),
    )
    .max(31)
    .optional(),
  transformation: relicSchema.optional(),
  calling: relicSchema.optional(),
  curse: curseSchema.optional(),
  inactiveDose: z.boolean().optional(),
  quickAccess: z.boolean().optional(),
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  location: z.enum(['equipment', 'backpack', 'components']),
  quantity: z.number().int().min(0).max(100000),
  equipped: z.boolean().default(false),
  stowedAt: z.enum(['belt', 'back']).optional(),
  slot: z
    .enum([
      'head',
      'neck',
      'cloak',
      'body',
      'hands',
      'main-hand',
      'off-hand',
      'ring-left',
      'ring-right',
      'belt',
      'feet',
      'other',
    ])
    .optional(),
  attuneClasses: z.array(z.string().trim().min(1).max(30)).max(15).optional(),
  requiresAttunement: z.boolean().default(false),
  attuned: z.boolean().default(false),
  description: z.string().max(1000).default(''),
  componentKey: z.string().max(80).default(''),
  unitValueGP: z.number().min(0).max(1000000).default(0),
  weight: z.number().min(0).max(1000).default(0),
  bonuses: z.array(namedBonusSchema).max(15).default([]),
  features: z.array(featureSchema).max(10).default([]),
  charges: poolSchema.nullable().default(null),
  grantedSpell: z.string().max(80).default(''),
  magicItemId: z.string().max(80).optional(),
  spellDC: z.number().int().min(0).max(40).nullable().default(null),
  chargeCasting: z
    .object({ baseCost: z.number().int().min(0).max(100), upcast: z.boolean() })
    .optional(),
  spellStoring: z
    .object({
      capacity: z.union([z.literal(3), z.literal(5)]),
      spells: z
        .array(
          z.object({
            id: z.string().uuid(),
            name: z.string().max(60),
            spell: z.record(z.string().max(80), z.unknown()),
            slotLevel: z.number().int().min(1).max(5),
            saveDC: z.number().int().min(0).max(40),
            attackBonus: z.number().int().min(-30).max(50),
            abilityModifier: z.number().int().min(-10).max(10).default(0),
            casterName: z.string().max(60),
            casterLevel: z.number().int().min(1).max(20),
          }),
        )
        .max(5),
    })
    .refine(
      (value) => value.spells.reduce((sum, s) => sum + s.slotLevel, 0) <= value.capacity,
      'Przekroczono pojemność magazynu zaklęć.',
    )
    .optional(),
  category: z
    .enum(['weapon', 'armor', 'potion', 'ammunition', 'component', 'gear', 'magic'])
    .optional(),
  armorProfile: z
    .object({
      base: z.number().int().min(0).max(30),
      addDex: z.boolean(),
      dexCap: z.number().int().min(0).max(10).nullable(),
      category: z.enum(['light', 'medium', 'heavy']),
    })
    .nullable()
    .optional(),
  tags: z.array(z.string().max(60)).max(80).optional(),
  consumable: z
    .object({
      mix: mixSchema.optional(),
      kind: z.enum([
        'mix',
        'healing',
        'temp',
        'flying',
        'enlarged',
        'reduced',
        'invisible',
        'blessed',
        'resistance',
      ]),
      rounds: z.number().int().min(1).max(6000).optional(),
      resistance: z.enum(damageTypes).optional(),
      expression: z.string().min(1).max(100),
      cost: z.enum(['action', 'bonus', 'free']),
    })
    .nullable()
    .optional(),
  ammo: z
    .object({
      damageType: z.enum(damageTypes).optional(),
      kind: z.enum(['arrows', 'bolts', 'bullets']),
      attackBonus: z.number().int().min(-10).max(10),
      magical: z.boolean(),
      extraDamage: z
        .object({
          count: z.number().int().min(0).max(10),
          sides: z.enum(['4', '6', '8', '10', '12', '20']),
          bonus: z.number().int().min(-30).max(30),
          type: z.string().max(40),
        })
        .optional(),
    })
    .nullable()
    .optional(),
});
export const materialSchema = z.object({
  key: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(1000),
  costGP: z.number().min(0).max(1000000).default(0),
  consumed: z.boolean(),
  requiredTool: z.boolean().optional(),
  perSlot: z.number().int().min(0).max(100).default(0),
});
export type NamedBonus = z.infer<typeof namedBonusSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type Material = z.infer<typeof materialSchema>;
export const featureLibrary: Feature[] = [
  {
    id: 'fey-ancestry',
    name: 'Fey Ancestry',
    source: 'ancestry',
    description:
      'Advantage na save przeciw zauroczeniu. Magia nie może Cię uśpić. To nie jest pełna odporność na zauroczenie.',
    enabled: true,
    immuneConditions: [],
    advantageConditions: ['charmed'],
    immuneTags: ['magical-sleep'],
  },
  {
    id: 'charm-immunity',
    name: 'Odporność na zauroczenie',
    source: 'custom',
    description:
      'Nie można nałożyć stanu zauroczenia. Włącz tylko, jeśli posiadasz odpowiednią zdolność.',
    enabled: true,
    immuneConditions: ['charmed'],
    advantageConditions: [],
    immuneTags: [],
  },
  {
    id: 'undead-sleep',
    name: 'Nieumarły — Sleep 2014',
    source: 'custom',
    description: 'Sleep z zasad 2014 nie działa na nieumarłych.',
    enabled: true,
    immuneConditions: [],
    advantageConditions: [],
    immuneTags: ['magical-sleep'],
  },
];
export const skillGroups = [
  {
    name: 'Społeczne',
    keys: ['deception', 'insight', 'intimidation', 'persuasion', 'performance'],
  },
  { name: 'Wiedza i badanie', keys: ['arcana', 'history', 'nature', 'religion', 'investigation'] },
  { name: 'Sprawność i skradanie', keys: ['acrobatics', 'athletics', 'sleightOfHand', 'stealth'] },
  { name: 'Teren i opieka', keys: ['animalHandling', 'perception', 'survival', 'medicine'] },
];
/** Same named magic item benefits do not stack; choose one active copy. */
export function activeBenefitItems(c: Character) {
  if (c.wildShape) return [];
  const seen = new Set<string>();
  return c.inventory.filter((i) => {
    if (!itemActive(i)) return false;
    if (!i.magicItemId) return true;
    if (seen.has(i.magicItemId)) return false;
    seen.add(i.magicItemId);
    return true;
  });
}
export function effectiveBonuses(c: Character) {
  return [
    ...c.inventory
      .filter(
        (i) => itemActive(i) && i.curse && !['binding', 'vulnerability'].includes(i.curse.target),
      )
      .map((i) => ({
        id: 'curse:' + i.id,
        label: 'Klątwa',
        source: i.name,
        target: i.curse!.target,
        value: -i.curse!.value,
        note: i.curse!.note,
        enabled: true,
        requiresTags: undefined,
        scoreCap: undefined,
      })),
    ...(c.recoveryPenalty
      ? ['attack', 'spellAttack', 'checks', 'saves', 'initiative'].map((target) => ({
          id: 'recovery-' + target,
          label: 'Powrót do życia',
          target,
          value: -c.recoveryPenalty!,
          enabled: true,
          note: 'Po długim odpoczynku kara maleje o 1.',
          source: 'Raise Dead',
          requiresTags: undefined,
          scoreCap: undefined,
        }))
      : []),
    ...designModifiers(c),
    ...c.modifiers.map((b) => ({ ...b, source: 'Własny bonus' })),
    ...activeBenefitItems(c).flatMap((i) =>
      i.bonuses.map((b) => ({ ...b, source: i.name, sourceId: i.id })),
    ),
  ].filter((b) => b.enabled);
}
export function hasShield(c: Character) {
  return (
    !!c.armor.shield ||
    (!c.wildShape &&
      c.inventory.some(
        (i) =>
          itemActive(i) &&
          (i.tags?.includes('shield') || i.bonuses.some((b) => b.enabled && b.id === 'shield')),
      ))
  );
}
export function characterTags(c: Character) {
  const tags = [
    c.creatureType,
    c.ancestry,
    ...(darkvisionFeet(c) ? ['darkvision'] : []),
    ...effectiveLanguages(c).map((l) => 'language-' + l),
    hasShield(c) ? 'with-shield' : 'no-shield',
    (c.armor.category && c.armor.category !== 'none') ||
    (!c.wildShape && c.inventory.some((i) => itemActive(i) && i.armorProfile))
      ? 'armored'
      : 'unarmored',
    ...(c.progression?.feats ?? []),
    ...(c.progression?.classes.map((cl) => cl.classId) ?? []),
  ];
  for (const f of effectiveFeatures(c)) {
    tags.push(
      f.id,
      ...(f.tags ?? []),
      ...f.advantageConditions.map((v) => 'advantage-' + v),
      ...f.immuneTags.map((v) => 'immune-' + v),
      ...f.immuneConditions.map((v) => 'immune-' + v),
      ...(f.damageResistances ?? []).map((v) => 'resist-' + v),
    );
    if (f.name === 'Fey Ancestry') tags.push('fey-ancestry');
  }
  return normalizeSpellTags(tags);
}
export function weaponTags(w: Weapon) {
  return normalizeSpellTags([
    'weapon',
    w.ranged || w.ammunition ? 'ranged' : 'melee',
    w.baseType ?? '',
    ...(['shortbow', 'longbow'].includes(w.baseType ?? '') ? ['bow'] : []),
    ...(['club', 'dagger', 'handaxe', 'light-hammer', 'sickle', 'scimitar', 'shortsword'].includes(
      w.baseType ?? '',
    )
      ? ['light', 'one-handed']
      : [
            'mace',
            'quarterstaff',
            'spear',
            'javelin',
            'longsword',
            'rapier',
            'warhammer',
            'battleaxe',
            'trident',
            'war-pick',
            'morningstar',
            'whip',
            'flail',
          ].includes(w.baseType ?? '')
        ? ['one-handed']
        : []),
    w.ability,
    damageKey(w.damage.type),
    ...(w.tags ?? []),
    ...(w.magical ? ['magical'] : []),
  ]);
}
export function offhandEligible(c: Character, w: Weapon, used: string[] = []) {
  const qualifies = (weapon: Weapon) => {
    const tags = weaponTags(weapon);
    return (
      weapon.equipped &&
      !weapon.ranged &&
      !weapon.ammunition &&
      !weapon.heavy &&
      !tags.includes('two-handed') &&
      (tags.includes('two-weapon') ||
        tags.includes('light') ||
        (tags.includes('one-handed') && c.progression?.feats.includes('dual-wielder')))
    );
  };
  return (
    !hasShield(c) &&
    qualifies(w) &&
    c.weapons.some((other) => other.id !== w.id && used.includes(other.id) && qualifies(other))
  );
}
export function situationalChecks(c: Character) {
  const tags = new Set(characterTags(c));
  return effectiveBonuses(c).filter(
    (b) =>
      /^(skillEdge|skillPlus):/.test(b.target) &&
      b.requiresTags?.every((t) => tags.has(t)) !== false,
  );
}
function matchingBonuses(c: Character, target: string, context: string[] = []) {
  let tags: Set<string> | undefined;
  return effectiveBonuses(c).filter((b) => {
    if (b.target !== target) return false;
    if (!b.requiresTags?.length) return true;
    tags ??= new Set([...characterTags(c), ...context]);
    return normalizeSpellTags(b.requiresTags).every((t) => tags!.has(t));
  });
}
export function bonusTotal(c: Character, target: string, context: string[] = []) {
  const values = matchingBonuses(c, target, context).map((b) => b.value);
  if (['minSpeed', 'jumpMultiplier', 'weaponTraining', 'spellHalfCover'].includes(target))
    return Math.max(0, ...values);
  return values.reduce((sum, n) => sum + n, 0);
}
// Resolve temporary equipment effects without writing them back into the character's base scores.
export function abilityScore(c: Character, key: keyof Character['abilities']) {
  let value = c.abilities[key];
  for (const b of matchingBonuses(c, 'scoreFloor:' + key)) value = Math.max(value, b.value);
  // Smaller caps first so inventory order never changes the result.
  const additions = matchingBonuses(c, 'scoreAdd:' + key).sort(
    (a, b) => (a.scoreCap ?? 20) - (b.scoreCap ?? 20),
  );
  for (const b of additions) value = Math.max(value, Math.min(b.scoreCap ?? 20, value + b.value));
  return value;
}
export function equipmentHP(c: Character) {
  const base = Math.floor((c.abilities.con - 10) / 2);
  const con = Math.floor((abilityScore(c, 'con') - 10) / 2);
  const history = c.progression?.hpHistory;
  return history?.length === c.level
    ? history.reduce((sum, h) => sum + Math.max(1, h.value + con) - Math.max(1, h.value + base), 0)
    : (con - base) * c.level;
}
export function weaponProficient(c: Character, w: Weapon) {
  return (
    w.proficient ||
    (c.proficiencies.weapons.includes('Krótki miecz') && w.baseType === 'shortsword') ||
    (c.proficiencies.weapons.includes('Prosta') &&
      (weaponTags(w).includes('simple') ||
        [
          'club',
          'dagger',
          'greatclub',
          'handaxe',
          'javelin',
          'light-hammer',
          'mace',
          'quarterstaff',
          'sickle',
          'spear',
          'light-crossbow',
          'dart',
          'shortbow',
          'sling',
        ].includes(w.baseType ?? ''))) ||
    ((!!domainPower(c, 'valorTraining') ||
      c.proficiencies.weapons.some((v) => v === 'Martial' || v === 'Bojowa')) &&
      (weaponTags(w).includes('martial') ||
        [
          'battleaxe',
          'flail',
          'glaive',
          'greataxe',
          'greatsword',
          'halberd',
          'lance',
          'longsword',
          'maul',
          'morningstar',
          'pike',
          'rapier',
          'scimitar',
          'shortsword',
          'trident',
          'war-pick',
          'warhammer',
          'whip',
          'blowgun',
          'hand-crossbow',
          'heavy-crossbow',
          'longbow',
          'net',
        ].includes(w.baseType ?? ''))) ||
    bonusTotal(c, 'weaponTraining', weaponTags(w)) > 0
  );
}
export function ancestryKey(c: Character) {
  if (c.progression?.raceId) return c.progression.raceId;
  const a = c.ancestry.trim().toLowerCase();
  if (/krasnolud|dwarf|dwarves/.test(a)) return 'dwarf';
  if (/half-elf|półelf/.test(a)) return 'half-elf';
  if (/drow|elf/.test(a)) return 'elf';
  if (/half-orc|półork/.test(a)) return 'half-orc';
  if (/gnom/.test(a)) return 'gnome';
  if (/człowiek/.test(a)) return 'human';
  return a;
}
export function darkvisionFeet(c: Character) {
  const race = ancestryKey(c);
  let floor = ['dwarf', 'elf', 'half-elf', 'half-orc', 'gnome', 'tiefling'].includes(race) ? 60 : 0;
  if (
    race === 'elf' &&
    (c.progression?.subraceId === 'drow' || (!c.progression && /drow/i.test(c.ancestry)))
  )
    floor = 120;
  if (
    c.modifiers.some((m) => m.id === 'effect:nightSight') ||
    c.arcana.eye === 'dark' ||
    c.arcana.stone === 'dark'
  )
    floor = Math.max(floor, 60);
  let extra = 0;
  for (const f of effectiveFeatures(c)) {
    const rule = f.darkvision;
    if (!rule) continue;
    if (rule.mode === 'minimum') floor = Math.max(floor, rule.feet);
    else extra += rule.feet;
  }
  return floor + extra;
}
export function effectiveLanguages(c: Character) {
  return [
    ...new Set([
      ...c.languages,
      ...c.modifiers.flatMap((m) =>
        m.id === 'effect:comprehend-languages'
          ? ['Rozumienie wszystkich języków']
          : m.id === 'effect:speak-with-animals'
            ? ['Mowa bestii']
            : m.id === 'effect:speak-with-plants'
              ? ['Mowa roślin']
              : [],
      ),
      ...effectiveFeatures(c).flatMap((f) => (f.language ? [f.language] : [])),
    ]),
  ];
}
export function effectiveFeatures(c: Character) {
  const shape = c.wildShape?.formId;
  const elemental = shape?.startsWith('element-')
    ? featureSchema.parse({
        id: 'form-element',
        name: c.wildShape!.name,
        source: 'class',
        enabled: true,
        description: 'Odporności formy',
        immuneConditions: [
          'poisoned',
          'paralyzed',
          'petrified',
          'unconscious',
          ...(shape === 'element-earth' ? [] : ['prone', 'grappled', 'restrained']),
        ],
        darkvision: { feet: 60, mode: 'minimum' },
        damageImmunities: shape === 'element-fire' ? ['poison', 'fire'] : ['poison'],
        nonmagicalResistances: ['bludgeoning', 'piercing', 'slashing'],
        damageResistances:
          shape === 'element-air'
            ? ['lightning', 'thunder']
            : shape === 'element-water'
              ? ['acid']
              : [],
        damageVulnerabilities: shape === 'element-earth' ? ['thunder'] : [],
      })
    : null;
  return [
    ...(elemental ? [elemental] : []),
    ...c.inventory
      .filter((i) => itemActive(i) && i.curse?.target === 'vulnerability')
      .map((i) =>
        featureSchema.parse({
          id: 'curse:' + i.id,
          name: 'Klątwa · ' + i.name.slice(0, 60),
          description: i.curse!.note,
          source: 'item',
          enabled: true,
          damageVulnerabilities: [
            i.curse!.damage,
            ...(i.curse!.secondDamage ? [i.curse!.secondDamage] : []),
          ],
        }),
      ),
    ...c.features,
    ...activeBenefitItems(c).flatMap((i) => i.features),
  ].filter((f) => f.enabled && (!f.exceptRace || f.exceptRace !== ancestryKey(c)));
}
export function itemActive(i: InventoryItem) {
  return (
    !i.planted &&
    i.location === 'equipment' &&
    i.equipped &&
    !i.stowedAt &&
    i.quantity > 0 &&
    (!i.requiresAttunement || i.attuned)
  );
}
export const equipmentSlots = [
  ['head', 'Głowa'],
  ['neck', 'Szyja'],
  ['cloak', 'Płaszcz'],
  ['body', 'Pancerz / ubranie'],
  ['hands', 'Rękawice'],
  ['main-hand', 'Główna ręka'],
  ['off-hand', 'Druga ręka'],
  ['ring-left', 'Pierścień I'],
  ['ring-right', 'Pierścień II'],
  ['belt', 'Pas'],
  ['feet', 'Buty'],
  ['other', 'Akcesorium'],
] as const;
export function immunityReason(c: Character, condition: Condition | null, tags: string[] = []) {
  if (
    tags.includes('disease') &&
    activeBenefitItems(c).some((i) => i.ward?.flags.includes('disease'))
  )
    return 'Ochrona przed chorobą';
  if (
    c.rage.active &&
    condition &&
    ['charmed', 'frightened'].includes(condition) &&
    domainPower(c, 'mindless')
  )
    return 'Mindless Rage';
  const features = effectiveFeatures(c),
    blocked = features.find(
      (f) =>
        (condition && f.immuneConditions.includes(condition)) ||
        tags.some((tag) => f.immuneTags.includes(tag)) ||
        (tags.includes('magical-sleep') && f.immuneConditions.includes('charmed')),
    );
  if (blocked) return blocked.name;
  const magical = tags.some((t) => ['spell-effect', 'magical'].includes(t));
  if (magical && condition && ['slowed', 'restrained', 'paralyzed'].includes(condition)) {
    const ward = features.find((f) => f.freeAction);
    if (ward) return ward.name;
  }
  if (
    magical &&
    tags.some((t) =>
      ['mind-reading', 'lie-detection', 'alignment-detection', 'creature-type-detection'].includes(
        t,
      ),
    )
  ) {
    const ward = features.find((f) => f.mindShielding);
    if (ward) return ward.name;
  }
  if (tags.includes('magical-sleep') && c.creatureType === 'undead') return 'Nieumarły';
  return null;
}
export function advantageReason(c: Character, condition: Condition | null) {
  return condition
    ? (effectiveFeatures(c).find((f) => f.advantageConditions.includes(condition))?.name ?? null)
    : null;
}
export function magicalSaveAdvantage(
  c: Character,
  ability: Character['spellAbility'],
  magical: boolean,
  saveDamageTypes: string[] = [],
) {
  const active = effectiveFeatures(c);
  const poison = active.find((f) =>
    f.saveAdvantageDamageTypes?.some((t) => saveDamageTypes.includes(t)),
  );
  if (poison) return poison.name;
  if (!magical) return null;
  const feature = active.find((f) => f.magicResistance || f.magicSaveAbilities?.includes(ability));
  if (feature) return feature.name;
  // Older saved gnomes have the generated trait without its structured save metadata.
  const legacy = c.features.find((f) => f.id === 'build-gnome-cunning');
  return c.progression?.raceId === 'gnome' &&
    ['int', 'wis', 'cha'].includes(ability) &&
    (!legacy || legacy.enabled)
    ? 'Gnome Cunning'
    : null;
}
export function materialsFor(c: Character, spell: Spell, slot: number) {
  const missing: string[] = [],
    uses: { itemId: string; quantity: number; consumed: boolean }[] = [];
  let maxCasts: number | null = null;
  const hasM = /(^|[,\s])M([,\s(]|$)/i.test(spell.components),
    replaceable = c.componentMode === 'pouch' || c.componentMode === 'focus';
  if (hasM && !spell.materials.length && !replaceable)
    missing.push('Uzupełnij składniki M w kreatorze lub wybierz woreczek / fokus.');
  for (const requirement of spell.materials) {
    if (!requirement.consumed && !requirement.costGP && replaceable && !requirement.requiredTool)
      continue;
    const needed = requirement.quantity + Math.max(0, slot - spell.level) * requirement.perSlot;
    const stacks = c.inventory.filter(
      (i) =>
        (i.location === 'components' || requirement.requiredTool) &&
        i.componentKey.trim().toLowerCase() === requirement.key.trim().toLowerCase() &&
        i.unitValueGP >= requirement.costGP &&
        i.quantity > 0,
    );
    const available = stacks.reduce((sum, i) => sum + i.quantity, 0);
    if (available < needed)
      missing.push(
        `${requirement.label}: ${available}/${needed}${requirement.costGP ? ` (jednostka ≥ ${requirement.costGP} gp)` : ''}`,
      );
    if (requirement.consumed)
      maxCasts = Math.min(maxCasts ?? Infinity, Math.floor(available / needed));
    let left = needed;
    for (const item of stacks) {
      const quantity = Math.min(left, item.quantity);
      if (quantity > 0) uses.push({ itemId: item.id, quantity, consumed: requirement.consumed });
      left -= quantity;
    }
  }
  return { possible: missing.length === 0, maxCasts: missing.length ? 0 : maxCasts, missing, uses };
}
export function armorParts(c: Character) {
  const dex = c.armor.addDex
    ? Math.min(Math.floor((abilityScore(c, 'dex') - 10) / 2), c.armor.dexCap ?? Infinity)
    : 0;
  return [
    { label: c.armor.label || 'Podstawa', value: c.armor.base },
    { label: 'DEX', value: dex },
    { label: 'Tarcza', value: c.armor.shield },
    { label: 'Inne (karta)', value: c.armor.bonus },
    ...matchingBonuses(c, 'ac').map((b) => ({ label: `${b.label} · ${b.source}`, value: b.value })),
  ].filter((p, i) => i === 0 || p.value !== 0);
}

/** Suppress existing magical restraints without deleting the underlying effect. */
export function conditionSuppressed(
  c: Character | undefined,
  e: { condition: string; tags: string[] },
) {
  return (
    !!c &&
    (e.tags.some((t) => t.startsWith('calmed:')) ||
      (c.rage.active &&
        ['charmed', 'frightened'].includes(e.condition) &&
        !!domainPower(c, 'mindless')) ||
      (e.tags.includes('disease') &&
        activeBenefitItems(c).some((i) => i.ward?.flags.includes('disease'))) ||
      (['slowed', 'restrained', 'paralyzed'].includes(e.condition) &&
        e.tags.some((t) => ['spell-effect', 'magical'].includes(t)) &&
        effectiveFeatures(c).some((f) => f.freeAction)))
  );
}
