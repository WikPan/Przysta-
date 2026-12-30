import {
  activeBenefitItems,
  ancestryKey,
  itemActive,
  type InventoryItem,
  type Feature,
} from './character-extras.js';
import type { Character } from './characters.js';

export const lightCosts = {
  free: 'Komenda',
  action: 'Akcja',
  bonus: 'Akcja dodatkowa',
  always: 'Stałe',
};
export function lightText(light: NonNullable<Feature['light']>) {
  return light.bright + ' stóp jasno + ' + light.dim + ' stóp półmroku · ' + lightCosts[light.cost];
}
function traits(c: Character, item: InventoryItem) {
  if (c.wildShape || !itemActive(item)) return [];
  return item.features.filter((f) => f.enabled && f.exceptRace !== ancestryKey(c));
}
export function maximizesObjects(c: Character, id: string) {
  const item = c.inventory.find((i) => i.id === id);
  return item && traits(c, item).some((f) => f.maximizeObjects);
}
export function lightRule(c: Character, item: InventoryItem) {
  return traits(c, item).find((f) => f.light)?.light;
}
export function itemLit(c: Character, item: InventoryItem) {
  const rule = lightRule(c, item);
  return !!rule && (rule.cost === 'always' || !!item.lit);
}
export function lightRadii(c: Character) {
  let bright = 0,
    outer = c.modifiers.some((m) => m.id === 'effect:branded') ? 5 : 0;
  if (c.modifiers.some((m) => m.id === 'effect:light-spell')) {
    bright = 20;
    outer = 40;
  }
  if (c.modifiers.some((m) => m.id === 'effect:nimbus')) {
    bright = 30;
    outer = 60;
  }
  for (const item of activeBenefitItems(c)) {
    const light = lightRule(c, item);
    if (!light || !itemLit(c, item)) continue;
    bright = Math.max(bright, light.bright);
    outer = Math.max(outer, light.bright + light.dim);
  }
  for (const m of c.modifiers)
    if (m.enabled && m.id.startsWith('effect:lamp-')) {
      const [, b, d] = m.id.split('-');
      bright = Math.max(bright, Number(b));
      outer = Math.max(outer, Number(b) + Number(d));
    }
  return outer ? { bright, outer } : undefined;
}
