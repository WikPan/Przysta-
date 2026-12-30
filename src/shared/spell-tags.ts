import { schoolKey, spellSchools } from './spell-schools.js';
import type { Spell } from './characters.js';
import { damageKey } from './progression-schema.js';
export const spellTagNames: Record<string, string> = {
  'mind-reading': 'Odczyt myśli',
  'lie-detection': 'Wykrywanie kłamstwa',
  'alignment-detection': 'Odczyt charakteru',
  'creature-type-detection': 'Odczyt typu istoty',
  telepathy: 'Telepatia',
  cantrip: 'Sztuczka',
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`level-${i + 1}`, `Krąg ${i + 1}`])),
  ...Object.fromEntries(spellSchools.map(([key, , pl]) => [`school-${key}`, pl])),
  fire: 'Ogień',
  cold: 'Zimno',
  lightning: 'Błyskawice',
  acid: 'Kwas',
  poison: 'Trucizna',
  necrotic: 'Nekrotyczne',
  radiant: 'Promieniste',
  force: 'Moc',
  psychic: 'Psychiczne',
  thunder: 'Grzmot',
  piercing: 'Kłute',
  slashing: 'Cięte',
  bludgeoning: 'Obuchowe',
  concentration: 'Koncentracja',
  summon: 'Przywołanie',
  ritual: 'Rytuał',
  area: 'Obszar',
  healing: 'Leczenie',
  save: 'Rzut obronny',
  attack: 'Atak',
  control: 'Kontrola',
  persistent: 'Długotrwałe',
};
const key = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ _]+/g, '-');
export function normalizeSpellTags(values: readonly string[]) {
  const aliases: Record<string, string> = {
    sztuczka: 'cantrip',
    koncentracja: 'concentration',
    rytual: 'ritual',
    obszar: 'area',
    przywolanie: 'summon',
    ogien: 'fire',
    zimno: 'cold',
    kwas: 'acid',
    trucizna: 'poison',
    nekrotyczne: 'necrotic',
    nekromantyczne: 'necrotic',
    promieniste: 'radiant',
    psychiczne: 'psychic',
  };
  const result: string[] = [];
  for (const value of values) {
    let tag = key(value);
    if (!tag) continue;
    tag = aliases[tag] ?? tag;
    const level = tag.match(/^(?:krag|poziom|level)-(\d)$/);
    if (level) tag = Number(level[1]) ? `level-${level[1]}` : 'cantrip';
    const school = spellSchools.find(([id, en, pl]) =>
      [id, key(en), key(pl), `school-${id}`].includes(tag),
    );
    if (school) tag = `school-${school[0]}`;
    if (!result.includes(tag)) result.push(tag);
  }
  return result;
}
export function spellTags(s: Spell) {
  const tags = [
    s.level ? `level-${s.level}` : 'cantrip',
    `school-${schoolKey(s.school)}`,
    ...normalizeSpellTags(s.tags ?? []).filter(
      (t) => t !== 'cantrip' && !t.startsWith('level-') && !t.startsWith('school-'),
    ),
  ];
  if (s.effectTags.some((t) => t === 'terrain-ice' || t === 'terrain-snow')) tags.push('cold');
  if (s.concentration) tags.push('concentration');
  if (s.ritual) tags.push('ritual');
  if (s.targeting.kind === 'area') tags.push('area');
  if (['healing', 'save', 'attack'].includes(s.kind)) tags.push(s.kind);
  if (s.condition || s.kind === 'pool') tags.push('control');
  if (s.targeting.persistent || s.durationRounds > 10) tags.push('persistent');
  if (/find-familiar|animate-dead|^(conjure|summon)-/.test(s.canonicalId ?? s.id))
    tags.push('summon');
  const damage = damageKey(s.dice.type);
  if (spellTagNames[damage]) tags.push(damage);
  if (s.automation === 'manual')
    for (const type of [
      'fire',
      'cold',
      'lightning',
      'acid',
      'poison',
      'necrotic',
      'radiant',
      'force',
      'psychic',
      'thunder',
      'piercing',
      'slashing',
      'bludgeoning',
    ])
      if (new RegExp(`\\b${type}\\s+damage\\b`, 'i').test(s.description)) tags.push(type);
  return normalizeSpellTags(tags);
}
