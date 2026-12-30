import { hunterChoices } from './oaths.js';
import { powerList } from './domain-powers.js';
import { ancestors } from './origins.js';
import { sniperSpellChoices } from './feat-spells.js';
import { priorGrowth } from './growth.js';
import { genieKinds } from './attack-riders.js';
import {
  applyFeatDevelopment,
  projectFeatScores,
  featSkills,
  featAbilities,
  featScoreOptions,
} from './feat-development.js';
import { applyAncestry, ancestrySkills } from './ancestry.js';
import { availableClassSpell, magicalSecrets, alwaysPrepared } from './class-spells.js';
import { classes, feats, races, maneuvers, metamagics, invocations } from './rule-packs.js';
import type { Character } from './characters.js';
import { modifier, skills } from './characters.js';
import type { Progression } from './progression-schema.js';
import { schoolKey } from './spell-schools.js';
import { spellLists } from './spell-lists.js';
import { backgroundBenefits } from './background-equipment.js';

export const languageChoices = [
  'Abyssal',
  'Celestial',
  'Deep Speech',
  'Draconic',
  'Dwarvish',
  'Elvish',
  'Giant',
  'Gnomish',
  'Goblin',
  'Halfling',
  'Infernal',
  'Orc',
  'Primordial',
  'Sylvan',
  'Undercommon',
];

export const instrumentChoices = [
  'Lutnia',
  'Flet',
  'Bęben',
  'Lira',
  'Róg',
  'Piszczałki',
  'Szałamaja',
  'Altówka',
  'Dudy',
  'Cymbały',
];

export const artisanChoices = [
  'Przybory alchemika',
  'Narzędzia kowalskie',
  'Narzędzia stolarskie',
  'Narzędzia kartografa',
  'Narzędzia kaletnika',
  'Narzędzia jubilerskie',
  'Przybory malarskie',
  'Narzędzia garncarskie',
  'Narzędzia tkackie',
  'Przybory kucharskie',
  'Narzędzia piwowara',
  'Narzędzia kamieniarskie',
  'Przybory kaligrafa',
  'Narzędzia szewskie',
  'Narzędzia szklarskie',
  'Narzędzia majsterkowicza',
  'Narzędzia rzeźbiarza w drewnie',
];

export const gamingChoices = ['Kości do gry', 'Karty do gry', 'Dragonchess', 'Three-Dragon Ante'];

export function extraLanguageCount(p: Progression) {
  return (
    (backgroundBenefits[p.choices.background?.[0]]?.languages ?? 0) +
    (['human', 'half-elf'].includes(p.raceId)
      ? 1
      : p.raceId === 'elf' && p.subraceId === 'high'
        ? 1
        : 0)
  );
}

export function multiclassSkills(p: Progression) {
  return p.classes
    .slice(1)
    .filter((x) => ['rogue', 'bard', 'ranger'].includes(x.classId))
    .map(({ classId }) => {
      const cl = classes.find((x) => x.id === classId)!;
      return {
        key: 'multiskill:' + classId,
        label: cl.name,
        options: cl.skills.length ? cl.skills : Object.keys(skills),
      };
    });
}
function addSecondaryTraining(c: Character, p: Progression) {
  const { armor, weapons, tools } = c.proficiencies;
  const a = new Set(armor),
    w = new Set(weapons),
    t = new Set(tools);
  for (const { classId: id } of p.classes.slice(1)) {
    const cl = classes.find((x) => x.id === id)!;
    for (const tag of cl.armor)
      if (tag !== 'Ciężki' && (id !== 'barbarian' || tag === 'Tarcze')) a.add(tag);
    if (['barbarian', 'fighter', 'paladin', 'ranger', 'monk', 'warlock'].includes(id))
      for (const tag of cl.weapons) w.add(tag);
    if (id === 'rogue') t.add('Narzędzia złodziejskie');
    if (id === 'bard' && instrumentChoices.includes(p.choices.multiInstrument?.[0]))
      t.add(p.choices.multiInstrument[0]);
  }
  c.proficiencies.armor = [...a];
  c.proficiencies.weapons = [...w];
  c.proficiencies.tools = [...t];
  for (const { key, options } of multiclassSkills(p)) {
    const skill = p.choices[key]?.[0];
    if (options.includes(skill)) c.skillRanks[skill] = Math.max(1, c.skillRanks[skill] ?? 0);
  }
}
export function toolRequirements(p: Progression) {
  const first = p.classes[0].classId,
    bg = backgroundBenefits[p.choices.background?.[0]];
  const requests: { key: string; label: string; options: string[]; count: number }[] = [];
  if (p.raceId === 'dwarf')
    requests.push({
      key: 'dwarfTools',
      label: 'Tool Proficiency krasnoluda',
      options: ['Narzędzia kowalskie', 'Narzędzia piwowara', 'Narzędzia kamieniarskie'],
      count: 1,
    });
  if (first !== 'bard' && p.classes.some((x) => x.classId === 'bard'))
    requests.push({
      key: 'multiInstrument',
      label: 'Instrument barda · multiklasa',
      options: instrumentChoices,
      count: 1,
    });
  if (first === 'bard')
    requests.push({
      key: 'classInstruments',
      label: 'Instrumenty barda',
      options: instrumentChoices,
      count: 3,
    });
  if (first === 'monk')
    requests.push({
      key: 'classTools',
      label: 'Instrument albo narzędzia mnicha',
      options: [...instrumentChoices, ...artisanChoices],
      count: 1,
    });
  for (const name of bg?.tools.filter((t) => t.includes('(wybierz)')) ?? [])
    requests.push({
      key: `bgTool:${name.split(' ')[0]}`,
      label: name.replace(' (wybierz)', ''),
      options: name.startsWith('Instrument')
        ? instrumentChoices
        : name.startsWith('Zestaw')
          ? gamingChoices
          : artisanChoices,
      count: 1,
    });
  return requests;
}

export const skilledToolChoices = [
  ...new Set([
    ...artisanChoices,
    ...instrumentChoices,
    ...gamingChoices,
    'Narzędzia złodziejskie',
    'Zestaw do charakteryzacji',
    'Zestaw fałszerza',
    'Zestaw zielarski',
    'Zestaw truciciela',
    'Narzędzia nawigacyjne',
    'Pojazdy lądowe',
    'Pojazdy wodne',
    ...Object.values(backgroundBenefits)
      .flatMap((b) => b.tools)
      .filter((t) => !t.includes('(wybierz)')),
  ]),
];
export function featChoiceErrors(p: Progression) {
  const errors: string[] = [];
  if (p.feats.includes('spell-sniper')) {
    const [classId, id] = p.choices['feat:spell-sniper'] ?? [];
    if (!classId || !sniperSpellChoices(classId).some((s) => s.id === id))
      errors.push('Spell Sniper: wybierz klasę i sztuczkę wymagającą ataku.');
  }
  for (const id of p.feats) {
    const options = featScoreOptions[id];
    if (
      options?.length > 1 &&
      !['crusher', 'resilient'].includes(id) &&
      ((p.choices[`feat:${id}`]?.length ?? 0) !== 1 ||
        !options.includes(p.choices[`feat:${id}`]?.[0] as never))
    )
      errors.push(`${id}: wybierz cechę dla premii +1.`);
  }

  if (
    p.feats.includes('crusher') &&
    ((p.choices['feat:crusher']?.length ?? 0) !== 1 ||
      !['str', 'con'].includes(p.choices['feat:crusher']?.[0]))
  )
    errors.push('Crusher: wybierz STR albo CON +1.');
  if (
    p.feats.includes('resilient') &&
    ((p.choices['feat:resilient']?.length ?? 0) !== 1 ||
      !featAbilities.includes(p.choices['feat:resilient']?.[0] as never))
  )
    errors.push('Resilient: wybierz jeden atrybut i odpowiadający mu rzut obronny.');
  if (p.feats.includes('skilled')) {
    const values = p.choices['feat:skilled'] ?? [],
      knownSkills = [
        ...(p.choices.skills ?? []),
        ...(p.choices.backgroundSkills ?? []),
        ...ancestrySkills(p),
      ];
    const knownTools = [
      ...(p.choices.tools ?? []),
      ...toolRequirements(p).flatMap((r) => p.choices[r.key] ?? []),
      ...(backgroundBenefits[p.choices.background?.[0]]?.tools ?? []),
      ...(p.classes[0].classId === 'rogue' ? ['Narzędzia złodziejskie'] : []),
    ];
    if (
      values.length !== 3 ||
      new Set(values).size !== 3 ||
      values.some((v) =>
        v.startsWith('skill:')
          ? !Object.hasOwn(skills, v.slice(6)) || knownSkills.includes(v.slice(6))
          : !v.startsWith('tool:') ||
            !skilledToolChoices.includes(v.slice(5)) ||
            knownTools.includes(v.slice(5)),
      )
    )
      errors.push('Skilled: wybierz trzy różne nowe biegłości umiejętności lub narzędzi.');
  }
  if (p.feats.includes('linguist')) {
    const values = p.choices['feat:linguist'] ?? [],
      known = [
        ...(races.find((r) => r.id === p.raceId)?.languages ?? []),
        ...(p.choices.languages ?? []),
      ];
    if (
      values.length !== 3 ||
      new Set(values).size !== 3 ||
      values.some((v) => !languageChoices.includes(v) || known.includes(v))
    )
      errors.push('Linguist: wybierz trzy różne dodatkowe języki.');
  }
  return errors;
}

export function expertiseCount(p: Progression) {
  const rogue = p.classes.find((c) => c.classId === 'rogue')?.level ?? 0,
    bard = p.classes.find((c) => c.classId === 'bard')?.level ?? 0;
  return (rogue >= 1 ? 2 : 0) + (rogue >= 6 ? 2 : 0) + (bard >= 3 ? 2 : 0) + (bard >= 10 ? 2 : 0);
}

export const asiLevels = (id: string) =>
  id === 'fighter'
    ? [4, 6, 8, 12, 14, 16, 19]
    : id === 'rogue'
      ? [4, 8, 10, 12, 16, 19]
      : [4, 8, 12, 16, 19];

export function spellClassId(id: string, subclass = '') {
  return ['eldritch-knight', 'arcane-trickster'].includes(subclass) ? 'wizard' : id;
}

export function spellLimits(
  id: string,
  level: number,
  scores: Character['abilities'],
  subclass = '',
  progression?: Progression,
) {
  const ability =
    (
      {
        wizard: 'int',
        cleric: 'wis',
        druid: 'wis',
        paladin: 'cha',
        ranger: 'wis',
        bard: 'cha',
        sorcerer: 'cha',
        warlock: 'cha',
      } as const
    )[id as 'wizard'] ?? 'int';
  const third = ['eldritch-knight', 'arcane-trickster'].includes(subclass) && level >= 3;
  const full = ['wizard', 'cleric', 'druid', 'bard', 'sorcerer'].includes(id),
    half = ['paladin', 'ranger'].includes(id);
  const maxLevel = third
    ? Math.floor((level - 1) / 6) + 1
    : id === 'warlock'
      ? Math.min(5, Math.ceil(level / 2))
      : full
        ? Math.min(9, Math.ceil(level / 2))
        : half && level >= 2
          ? Math.min(5, Math.ceil(level / 4))
          : 0;
  const table: Record<string, number[]> = {
    bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
    sorcerer: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
    warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
    ranger: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
  };
  const cantrips = third
    ? (id === 'rogue' ? 3 : 2) + (level >= 10 ? 1 : 0)
    : id === 'wizard'
      ? level >= 10
        ? 5
        : level >= 4
          ? 4
          : 3
      : id === 'sorcerer'
        ? level >= 10
          ? 6
          : level >= 4
            ? 5
            : 4
        : ['cleric', 'druid', 'bard', 'warlock'].includes(id)
          ? (id === 'cleric' ? 3 : 2) + (level >= 4 ? 1 : 0) + (level >= 10 ? 1 : 0)
          : 0;
  const prepared = ['wizard', 'cleric', 'druid', 'paladin'].includes(id)
    ? Math.max(1, modifier(scores[ability]) + (id === 'paladin' ? Math.floor(level / 2) : level))
    : 0;
  return {
    maxLevel,
    cantrips:
      cantrips +
      ((
        progression
          ? id === 'druid' && powerList(progression).some((x) => x.id === 'landTrick')
          : subclass === 'land' && level >= 2
      )
        ? 1
        : 0),
    known: third
      ? [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13][level - 1]
      : id === 'wizard'
        ? 6 + 2 * (level - 1)
        : (table[id]?.[level - 1] ?? 0),
    prepared: maxLevel ? prepared : 0,
    book: id === 'wizard',
  };
}

export function developmentErrors(p: Progression, scores: Character['abilities']) {
  for (const g of hunterChoices) {
    const values = p.choices['hunt' + g.level];
    if (values && (values.length !== 1 || !g.keys.includes(values[0])))
      return ['Nieprawidłowy wybór ' + g.title];
  }
  const errors: string[] = [...featChoiceErrors(p)];
  const secondarySkills = multiclassSkills(p);
  const taken = new Set([
    ...(p.choices.skills ?? []),
    ...(p.choices.backgroundSkills ?? []),
    ...ancestrySkills(p),
    ...featSkills(p),
  ]);
  for (const { key, label, options } of secondarySkills) {
    const chosen = p.choices[key] ?? [];
    if (!chosen.length && !p.choices.guided?.length) continue;
    if (chosen.length !== 1 || !options.includes(chosen[0]) || taken.has(chosen[0]))
      errors.push(label + ' · wybierz jedną nową biegłość multiklasy.');
    taken.add(chosen[0]);
  }
  if (!p.choices.guided?.length) return errors;

  if (
    p.classes.some((cl) => cl.classId === 'warlock' && cl.subclassId === 'genie') &&
    ((p.choices.genieKind?.length ?? 0) !== 1 ||
      !genieKinds.includes(p.choices.genieKind?.[0] as never))
  )
    errors.push('Genie: wybierz Dao, Djinni, Efreeti albo Marid.');
  if (
    p.raceId === 'elf' &&
    p.subraceId === 'high' &&
    ((p.choices.ancestryCantrip?.length ?? 0) !== 1 ||
      !spellLists.some(
        (s) =>
          s.id === p.choices.ancestryCantrip?.[0] && s.level === 0 && s.classes.includes('wizard'),
      ))
  )
    errors.push('High Elf: wybierz jeden cantrip czarodzieja (INT).');
  if (Object.values(scores).some((v) => v > 20))
    errors.push('ASI nie może podnieść atrybutu powyżej 20.');
  for (const [key, values] of Object.entries(p.choices))
    if (!key.startsWith('asi:') && new Set(values).size !== values.length)
      errors.push(`Powtórzony wybór: ${key}.`);
  for (const cl of p.classes) {
    const cap = spellLimits(cl.classId, cl.level, scores, cl.subclassId, p),
      known = p.choices[`spells:${cl.classId}`] ?? [],
      prepared = p.choices[`prepared:${cl.classId}`] ?? [];
    const listClass = spellClassId(cl.classId, cl.subclassId);
    if (listClass !== cl.classId) {
      const permitted =
          cl.classId === 'fighter' ? ['abjuration', 'evocation'] : ['enchantment', 'illusion'],
        exceptions =
          1 + (cl.level >= 8 ? 1 : 0) + (cl.level >= 14 ? 1 : 0) + (cl.level >= 20 ? 1 : 0);
      if (
        known.filter((id) => {
          const s = spellLists.find((s) => s.id === id);
          return s && s.level > 0 && !permitted.includes(schoolKey(s.school));
        }).length > exceptions
      )
        errors.push(`${cl.classId}: przekroczono wyjątki spoza szkół podklasy.`);
      if (cl.classId === 'rogue' && !known.includes('mage-hand'))
        errors.push('Arcane Trickster musi znać Mage Hand.');
    }
    const mainSecrets =
      cl.classId === 'bard'
        ? (cl.level >= 10 ? 2 : 0) + (cl.level >= 14 ? 2 : 0) + (cl.level >= 18 ? 2 : 0)
        : 0;
    const chosen = known.map((id) => spellLists.find((s) => s.id === id));
    if (
      chosen.some(
        (s) =>
          !s || !availableClassSpell(cl, s, p.choices.genieKind?.[0]) || s.level > cap.maxLevel,
      )
    )
      errors.push(`${cl.classId}: zaklęcie spoza listy lub poziomu klasy.`);
    if (chosen.filter((s) => s?.level === 0).length !== cap.cantrips)
      errors.push(`${cl.classId}: wybierz ${cap.cantrips} cantripów.`);
    if (chosen.filter((s) => s && s.level > 0).length !== cap.known - mainSecrets)
      errors.push(
        `${cl.classId}: wybierz ${cap.known - mainSecrets} znanych czarów / wpisów księgi.`,
      );
    if (prepared.filter((id) => !alwaysPrepared(cl).includes(id)).length > cap.prepared)
      errors.push(`${cl.classId}: limit przygotowania ${cap.prepared}.`);
    if (
      prepared.some((id) => {
        const s = spellLists.find((s) => s.id === id);
        return (
          !s ||
          !availableClassSpell(cl, s, p.choices.genieKind?.[0]) ||
          s.level < 1 ||
          s.level > cap.maxLevel ||
          (cap.book && !known.includes(id))
        );
      })
    )
      errors.push(`${cl.classId}: nieprawidłowo przygotowany czar.`);
    for (const level of asiLevels(cl.classId).filter((n) => n <= cl.level)) {
      const v = p.choices[`asi:${cl.classId}:${level}`] ?? [];
      if (
        v.length !== 2 ||
        (v[0] === 'feat'
          ? !feats.some((f) => f.id === v[1])
          : v.some((a) => !['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(a)))
      )
        errors.push(`${cl.classId} ${level}: wybierz ASI albo feat.`);
    }
  }
  const primary = classes.find((cl) => cl.id === p.classes[0].classId)!;
  const selectedSkills = p.choices.skills ?? [];
  if (
    [...selectedSkills, ...(p.choices.backgroundSkills ?? [])].some((k) =>
      ancestrySkills(p).includes(k),
    )
  )
    errors.push('Zamień biegłość powtarzającą cechę pochodzenia.');
  if (
    [...selectedSkills, ...(p.choices.backgroundSkills ?? [])].some(
      (k) => !Object.hasOwn(skills, k),
    )
  )
    errors.push('Wybierz umiejętności z dostępnej listy.');
  const skillCount =
    primary.skillCount +
    (powerList(p).some((x) => x.id === 'loreSkills') ? 3 : 0) +
    (p.raceId === 'half-elf' ? 2 : p.raceId === 'human' && p.subraceId === 'variant' ? 1 : 0);
  if (
    selectedSkills.length !== skillCount ||
    selectedSkills.filter((k) => !primary.skills.length || primary.skills.includes(k)).length <
      primary.skillCount
  )
    errors.push(
      `Wybierz ${skillCount} umiejętności, w tym ${primary.skillCount} z listy pierwszej klasy.`,
    );
  if (
    p.choices.languages?.some(
      (v) =>
        !languageChoices.includes(v) || races.find((r) => r.id === p.raceId)?.languages.includes(v),
    )
  )
    errors.push('Wybierz dodatkowy język, którego postać jeszcze nie zna.');
  if ((p.choices.languages?.length ?? 0) !== extraLanguageCount(p))
    errors.push(`Wybierz ${extraLanguageCount(p)} dodatkowych języków.`);
  for (const r of toolRequirements(p))
    if (
      (p.choices[r.key]?.length ?? 0) !== r.count ||
      p.choices[r.key]?.some((v) => !r.options.includes(v))
    )
      errors.push(`Wybierz: ${r.label} (${r.count}).`);
  if (
    p.choices.background?.length &&
    ((p.choices.backgroundSkills?.length ?? 0) !== 2 ||
      p.choices.backgroundSkills?.some((k) => selectedSkills.includes(k)))
  )
    errors.push('Background wymaga dwóch odrębnych biegłości; zamień powtórzone umiejętności.');
  const assignedFeats = p.classes.flatMap((cl) =>
    asiLevels(cl.classId)
      .filter((n) => n <= cl.level)
      .flatMap((n) => {
        const v = p.choices[`asi:${cl.classId}:${n}`];
        return v?.[0] === 'feat' ? [v[1]] : [];
      }),
  );
  const racialFeats = p.raceId === 'human' && p.subraceId === 'variant' ? 1 : 0;
  if (p.feats.filter((f) => !assignedFeats.includes(f)).length > racialFeats)
    errors.push('Przypisz każdy feat do ASI albo miejsca wariantu człowieka.');
  const featureChoice = (key: string, count: number, allowed: string[]) => {
    const values = p.choices[key] ?? [];
    if (values.length !== count || values.some((v) => !allowed.includes(v)))
      errors.push(`Wybierz ${count}: ${key}.`);
  };
  const classLevel = (id: string) => p.classes.find((cl) => cl.classId === id)?.level ?? 0,
    sorc = classLevel('sorcerer'),
    warlock = classLevel('warlock'),
    fighter = powerList(p).find((x) => x.id === 'superiorityDice')?.rank ?? 0;
  if (sorc >= 3) featureChoice('metamagic', sorc >= 17 ? 4 : sorc >= 10 ? 3 : 2, metamagics);
  if (fighter >= 3)
    featureChoice(
      'maneuvers',
      fighter >= 15 ? 9 : fighter >= 10 ? 7 : fighter >= 7 ? 5 : 3,
      maneuvers,
    );
  if (warlock >= 2) {
    featureChoice(
      'invocations',
      warlock >= 18
        ? 8
        : warlock >= 15
          ? 7
          : warlock >= 12
            ? 6
            : warlock >= 9
              ? 5
              : warlock >= 7
                ? 4
                : warlock >= 5
                  ? 3
                  : 2,
      invocations,
    );
    const prereq: Record<string, [number, string?]> = {
      'Thirsting Blade': [5, 'blade'],
      Lifedrinker: [12, 'blade'],
      'Voice of the Chain Master': [3, 'chain'],
      'Book of Ancient Secrets': [3, 'tome'],
      'Chains of Carceri': [15, 'chain'],
      'Ascendant Step': [9],
      'Bewitching Whispers': [7],
      'Dreadful Word': [7],
      'Mire the Mind': [5],
      'Minions of Chaos': [9],
      'Sculptor of Flesh': [7],
      'Sign of Ill Omen': [5],
      'One with Shadows': [5],
      'Otherworldly Leap': [9],
      'Whispers of the Grave': [9],
      'Visions of Distant Realms': [15],
      'Master of Myriad Forms': [15],
      'Witch Sight': [15],
    };
    for (const id of p.choices.invocations ?? []) {
      const req = prereq[id];
      if (req && (warlock < req[0] || (req[1] && p.choices.pact?.[0] !== req[1])))
        errors.push(`Niespełnione warunki inwokacji: ${id}.`);
      if (
        ['Agonizing Blast', 'Eldritch Spear', 'Repelling Blast', 'Grasp of Hadar'].includes(id) &&
        !p.choices['spells:warlock']?.includes('eldritch-blast')
      )
        errors.push(`${id} wymaga Eldritch Blast.`);
    }
  }
  if (warlock >= 3) featureChoice('pact', 1, ['blade', 'chain', 'tome']);
  if (p.choices.pact?.[0] === 'tome') {
    featureChoice(
      'tome',
      3,
      spellLists.filter((s) => s.level === 0).map((s) => s.id),
    );
  }
  const secrets = p.choices['secrets:bard'] ?? [],
    bardClass = p.classes.find((c) => c.classId === 'bard');
  if (
    secrets.length !== magicalSecrets(p) ||
    secrets.some(
      (id) =>
        !spellLists.some(
          (s) =>
            s.id === id && s.level <= spellLimits('bard', bardClass?.level ?? 0, scores).maxLevel,
        ),
    )
  )
    errors.push(`Wybierz ${magicalSecrets(p)} Magical Secrets z dostępnych kręgów.`);
  const expertise = p.choices.expertise ?? [],
    rogue = p.classes.find((c) => c.classId === 'rogue')?.level ?? 0,
    bard = p.classes.find((c) => c.classId === 'bard')?.level ?? 0;
  const count =
    (rogue >= 1 ? 2 : 0) + (rogue >= 6 ? 2 : 0) + (bard >= 3 ? 2 : 0) + (bard >= 10 ? 2 : 0);
  if (expertise.length !== count) errors.push(`Wybierz ${count} biegłości expertise.`);
  if (
    expertise.some(
      (k) =>
        !secondarySkills.some(({ key }) => p.choices[key]?.includes(k)) &&
        !p.choices.skills?.includes(k) &&
        !p.choices.backgroundSkills?.includes(k) &&
        !ancestrySkills(p).includes(k) &&
        !featSkills(p).includes(k),
    )
  )
    errors.push('Expertise wymaga biegłości w wybranej umiejętności.');
  return errors;
}

export function projectedDevelopmentScores(
  p: Progression,
  scores: Character['abilities'],
  old?: Progression | null,
) {
  const next = { ...scores };
  for (const cl of p.classes)
    for (const level of asiLevels(cl.classId).filter((n) => n <= cl.level)) {
      const key = `asi:${cl.classId}:${level}`;
      if (
        priorGrowth(old, cl.classId, level) ||
        ((old?.choices.guided?.length || old?.choices.appliedASI?.includes(key)) &&
          old?.choices[key]?.length)
      )
        continue;
      for (const a of p.choices[key] ?? [])
        if (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(a)) next[a as keyof typeof next]++;
    }
  return projectFeatScores(p, next, old);
}

export function applyDevelopment(c: Character, old?: Progression | null) {
  const p = c.progression!;
  applyAncestry(c);
  if (p.choices.dragonAncestor?.length && !Object.hasOwn(ancestors, p.choices.dragonAncestor[0]))
    throw Error('Nieznany smoczy przodek.');
  if (
    old?.classes.some((v) => v.subclassId === 'draconic-bloodline') &&
    (old.choices.dragonAncestor?.[0] ?? 'red') !== (p.choices.dragonAncestor?.[0] ?? 'red')
  )
    throw Error('Nie można zmienić smoczego przodka podczas awansu.');
  if (
    old?.choices.genieKind?.length &&
    old.choices.genieKind.join() !== (p.choices.genieKind ?? []).join()
  )
    throw Error('Rodzaj patrona Genie jest zapisany. Zmianę rozlicz z DM-em.');
  for (const cl of p.classes)
    for (const level of asiLevels(cl.classId).filter((n) => n <= cl.level)) {
      const key = `asi:${cl.classId}:${level}`,
        value = p.choices[key] ?? [];
      if (
        priorGrowth(old, cl.classId, level) ||
        ((old?.choices.guided?.length || old?.choices.appliedASI?.includes(key)) &&
          old?.choices[key]?.length)
      ) {
        if (old?.choices[key]?.length && old.choices[key].join() !== value.join())
          throw Error('Poprzednie ASI są zapisane. Zmianę rozlicz z DM-em w edytorze karty.');
        continue;
      }
      p.choices.appliedASI = [...new Set([...(p.choices.appliedASI ?? []), key])];
      if (!value.length && !p.choices.guided?.length) continue;
      if (value[0] === 'feat') {
        if (value[1] && !p.feats.includes(value[1])) p.feats.push(value[1]);
        continue;
      }
      for (const ability of value) {
        if (!['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(ability))
          throw Error('Nieprawidłowe ASI.');
        const k = ability as keyof Character['abilities'];
        if (c.abilities[k] >= 20) throw Error('ASI nie może podnieść atrybutu powyżej 20.');
        c.abilities[k]++;
      }
    }
  const domain = p.classes.find((x) => x.classId === 'cleric')?.subclassId;
  if (domain && ['life', 'war', 'tempest', 'nature'].includes(domain))
    c.proficiencies.armor = [...new Set([...c.proficiencies.armor, 'Ciężki'])];
  if (domain === 'war' || domain === 'tempest')
    c.proficiencies.weapons = [...new Set([...c.proficiencies.weapons, 'Bojowa'])];
  if (domain === 'knowledge' || domain === 'nature') {
    const know = domain === 'knowledge';
    const allowed = know
      ? ['arcana', 'history', 'nature', 'religion']
      : ['animalHandling', 'nature', 'survival'];
    const selected = [
      ...new Set(
        (p.choices[know ? 'knowledgeSkills' : 'natureSkill'] ?? []).filter((k) =>
          allowed.includes(k),
        ),
      ),
    ];
    const key = know ? 'knowledgeSkills' : 'natureSkill';
    const granted = [
      ...new Set([
        ...(old?.choices[key] ?? []).filter((v) => allowed.includes(v)),
        ...selected,
        ...allowed.filter((k) => !c.skillRanks[k]),
        ...allowed,
      ]),
    ].slice(0, know ? 2 : 1);
    p.choices[key] = granted;
    for (const k of granted) c.skillRanks[k] = Math.max(c.skillRanks[k] ?? 0, know ? 2 : 1);
    if (know) {
      const known = [...c.languages, ...(p.choices.languages ?? [])];
      const languages = [...new Set([...(p.choices.domainLangs ?? []), ...languageChoices])].filter(
        (l) => languageChoices.includes(l) && !known.includes(l),
      );
      const learned = old?.classes.some((x) => x.subclassId === 'knowledge')
        ? (old.choices.domainLangs ?? []).filter((l) => languageChoices.includes(l)).slice(0, 2)
        : languages.slice(0, 2);
      p.choices.domainLangs = learned;
      c.languages = [...new Set([...c.languages, ...learned])];
    }
  }
  applyFeatDevelopment(c, old);
  addSecondaryTraining(c, p);
  if (!p.choices.guided?.length) return;
  for (const skill of [...(p.choices.skills ?? []), ...(p.choices.backgroundSkills ?? [])])
    c.skillRanks[skill] = Math.max(1, c.skillRanks[skill] ?? 0);
  for (const skill of p.choices.expertise ?? []) c.skillRanks[skill] = 2;
  c.languages = [...new Set([...c.languages, ...(p.choices.languages ?? [])])];
  c.proficiencies.tools = [...new Set([...c.proficiencies.tools, ...(p.choices.tools ?? [])])];
  for (const r of toolRequirements(p)) c.proficiencies.tools.push(...(p.choices[r.key] ?? []));
  c.proficiencies.tools = [...new Set(c.proficiencies.tools)];
  if (p.classes.some((cl) => cl.classId === 'rogue'))
    c.languages = [...new Set([...c.languages, 'Thieves’ Cant'])];
  if (p.classes.some((cl) => cl.classId === 'druid'))
    c.languages = [...new Set([...c.languages, 'Druidic'])];
  if (p.classes[0].classId === 'rogue')
    c.proficiencies.tools = [...new Set([...c.proficiencies.tools, 'Narzędzia złodziejskie'])];
}
