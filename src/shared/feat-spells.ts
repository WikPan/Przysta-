import { spellLists } from './spell-lists.js';
import type { Character, Spell } from './characters.js';
export const attackCantripIds = [
  'chill-touch',
  'eldritch-blast',
  'fire-bolt',
  'ray-of-frost',
  'shocking-grasp',
  'thorn-whip',
  'produce-flame',
];
export const sniperSpellChoices = (classId: string) =>
  spellLists.filter(
    (s) => s.level === 0 && attackCantripIds.includes(s.id) && s.classes.includes(classId as never),
  );
export function applySpellSniper(c: Character, spell: Spell) {
  if (
    c.progression?.feats.includes('spell-sniper') &&
    spell.kind === 'attack' &&
    spell.targeting.rangeFeet > 0 &&
    !/^(touch|dotyk|self|na siebie)/i.test(spell.range)
  )
    spell.targeting.rangeFeet *= 2;
  return spell;
}
