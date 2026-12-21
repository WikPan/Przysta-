import { abilityScore } from './character-extras.js';
import { featRules } from './feat-rules.js';
import { ancestryTraits } from './ancestry.js';
import { classMilestones } from './class-milestones.js';
import { modifier, type Character } from './characters.js';
import { featureSchema, featureLibrary } from './character-extras.js';
import { feats, hasSubclass, classLevel } from './rule-packs.js';
export function generatedFeatures(c: Character) {
  const p = c.progression!,
    race = p.raceId;
  c.features = c.features.filter((f) => !f.id.startsWith('build-'));
  const add = (id: string, name: string, extras: object = {}) =>
    c.features.push(
      featureSchema.parse({
        name,
        source: 'ancestry',
        enabled: true,
        description: 'Cecha z wybranego pakietu zasad.',
        ...extras,
        id: `build-${id}`,
      }),
    );
  for (const cl of p.classes)
    for (let level = 1; level <= cl.level; level++) {
      const names = (classMilestones[cl.classId][level - 1] ?? '')
        .split(';')
        .map((v) => v.trim())
        .filter((v) => v && v !== '—');
      for (const [i, name] of names.entries())
        add(`class-${cl.classId}-${level}-${i}`, name, {
          source: 'class',
          description: `${cl.classId} · poziom ${level}. Szczegóły w kompendium klasy. Obsługiwane zasoby i statystyki korzystają z silnika; wybory i szczególne wyzwalacze potwierdza DM.`,
          tags: ['class-feature', `class:${cl.classId}`, `level:${level}`, 'rules-2014'],
        });
    }
  if (['elf', 'half-elf'].includes(race)) add('fey', 'Fey Ancestry', featureLibrary[0]);
  if (race === 'dwarf' || (race === 'halfling' && p.subraceId === 'stout'))
    add('poison-resistance', 'Dwarven / Stout Resilience', {
      damageResistances: ['poison'],
      saveAdvantageDamageTypes: ['poison'],
      advantageConditions: ['poisoned'],
    });
  if (race === 'tiefling') add('hellish', 'Hellish Resistance', { damageResistances: ['fire'] });
  if (race === 'dragonborn')
    add('draconic', 'Draconic Ancestry', {
      damageResistances: [p.choices.dragonDamage?.[0] ?? 'fire'],
    });
  if (race === 'gnome')
    add('gnome-cunning', 'Gnome Cunning', {
      description:
        'Automatyczne advantage na rzuty obronne INT, WIS i CHA przeciw zaklęciom i oznaczonym efektom magicznym. Nie dotyczy zwykłych testów ani koncentracji (CON).',
      magicSaveAbilities: ['int', 'wis', 'cha'],
      tags: ['ancestry', 'magic-save-advantage'],
    });
  for (const trait of ancestryTraits(p))
    add(`ancestry-${trait.id}`, trait.name, {
      description: trait.description,
      advantageConditions: trait.advantageConditions ?? [],
      tags: ['ancestry', p.raceId, p.subraceId].filter(Boolean),
    });
  for (const id of p.feats) {
    const f = feats.find((f) => f.id === id)!;
    add(`feat-${id}`, f.name, {
      source: 'custom',
      description:
        `${featRules[f.name]?.requires ?? ''} ${(featRules[f.name]?.effects ?? [f.summary]).join(' ')} Program: ${f.automationNote}`.slice(
          0,
          1000,
        ),
      tags: f.tags,
      ...(id === 'war-caster'
        ? { description: 'Advantage na test koncentracji. Pozostałe zastosowania rozstrzyga DM.' }
        : {}),
    });
  }
}
export function profileHP(c: Character) {
  const p = c.progression!,
    con = modifier(abilityScore(c, 'con'));
  return Math.max(
    1,
    p.hpHistory.reduce((sum, h) => sum + Math.max(1, h.value + con), 0) +
      (p.raceId === 'dwarf' && p.subraceId === 'hill' ? c.level : 0) +
      (p.feats.includes('tough') ? 2 * c.level : 0) +
      (hasSubclass(c, 'draconic-bloodline') ? classLevel(c, 'sorcerer') : 0),
  );
}
