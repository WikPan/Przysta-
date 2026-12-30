import { powerList } from './domain-powers.js';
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
function levels(s: string, thresholds = [1, 3, 5, 7, 9]): [number, string[]][] {
  return s.split('|').map((row, i) => [thresholds[i], row.split(' ')]);
}
const oaths = [3, 5, 9, 13, 17];
Object.assign(bonusPrepared, {
  knowledge: levels(
    'command identify|augury suggestion|nondetection speak-with-dead|arcane-eye confusion|legend-lore scrying',
  ),
  light: levels(
    'burning-hands faerie-fire|flaming-sphere scorching-ray|daylight fireball|guardian-of-faith wall-of-fire|flame-strike scrying',
  ),
  nature: levels(
    'animal-friendship speak-with-animals|barkskin spike-growth|plant-growth wind-wall|dominate-beast grasping-vine|insect-plague tree-stride',
  ),
  tempest: levels(
    'fog-cloud thunderwave|gust-of-wind shatter|call-lightning sleet-storm|control-water ice-storm|destructive-wave insect-plague',
  ),
  trickery: levels(
    'charm-person disguise-self|mirror-image pass-without-trace|blink dispel-magic|dimension-door polymorph|dominate-person modify-memory',
  ),
  war: levels(
    'divine-favor shield-of-faith|magic-weapon spiritual-weapon|crusaders-mantle spirit-guardians|freedom-of-movement stoneskin|flame-strike hold-monster',
  ),
  ancients: levels(
    'ensnaring-strike speak-with-animals|moonbeam misty-step|plant-growth protection-from-energy|ice-storm stoneskin|commune-with-nature tree-stride',
    oaths,
  ),
  vengeance: levels(
    'bane hunter-s-mark|hold-person misty-step|haste protection-from-energy|banishment dimension-door|hold-monster scrying',
    oaths,
  ),
});
const patrons: Record<string, [number, string[]][]> = {
  archfey: levels(
    'faerie-fire sleep|calm-emotions phantasmal-force|blink plant-growth|dominate-beast greater-invisibility|dominate-person seeming',
  ),
  'great-old-one': levels(
    'dissonant-whispers hideous-laughter|detect-thoughts phantasmal-force|clairvoyance sending|dominate-beast black-tentacles|dominate-person telekinesis',
  ),
};
const fiend: [number, string[]][] = [
  [1, ['burning-hands', 'command']],
  [3, ['blindness-deafness', 'scorching-ray']],
  [5, ['fireball', 'stinking-cloud']],
  [7, ['fire-shield', 'wall-of-fire']],
  [9, ['flame-strike', 'hallow']],
];
export function alwaysPrepared(cl: ClassLevel) {
  return (Object.hasOwn(bonusPrepared, cl.subclassId) ? bonusPrepared[cl.subclassId] : [])
    .filter(([level]) => cl.level >= level)
    .flatMap(([, ids]) => ids);
}
const genie: Record<string, string[]> = {
  common: [
    'detect-evil-and-good',
    'phantasmal-force',
    'create-food-and-water',
    'phantasmal-killer',
    'creation',
  ],
  dao: ['sanctuary', 'spike-growth', 'meld-into-stone', 'stone-shape', 'wall-of-stone'],
  djinni: ['thunderwave', 'gust-of-wind', 'wind-wall', 'greater-invisibility', 'seeming'],
  efreeti: ['burning-hands', 'scorching-ray', 'fireball', 'fire-shield', 'flame-strike'],
  marid: ['fog-cloud', 'blur', 'sleet-storm', 'control-water', 'cone-of-cold'],
};
export function availableClassSpell(cl: ClassLevel, s: (typeof spellLists)[number], patron = '') {
  if (
    cl.classId === 'warlock' &&
    cl.subclassId === 'genie' &&
    s.level <= 5 &&
    cl.level >= 2 * s.level - 1 &&
    (genie.common[s.level - 1] === s.id || genie[patron]?.[s.level - 1] === s.id)
  )
    return true;
  const list = ['eldritch-knight', 'arcane-trickster'].includes(cl.subclassId)
    ? 'wizard'
    : cl.classId;
  return (
    s.classes.includes(list) ||
    (cl.classId === 'warlock' &&
      (cl.subclassId === 'fiend'
        ? fiend
        : Object.hasOwn(patrons, cl.subclassId)
          ? patrons[cl.subclassId]
          : []
      )
        .filter(([level]) => cl.level >= level)
        .some(([, ids]) => ids.includes(s.id)))
  );
}
export function magicalSecrets(p: Progression) {
  const cl = p.classes.find((c) => c.classId === 'bard');
  return cl
    ? (cl.level >= 10 ? 2 : 0) +
        (cl.level >= 14 ? 2 : 0) +
        (cl.level >= 18 ? 2 : 0) +
        (powerList(p).some((x) => x.id === 'moreSecrets') ? 2 : 0)
    : 0;
}
