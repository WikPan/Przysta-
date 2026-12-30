import type { InventoryItem } from './character-extras.js';
import type { Character } from './characters.js';
export const gallon = 8;
export function reservoir(i: InventoryItem) {
  if (i.reservoir) return i.reservoir;
  if (['waterskin', 'starter:waterskin'].includes(i.id) || i.name === 'Bukłak pełny')
    return { capacity: 4, full: true };
}
export function supply(i: InventoryItem) {
  const r = reservoir(i),
    capacity = (r?.capacity ?? 0) * i.quantity;
  const remaining = Math.min(capacity, i.waterPints ?? (r?.full ? capacity : 0));
  return { capacity, remaining };
}
export function waterStock(c: Character) {
  return c.inventory.reduce(
    (sum, i) => {
      const { capacity, remaining } = supply(i);
      return { capacity: sum.capacity + capacity, remaining: sum.remaining + remaining };
    },
    { capacity: 0, remaining: 0 },
  );
}
export function stackWeight(i: InventoryItem) {
  const { capacity, remaining } = supply(i);
  const dry = i.reservoir ? i.weight * i.quantity : Math.max(0, i.weight * i.quantity - capacity);
  return dry + remaining;
}
export function waterLabel(pints: number) {
  const gal = Math.floor(pints / gallon),
    rest = pints % gallon;
  return [gal ? gal + ' gal' : '', rest || !gal ? rest + ' pt' : ''].filter(Boolean).join(' + ');
}
export function takeWater(c: Character, pints: number) {
  if (!Number.isInteger(pints) || pints <= 0 || waterStock(c).remaining < pints) return false;
  for (const item of c.inventory) {
    const { remaining } = supply(item);
    if (!remaining) continue;
    const used = Math.min(remaining, pints);
    item.waterPints = remaining - used;
    pints -= used;
    if (!pints) break;
  }
  c.revision++;
  return true;
}
