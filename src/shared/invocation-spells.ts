import type { Character } from './characters.js';
import { classLevel } from './rule-packs.js';
export const invocationSpells = [
  ['Armor of Shadows', 'mage-armor', 2, true],
  ['Beast Speech', 'speak-with-animals', 2, false],
  ['Eldritch Sight', 'detect-magic', 2, false],
  ['Fiendish Vigor', 'false-life', 2, true],
  ['Mask of Many Faces', 'disguise-self', 2, false],
  ['Misty Visions', 'silent-image', 2, false],
  ['Ascendant Step', 'levitate', 9, true],
  ['Otherworldly Leap', 'jump', 9, false],
  ['Whispers of the Grave', 'speak-with-dead', 9, false],
  ['Visions of Distant Realms', 'arcane-eye', 15, false],
  ['Master of Myriad Forms', 'alter-self', 15, false],
] as const;
export function invocationFor(c: Character, id: string) {
  return invocationSpells.find(
    ([name, spell, level]) =>
      spell === id &&
      classLevel(c, 'warlock') >= level &&
      c.progression?.choices.invocations?.includes(name),
  );
}
