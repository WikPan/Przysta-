import type { Character, Spell } from './characters.js';
import { targetCount } from './combat.js';
export function canTwin(c: Character, spell: Spell, slot: number) {
  return (
    twinFlag(spell) &&
    spell.targeting.kind === 'creatures' &&
    spell.targeting.rangeFeet > 0 &&
    targetCount(spell.targeting, spell.level, slot, c.level) === 1
  );
}
export const twinFlag = (spell: Spell) =>
  spell.twinnable ??
  // Table rule: allow Fire Bolt when aimed at two creatures.
  [
    'fire-bolt',
    'ray-of-frost',
    'hold-person',
    'charm-person',
    'invisibility',
    'cure-wounds',
  ].includes(spell.canonicalId ?? spell.id);
export const metamagicCost = (meta: string, slot: number) =>
  meta === 'twinned'
    ? Math.max(1, slot)
    : meta === 'quickened'
      ? 2
      : meta === 'heightened'
        ? 3
        : meta === 'none'
          ? 0
          : 1;
export const metamagicNames = {
  twinned: 'Twinned Spell',
  quickened: 'Quickened Spell',
  subtle: 'Subtle Spell',
  distant: 'Distant Spell',
  extended: 'Extended Spell',
  heightened: 'Heightened Spell',
  careful: 'Careful Spell',
  empowered: 'Empowered Spell',
} as const;
export type Metamagic = 'none' | keyof typeof metamagicNames;

/** Matches restrictions applied by the authoritative cast resolver. */
export function metamagicEligible(c: Character, spell: Spell, slot: number, meta: Metamagic) {
  switch (meta) {
    case 'twinned':
      return canTwin(c, spell, slot);
    case 'quickened':
      return spell.cost === 'action';
    case 'distant':
      return (
        /^touch|^dotyk/i.test(spell.range) ||
        (spell.targeting.rangeFeet >= 5 && spell.targeting.kind !== 'self')
      );
    case 'extended':
      return spell.durationRounds >= 10;
    case 'careful':
    case 'heightened':
      return spell.kind === 'save';
    default:
      return true;
  }
}
