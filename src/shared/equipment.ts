import { itemActive, abilityScore, equipmentHP } from './character-extras.js';
import type { Character } from './characters.js';
export function equipmentErrors(c: Character) {
  const errors: string[] = [];
  if (c.inventory.filter((i) => i.attuned && i.requiresAttunement && i.quantity > 0).length > 3)
    errors.push('Możesz dostroić najwyżej 3 przedmioty.');
  const attunedKinds = new Set<string>();
  for (const item of c.inventory.filter(
    (i) => i.attuned && i.requiresAttunement && i.quantity > 0,
  )) {
    if (item.magicItemId) {
      if (attunedKinds.has(item.magicItemId))
        errors.push('Nie można dostroić dwóch kopii tego samego magicznego przedmiotu.');
      attunedKinds.add(item.magicItemId);
    }
    if (
      item.tags?.includes('spellcaster-attunement') &&
      !c.spells.length &&
      !c.slots.some((slot) => slot.max > 0) &&
      !c.pactSlots.max
    )
      errors.push(`${item.name}: dostrojenie wymaga postaci czarującej.`);
  }
  const slots = new Set<string>();
  for (const i of c.inventory.filter(
    (i) => i.equipped && !i.stowedAt && i.quantity > 0 && i.location === 'equipment',
  )) {
    if (i.slot && !['other', 'ring-left', 'ring-right'].includes(i.slot)) {
      if (slots.has(i.slot)) errors.push(`Miejsce wyposażenia jest już zajęte: ${i.slot}.`);
      slots.add(i.slot);
    }
  }
  return errors;
}
export function syncEquipment(c: Character, previous?: Character) {
  if (c.wildShape) return;
  for (const w of c.weapons) {
    const i = c.inventory.find((i) => i.id === w.id);
    if (i) w.equipped = i.equipped && !i.stowedAt && i.location === 'equipment' && i.quantity > 0;
  }
  const armor = c.inventory.find((i) => itemActive(i) && i.armorProfile);
  if (armor?.armorProfile) Object.assign(c.armor, armor.armorProfile, { label: armor.name });
  else if (previous?.inventory.some((i) => i.equipped && i.armorProfile))
    Object.assign(c.armor, {
      base: 10,
      addDex: true,
      dexCap: null,
      category: 'none',
      label: 'Bez pancerza',
    });
  if (previous && !previous.wildShape) syncScoreChanges(c, previous);
}
function syncScoreChanges(c: Character, previous: Character) {
  if (c.progression) {
    for (const [id, key] of [
      ['bardic-inspiration', 'cha'],
      ['unleash-incarnation', 'con'],
    ] as const) {
      const pool = c.resources.find((r) => r.id === id);
      if (!pool || abilityScore(c, key) === abilityScore(previous, key)) continue;
      pool.max = Math.max(1, Math.floor((abilityScore(c, key) - 10) / 2));
      // Swapping gear must never restore spent uses.
      pool.remaining = Math.min(pool.remaining, pool.max);
    }
  }
  {
    const delta = equipmentHP(c) - equipmentHP(previous);
    if (delta) {
      const max = Math.min(9999, Math.max(1, c.hp.max + delta));
      if (c.hp.current > 0)
        c.hp.current = Math.min(max, Math.max(0, c.hp.current + max - c.hp.max));
      c.hp.max = max;
      if (c.hp.current === 0 && c.lifeState !== 'dead') c.lifeState = 'unconscious';
    }
  }
}

export function spendGear(c: Character, item: Character['inventory'][number], destroy = false) {
  const active = itemActive(item) && !c.wildShape && (destroy || item.quantity === 1);
  const before = active
    ? { ...c, inventory: c.inventory.map((i) => (i === item ? { ...i } : i)) }
    : null;
  item.quantity = destroy ? 0 : item.quantity - 1;
  if (before) syncScoreChanges(c, before);
}
/** Basic 2014 carrying capacity. Variant encumbrance is a separate campaign rule. */
export function carryingLoad(c: Character) {
  const multiplier = { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 4, gargantuan: 8 }[c.size];
  const weight = c.inventory.reduce((sum, item) => sum + item.weight * item.quantity, 0);
  const capacity = abilityScore(c, 'str') * 15 * multiplier;
  return { weight, capacity, pushDragLift: capacity * 2, overloaded: weight > capacity };
}
