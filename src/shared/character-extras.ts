import { z } from 'zod';
import { conditionIds, type Condition } from './combat.js';
import type { Character, Spell } from './characters.js';
import { damageTypes, rechargeSchema } from './progression-schema.js';

export const namedBonusSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  target: z
    .string()
    .regex(
      /^(ac|attack|damage|spellAttack|spellDC|initiative|saves|save:(str|dex|con|int|wis|cha)|ability:(str|dex|con|int|wis|cha)|skill:[a-zA-Z]+)$/,
    ),
  value: z.number().int().min(-30).max(30),
  enabled: z.boolean(),
  note: z.string().max(300).default(''),
});
export const featureSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  source: z.enum(['ancestry', 'class', 'item', 'custom']).default('custom'),
  description: z.string().max(1000),
  enabled: z.boolean(),
  immuneConditions: z.array(z.enum(conditionIds)).max(14).default([]),
  advantageConditions: z.array(z.enum(conditionIds)).max(14).default([]),
  immuneTags: z
    .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
    .max(15)
    .default([]),
  damageResistances: z.array(z.enum(damageTypes)).max(13).optional(),
  damageImmunities: z.array(z.enum(damageTypes)).max(13).optional(),
  damageVulnerabilities: z.array(z.enum(damageTypes)).max(13).optional(),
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
export const inventoryItemSchema = z.object({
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
  requiresAttunement: z.boolean().default(false),
  attuned: z.boolean().default(false),
  description: z.string().max(1000).default(''),
  componentKey: z.string().max(80).default(''),
  unitValueGP: z.number().min(0).max(1000000).default(0),
  weight: z.number().min(0).max(1000).default(0),
  bonuses: z.array(namedBonusSchema).max(15).default([]),
  features: z.array(featureSchema).max(10).default([]),
  charges: z
    .object({
      max: z.number().int().min(1).max(100),
      remaining: z.number().int().min(0).max(100),
      recharge: rechargeSchema,
      recovery: z.string().max(100),
      destroyOnEmpty: z.boolean().default(false),
    })
    .nullable()
    .default(null),
  grantedSpell: z.string().max(80).default(''),
  magicItemId: z.string().max(80).optional(),
  spellDC: z.number().int().min(0).max(40).nullable().default(null),
  chargeCasting: z
    .object({ baseCost: z.number().int().min(1).max(100), upcast: z.boolean() })
    .optional(),
  spellStoring: z
    .object({
      capacity: z.literal(5),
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
      'Pierścień mieści najwyżej 5 kręgów zaklęć.',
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
  tags: z.array(z.string().max(60)).max(30).optional(),
  consumable: z
    .object({
      kind: z.enum(['healing', 'temp']),
      expression: z.string().min(1).max(100),
      cost: z.enum(['action', 'bonus', 'free']),
    })
    .nullable()
    .optional(),
  ammo: z
    .object({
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
export function effectiveBonuses(c: Character) {
  return [
    ...c.modifiers.map((b) => ({ ...b, source: 'Własny bonus' })),
    ...(c.wildShape ? [] : c.inventory)
      .filter(itemActive)
      .flatMap((i) => i.bonuses.map((b) => ({ ...b, source: i.name }))),
  ].filter((b) => b.enabled);
}
export const bonusTotal = (c: Character, target: string) =>
  effectiveBonuses(c)
    .filter((b) => b.target === target)
    .reduce((sum, b) => sum + b.value, 0);
export function effectiveFeatures(c: Character) {
  return [
    ...c.features,
    ...(c.wildShape ? [] : c.inventory).filter(itemActive).flatMap((i) => i.features),
  ].filter((f) => f.enabled);
}
export function itemActive(i: InventoryItem) {
  return (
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
  const features = effectiveFeatures(c),
    blocked = features.find(
      (f) =>
        (condition && f.immuneConditions.includes(condition)) ||
        tags.some((tag) => f.immuneTags.includes(tag)) ||
        (tags.includes('magical-sleep') && f.immuneConditions.includes('charmed')),
    );
  if (blocked) return blocked.name;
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
    ? Math.min(Math.floor((c.abilities.dex - 10) / 2), c.armor.dexCap ?? Infinity)
    : 0;
  return [
    { label: c.armor.label || 'Podstawa', value: c.armor.base },
    { label: 'DEX', value: dex },
    { label: 'Tarcza', value: c.armor.shield },
    { label: 'Inne (karta)', value: c.armor.bonus },
    ...effectiveBonuses(c)
      .filter((b) => b.target === 'ac')
      .map((b) => ({ label: `${b.label} · ${b.source}`, value: b.value })),
  ].filter((p, i) => i === 0 || p.value !== 0);
}
