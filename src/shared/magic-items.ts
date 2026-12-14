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
export function itemSpell(item: InventoryItem | undefined, key: string): Spell | undefined {
  const stored = storedItemSpell(item, key);
  if (stored) {
    const parsed = spellSchema.safeParse(stored.spell);
    return parsed.success ? parsed.data : undefined;
  }
  return item?.grantedSpell === key ? spellLibrary.find((spell) => spell.id === key) : undefined;
}
export function itemChargeCost(item: InventoryItem, spell: Spell, level: number) {
  if (item.chargeCasting?.upcast === false && level !== spell.level) return Infinity;
  return (item.chargeCasting?.baseCost ?? 1) + level - spell.level;
}
