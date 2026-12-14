import type { Progression } from './progression-schema.js';
import { spellLists } from './spell-lists.js';
type ClassLevel = Progression['classes'][number];
const bonusPrepared: Record<string, [number, string[]][]> = {
  life: [
    [1, ['bless', 'cure-wounds']],
    [3, ['lesser-restoration', 'spiritual-weapon']],
    [5, ['beacon-of-hope', 'revivify']],
    [7, ['death-ward', 'guardian-of-faith']],
    [9, ['mass-cure-wounds', 'raise-dead']],
  ],
  devotion: [
    [3, ['protection-from-evil-and-good', 'sanctuary']],
    [5, ['lesser-restoration', 'zone-of-truth']],
    [9, ['beacon-of-hope', 'dispel-magic']],
    [13, ['freedom-of-movement', 'guardian-of-faith']],
    [17, ['commune', 'flame-strike']],
  ],
};
const fiend: [number, string[]][] = [
  [1, ['burning-hands', 'command']],
  [3, ['blindness-deafness', 'scorching-ray']],
  [5, ['fireball', 'stinking-cloud']],
  [7, ['fire-shield', 'wall-of-fire']],
  [9, ['flame-strike', 'hallow']],
];
export function alwaysPrepared(cl: ClassLevel) {
  return (bonusPrepared[cl.subclassId] ?? [])
    .filter(([level]) => cl.level >= level)
    .flatMap(([, ids]) => ids);
}
export function availableClassSpell(cl: ClassLevel, s: (typeof spellLists)[number]) {
  const list = ['eldritch-knight', 'arcane-trickster'].includes(cl.subclassId)
    ? 'wizard'
    : cl.classId;
  return (
    s.classes.includes(list) ||
    (cl.classId === 'warlock' &&
      cl.subclassId === 'fiend' &&
      fiend.filter(([level]) => cl.level >= level).some(([, ids]) => ids.includes(s.id)))
  );
}
export function magicalSecrets(p: Progression) {
  const cl = p.classes.find((c) => c.classId === 'bard');
  return cl
    ? (cl.level >= 10 ? 2 : 0) +
        (cl.level >= 14 ? 2 : 0) +
        (cl.level >= 18 ? 2 : 0) +
        (cl.subclassId === 'lore' && cl.level >= 6 ? 2 : 0)
    : 0;
}
