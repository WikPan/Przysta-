import { domainPower, powers } from './domain-powers.js';
import { subclassFeatures } from './subclass-tracks.js';
import { blockSummary, designLevel, unlocked } from './designs.js';
import { abilityScore } from './character-extras.js';
import { featRules } from './feat-rules.js';
import { ancestryTraits } from './ancestry.js';
import { classMilestones } from './class-milestones.js';
import { modifier, type Character } from './characters.js';
import { featureSchema, featureLibrary } from './character-extras.js';
import { feats } from './rule-packs.js';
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
  for (const cl of p.classes) {
    for (const [i, t] of subclassFeatures(cl.subclassId).entries()) {
      if (t.level > cl.level) continue;
      const props: Record<string, object> = {
        'Inured to Undeath': { damageResistances: ['necrotic'] },
        'Thought Shield': { damageResistances: ['psychic'] },
        'Beguiling Defenses': { immuneConditions: ['charmed'] },
        'Avatar of Battle': { nonmagicalResistances: ['bludgeoning', 'piercing', 'slashing'] },
        'Nature’s Ward': {
          immuneTags: ['disease'],
          immuneConditions: ['poisoned'],
          damageImmunities: ['poison'],
        },
      };
      add('sub-' + cl.classId + '-' + i, t.name, {
        source: 'class',
        description:
          cl.subclassId +
          ' · poziom ' +
          t.level +
          '. ' +
          (powers.find((x) => x.branch === cl.subclassId && x.name === t.name)?.hint ??
            (props[t.name] ? 'Ochrona działa automatycznie.' : 'Efekty sytuacyjne potwierdza MG.')),
        tags: ['subclass', 'subclass-' + cl.subclassId, 'class-level-' + t.level],
        ...props[t.name],
      });
    }
  }
  for (const d of p.designs ?? [])
    if (designLevel(p, d))
      add('profile-' + d.type + '-' + d.base, d.name, {
        source: d.type === 'race' ? 'ancestry' : 'class',
        description: d.description || 'Własna definicja',
        tags: ['forge', d.type, ...d.tags],
      });
  for (const { b, id, d } of unlocked(p))
    add(id, b.name, {
      source: d.type === 'race' ? 'ancestry' : 'class',
      tags: ['forge', 'class-level-' + b.level, ...(b.effect === 'tag' ? [b.key] : [])],
      description: blockSummary(b) + ' · ' + b.note,
      ...(b.effect === 'domainPower' && b.key === 'natureWard'
        ? { damageImmunities: ['poison'], immuneConditions: ['poisoned'], immuneTags: ['disease'] }
        : {}),
      ...(b.effect === 'domainPower' && b.key === 'inured'
        ? { damageResistances: ['necrotic'] }
        : {}),
      ...(b.effect === 'domainPower' && b.key === 'thoughtShield'
        ? { damageResistances: ['psychic'] }
        : {}),
      ...(b.effect === 'domainPower' && b.key === 'beguiling'
        ? { immuneConditions: ['charmed'] }
        : {}),
      ...(b.effect === 'resist'
        ? { damageResistances: [b.key] }
        : b.effect === 'immune'
          ? { damageImmunities: [b.key] }
          : b.effect === 'vision'
            ? { darkvision: { feet: b.value, mode: 'minimum' } }
            : b.effect === 'language'
              ? { language: b.key }
              : b.effect === 'magicSave'
                ? { magicResistance: true }
                : {}),
    });
  if (['elf', 'half-elf'].includes(race)) add('fey', 'Fey Ancestry', featureLibrary[0]);
  if (race === 'dwarf' || (race === 'halfling' && p.subraceId === 'stout'))
    add('poison-resistance', 'Dwarven / Stout Resilience', {
      damageResistances: ['poison'],
      saveAdvantageDamageTypes: ['poison'],
      advantageConditions: ['poisoned'],
    });
  if (domainPower(c, 'dragonAncestor'))
    add('dragon-language', 'Dragon Ancestor · język', { language: 'Draconic' });
  if (domainPower(c, 'gift'))
    add('gift-resist', 'Elemental Gift · odporność', {
      damageResistances: [
        (
          { dao: 'bludgeoning', djinni: 'thunder', marid: 'cold', efreeti: 'fire' } as Record<
            string,
            string
          >
        )[p.choices.genieKind?.[0]] ?? 'bludgeoning',
      ],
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
    unlocked(p).reduce((sum, { b, level }) => sum + (b.effect === 'hp' ? b.value * level : 0), 0) +
      p.hpHistory.reduce((sum, h) => sum + Math.max(1, h.value + con), 0) +
      (p.raceId === 'dwarf' && p.subraceId === 'hill' ? c.level : 0) +
      (p.feats.includes('tough') ? 2 * c.level : 0) +
      (domainPower(c, 'scales')?.rank ?? 0),
  );
}
