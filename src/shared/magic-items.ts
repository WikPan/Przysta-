import { itemSpells } from './item-spells.js';
import { z } from 'zod';
import { spellSchema, spellLibrary, type Spell } from './characters.js';
import type { InventoryItem } from './character-extras.js';

export const magicStoreSchema = z.object({
  requestId: z.string().uuid(),
  characterId: z.string().max(80),
  targetCharacterId: z.string().max(80).optional(),
  itemId: z.string().max(80),
  spellId: z.string().max(80),
  slotLevel: z.number().int().min(1).max(5),
  slotSource: z.enum(['spellcasting', 'pact']).default('spellcasting'),
});
export function storedItemSpell(item: InventoryItem | undefined, key: string) {
  return item?.spellStoring?.spells.find((entry) => `stored:${entry.id}` === key);
}
export const layHands = 'lay-on-hands';
export const powerList: Spell[] = [
  {
    ...spellLibrary.find((s) => s.id === 'cure-wounds')!,
    id: layHands,
    name: 'Lay on Hands',
    level: 0,
    addAbility: false,
    upcastDice: 0,
    description: 'Dotyk · wydaj 1 punkt za 1 HP. Nie działa na nieumarłych ani konstrukty.',
  },
  ...spellLibrary,
  ...itemSpells,
];
// Views keep the original charge object so all consumers debit the same pool.
export function powerItem(i: InventoryItem, key: string): InventoryItem {
  if (key === i.grantedSpell) return i;
  const extra = i.extraPowers?.find((p) => p.key === key);
  if (!extra) return i;
  const parent = extra.poolKey
    ? i.extraPowers?.find((p) => p.key === extra.poolKey && p.pool)
    : undefined;
  return {
    ...i,
    grantedSpell: key,
    charges: extra.pool ?? parent?.pool ?? i.charges,
    forge: extra.pool
      ? extra.config
      : { ...extra.config, onKill: !!(parent?.config ?? i.forge)?.onKill },
    spellDC: extra.dc,
    chargeCasting: extra.casting ?? { baseCost: 1, upcast: false },
    extraPowers: undefined,
  };
}
export function itemPowers(i: InventoryItem) {
  return [i, ...(i.extraPowers ?? []).map((p) => powerItem(i, p.key))];
}
export function itemPools(i: InventoryItem) {
  return [i, ...(i.extraPowers ?? []).filter((p) => p.pool).map((p) => powerItem(i, p.key))];
}
export function itemSpell(item: InventoryItem | undefined, key: string): Spell | undefined {
  const stored = storedItemSpell(item, key);
  if (stored) {
    const parsed = spellSchema.safeParse(stored.spell);
    return parsed.success ? parsed.data : undefined;
  }
  if (item) item = powerItem(item, key);
  const spell =
    item?.grantedSpell === key ? powerList.find((spell) => spell.id === key) : undefined;
  return spell && item?.forge
    ? {
        ...spell,
        ...(item.forge.rounds && spell.durationRounds
          ? { durationRounds: item.forge.rounds, duration: item.forge.rounds + ' rund' }
          : {}),
        cost: item.forge.action ?? spell.cost,
        targeting: {
          ...spell.targeting,
          ...(item.forge.target === 'self' ? { kind: 'self' as const } : {}),
          sizeFeet: item.forge.areaFeet ?? spell.targeting.sizeFeet,
          rangeFeet: item.forge.rangeFeet ?? spell.targeting.rangeFeet,
        },
        range: item.forge.rangeFeet ? item.forge.rangeFeet + ' stóp' : spell.range,
        castingAbility: item.forge.ability,
        castingClass: undefined,
      }
    : spell;
}
export function itemChargeCost(item: InventoryItem, spell: Spell, level: number) {
  if (level > (item.forge?.maxLevel ?? 9)) return Infinity;
  if (level < spell.level || (!spell.level && level > 0)) return Infinity;
  if (item.chargeCasting?.upcast === false)
    return level === (item.forge?.castLevel ?? spell.level)
      ? item.chargeCasting.baseCost
      : Infinity;
  return (item.chargeCasting?.baseCost ?? 1) + level - spell.level;
}
