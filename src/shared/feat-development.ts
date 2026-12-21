import { abilityScore, effectiveFeatures } from './character-extras.js';
import type { Character, Ability } from './characters.js';
import type { Progression } from './progression-schema.js';

export const featScoreOptions: Record<string, Ability[]> = {
  actor: ['cha'],
  athlete: ['str', 'dex'],
  durable: ['con'],
  'heavily-armored': ['str'],
  'heavy-armor-master': ['str'],
  'keen-mind': ['int'],
  'lightly-armored': ['str', 'dex'],
  linguist: ['int'],
  'moderately-armored': ['str', 'dex'],
  observant: ['int', 'wis'],
  resilient: ['str', 'dex', 'con', 'int', 'wis', 'cha'],
  'tavern-brawler': ['str', 'con'],
  'weapon-master': ['str', 'dex'],
  crusher: ['str', 'con'],
};
export const developedFeats = [...Object.keys(featScoreOptions), 'skilled'];
export const featAbilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export function featAbility(p: Progression, id: string): Ability | undefined {
  const options = featScoreOptions[id];
  if (!options) return;
  if (options.length === 1) return options[0];
  const value = p.choices[`feat:${id}`]?.[0] as Ability | undefined;
  return value && options.includes(value) ? value : undefined;
}
export function projectFeatScores(
  p: Progression,
  scores: Character['abilities'],
  old?: Progression | null,
) {
  const next = { ...scores };
  for (const id of developedFeats) {
    const ability = featAbility(p, id);
    if (
      p.feats.includes(id) &&
      ability &&
      !old?.feats.includes(id) &&
      !p.choices.appliedFeatStats?.includes(id)
    )
      next[ability] = next[ability] < 20 ? next[ability] + 1 : next[ability];
  }
  return next;
}
export function featSkills(p: Progression) {
  return p.feats.includes('skilled')
    ? (p.choices['feat:skilled'] ?? []).filter((v) => v.startsWith('skill:')).map((v) => v.slice(6))
    : [];
}
export function applyFeatDevelopment(c: Character, old?: Progression | null) {
  const p = c.progression!;
  if (
    p.feats.includes('skilled') &&
    !old?.feats.includes('skilled') &&
    !p.choices.appliedFeatStats?.includes('skilled')
  ) {
    for (const value of p.choices['feat:skilled'] ?? []) {
      if (value.startsWith('skill:') && (c.skillRanks[value.slice(6)] ?? 0) > 0)
        throw Error('Skilled: postać już zna wybraną umiejętność.');
      if (
        value.startsWith('tool:') &&
        c.proficiencies.tools.some(
          (known) =>
            known.trim().toLocaleLowerCase('pl') === value.slice(5).trim().toLocaleLowerCase('pl'),
        )
      )
        throw Error('Skilled: postać już zna wybrane narzędzia.');
    }
  }
  if (
    p.feats.includes('linguist') &&
    !old?.feats.includes('linguist') &&
    !p.choices.appliedFeatStats?.includes('linguist') &&
    (p.choices['feat:linguist'] ?? []).some((v) =>
      c.languages.some(
        (known) => known.trim().toLocaleLowerCase('pl') === v.trim().toLocaleLowerCase('pl'),
      ),
    )
  )
    throw Error('Linguist: wybierz języki, których postać jeszcze nie zna.');
  for (const id of developedFeats) {
    if (old?.feats.includes(id)) {
      if (!p.feats.includes(id))
        throw Error('Zapisany feat wymaga zachowania. Zmianę rozlicz z DM-em.');
      const key = `feat:${id}`;
      if (old.choices[key]?.length && old.choices[key].join() !== (p.choices[key] ?? []).join())
        throw Error('Wybory zapisanego featu są zablokowane. Zmianę rozlicz z DM-em.');
    }
  }
  c.abilities = projectFeatScores(p, c.abilities, old);
  p.choices.appliedFeatStats = [
    ...new Set([
      ...(p.choices.appliedFeatStats ?? []),
      ...p.feats.filter((id) => developedFeats.includes(id as never)),
    ]),
  ];
  const armor: Record<string, string[]> = {
    'lightly-armored': ['Lekki'],
    'moderately-armored': ['Średni', 'Tarcze'],
    'heavily-armored': ['Ciężki'],
  };
  for (const id of p.feats)
    for (const proficiency of armor[id] ?? [])
      c.proficiencies.armor = [...new Set([...c.proficiencies.armor, proficiency])];
  if (p.feats.includes('resilient')) {
    const ability = featAbility(p, 'resilient');
    if (ability) c.saveProficiencies = [...new Set([...c.saveProficiencies, ability])];
  }
  for (const skill of featSkills(p)) c.skillRanks[skill] = Math.max(1, c.skillRanks[skill] ?? 0);
  if (p.feats.includes('skilled'))
    c.proficiencies.tools = [
      ...new Set([
        ...c.proficiencies.tools,
        ...(p.choices['feat:skilled'] ?? [])
          .filter((v) => v.startsWith('tool:'))
          .map((v) => v.slice(5)),
      ]),
    ];
  if (p.feats.includes('linguist'))
    c.languages = [...new Set([...c.languages, ...(p.choices['feat:linguist'] ?? [])])];
}

export function hitDieHealing(c: Character, face: number) {
  const con = Math.floor((abilityScore(c, 'con') - 10) / 2),
    rolled = Math.max(0, face + con);
  const minimum = c.progression?.feats.includes('durable') ? Math.max(2, 2 * con) : 0;
  return {
    amount:
      Math.max(rolled, minimum) * (effectiveFeatures(c).some((f) => f.doubleHitDieHealing) ? 2 : 1),
    minimum,
    bonus: con,
  };
}
