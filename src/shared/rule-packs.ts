import { creaturePools, poolsFor } from './creature-powers.js';
import { inspirationDie } from './traditions.js';
import { oathCharges } from './oaths.js';
import { powerList } from './domain-powers.js';
import { unlocked, designDie, designFor, designLevel } from './designs.js';
import { abilityScore } from './character-extras.js';
import { ancestrySpells } from './ancestry.js';
import {
  classIds,
  type CampaignSettings,
  type Progression,
  type ResourcePool,
} from './progression-schema.js';
import { modifier, proficiency, type Ability, type Character } from './characters.js';
import { featDetails, featAutomation } from './feat-catalog.js';
export type ClassId = (typeof classIds)[number];
export const packs = [
  {
    id: 'phb-2014',
    name: 'Player’s Handbook · 2014',
    description:
      'Katalog podstawowych ras, 12 klas, 40 podklas i 42 featów. Mechaniki oznaczone jako ręczne wymagają decyzji DM-a.',
  },
  { id: 'tasha-2020', name: 'Tasha · 2020', description: 'Rozszerzenie: Genie i Elemental Gift.' },
  {
    id: 'wildemount-2020',
    name: 'Wildemount · 2020',
    description: 'Rozszerzenie: Echo Knight i zasób Unleash Incarnation.',
  },
] as const;
type ClassInfo = {
  id: ClassId;
  name: string;
  die: number;
  saves: Ability[];
  spell?: Ability;
  armor: string[];
  weapons: string[];
  subclassLevel: number;
  subclasses: { id: string; name: string; pack: string }[];
  skills: string[];
  skillCount: number;
};
const sub = (names: string[], pack = 'phb-2014') =>
  names.map((name) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, pack }));
export const classes: ClassInfo[] = [
  {
    id: 'barbarian',
    name: 'Barbarian',
    die: 12,
    saves: ['str', 'con'],
    armor: ['Lekki', 'Średni', 'Tarcze'],
    weapons: ['Prosta', 'Bojowa'],
    subclassLevel: 3,
    subclasses: sub(['Berserker', 'Totem Warrior']),
    skills: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
    skillCount: 2,
  },
  {
    id: 'bard',
    name: 'Bard',
    die: 8,
    saves: ['dex', 'cha'],
    spell: 'cha',
    armor: ['Lekki'],
    weapons: ['Prosta', 'Rapier', 'Krótki miecz', 'Długi miecz', 'Ręczna kusza'],
    subclassLevel: 3,
    subclasses: sub(['Lore', 'Valor']),
    skills: [],
    skillCount: 3,
  },
  {
    id: 'cleric',
    name: 'Cleric',
    die: 8,
    saves: ['wis', 'cha'],
    spell: 'wis',
    armor: ['Lekki', 'Średni', 'Tarcze'],
    weapons: ['Prosta'],
    subclassLevel: 1,
    subclasses: sub(['Knowledge', 'Life', 'Light', 'Nature', 'Tempest', 'Trickery', 'War']),
    skills: ['history', 'insight', 'medicine', 'persuasion', 'religion'],
    skillCount: 2,
  },
  {
    id: 'druid',
    name: 'Druid',
    die: 8,
    saves: ['int', 'wis'],
    spell: 'wis',
    armor: ['Lekki', 'Średni', 'Tarcze (ograniczenia materiału)'],
    weapons: ['Druidyczna'],
    subclassLevel: 2,
    subclasses: sub(['Land', 'Moon']),
    skills: [
      'arcana',
      'animalHandling',
      'insight',
      'medicine',
      'nature',
      'perception',
      'religion',
      'survival',
    ],
    skillCount: 2,
  },
  {
    id: 'fighter',
    name: 'Fighter',
    die: 10,
    saves: ['str', 'con'],
    armor: ['Lekki', 'Średni', 'Ciężki', 'Tarcze'],
    weapons: ['Prosta', 'Bojowa'],
    subclassLevel: 3,
    subclasses: [
      ...sub(['Champion', 'Battle Master', 'Eldritch Knight']),
      ...sub(['Echo Knight'], 'wildemount-2020'),
    ],
    skills: [
      'acrobatics',
      'animalHandling',
      'athletics',
      'history',
      'insight',
      'intimidation',
      'perception',
      'survival',
    ],
    skillCount: 2,
  },
  {
    id: 'monk',
    name: 'Monk',
    die: 8,
    saves: ['str', 'dex'],
    armor: [],
    weapons: ['Prosta', 'Krótki miecz'],
    subclassLevel: 3,
    subclasses: sub(['Open Hand', 'Shadow', 'Four Elements']),
    skills: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'],
    skillCount: 2,
  },
  {
    id: 'paladin',
    name: 'Paladin',
    die: 10,
    saves: ['wis', 'cha'],
    spell: 'cha',
    armor: ['Lekki', 'Średni', 'Ciężki', 'Tarcze'],
    weapons: ['Prosta', 'Bojowa'],
    subclassLevel: 3,
    subclasses: sub(['Devotion', 'Ancients', 'Vengeance']),
    skills: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'],
    skillCount: 2,
  },
  {
    id: 'ranger',
    name: 'Ranger',
    die: 10,
    saves: ['str', 'dex'],
    spell: 'wis',
    armor: ['Lekki', 'Średni', 'Tarcze'],
    weapons: ['Prosta', 'Bojowa'],
    subclassLevel: 3,
    subclasses: sub(['Hunter', 'Beast Master']),
    skills: [
      'animalHandling',
      'athletics',
      'insight',
      'investigation',
      'nature',
      'perception',
      'stealth',
      'survival',
    ],
    skillCount: 3,
  },
  {
    id: 'rogue',
    name: 'Rogue',
    die: 8,
    saves: ['dex', 'int'],
    armor: ['Lekki'],
    weapons: ['Prosta', 'Rapier', 'Krótki miecz', 'Długi miecz', 'Ręczna kusza'],
    subclassLevel: 3,
    subclasses: sub(['Thief', 'Assassin', 'Arcane Trickster']),
    skills: [
      'acrobatics',
      'athletics',
      'deception',
      'insight',
      'intimidation',
      'investigation',
      'perception',
      'performance',
      'persuasion',
      'sleightOfHand',
      'stealth',
    ],
    skillCount: 4,
  },
  {
    id: 'sorcerer',
    name: 'Sorcerer',
    die: 6,
    saves: ['con', 'cha'],
    spell: 'cha',
    armor: [],
    weapons: ['Sztylet', 'Dart', 'Proca', 'Kostur', 'Lekka kusza'],
    subclassLevel: 1,
    subclasses: sub(['Draconic Bloodline', 'Wild Magic']),
    skills: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'],
    skillCount: 2,
  },
  {
    id: 'warlock',
    name: 'Warlock',
    die: 8,
    saves: ['wis', 'cha'],
    spell: 'cha',
    armor: ['Lekki'],
    weapons: ['Prosta'],
    subclassLevel: 1,
    subclasses: [...sub(['Archfey', 'Fiend', 'Great Old One']), ...sub(['Genie'], 'tasha-2020')],
    skills: [
      'arcana',
      'deception',
      'history',
      'intimidation',
      'investigation',
      'nature',
      'religion',
    ],
    skillCount: 2,
  },
  {
    id: 'wizard',
    name: 'Wizard',
    die: 6,
    saves: ['int', 'wis'],
    spell: 'int',
    armor: [],
    weapons: ['Sztylet', 'Dart', 'Proca', 'Kostur', 'Lekka kusza'],
    subclassLevel: 2,
    subclasses: sub([
      'Abjuration',
      'Conjuration',
      'Divination',
      'Enchantment',
      'Evocation',
      'Illusion',
      'Necromancy',
      'Transmutation',
    ]),
    skills: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'],
    skillCount: 2,
  },
];
export const blankRace = {
  id: 'custom',
  name: 'Własna rasa',
  speed: 30,
  languages: [] as string[],
  boost: {},
  subraces: [] as never[],
};
export const races = [
  {
    id: 'dwarf',
    name: 'Dwarf',
    speed: 25,
    languages: ['Common', 'Dwarvish'],
    boost: { con: 2 },
    subraces: [
      { id: 'hill', name: 'Hill Dwarf', boost: { wis: 1 } },
      { id: 'mountain', name: 'Mountain Dwarf', boost: { str: 2 } },
    ],
  },
  {
    id: 'elf',
    name: 'Elf',
    speed: 30,
    languages: ['Common', 'Elvish'],
    boost: { dex: 2 },
    subraces: [
      { id: 'high', name: 'High Elf', boost: { int: 1 } },
      { id: 'wood', name: 'Wood Elf', boost: { wis: 1 } },
      { id: 'drow', name: 'Drow', boost: { cha: 1 } },
    ],
  },
  {
    id: 'halfling',
    name: 'Halfling',
    speed: 25,
    languages: ['Common', 'Halfling'],
    boost: { dex: 2 },
    subraces: [
      { id: 'lightfoot', name: 'Lightfoot', boost: { cha: 1 } },
      { id: 'stout', name: 'Stout', boost: { con: 1 } },
    ],
  },
  {
    id: 'human',
    name: 'Human',
    speed: 30,
    languages: ['Common'],
    boost: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    subraces: [
      { id: 'standard', name: 'Standard', boost: {} },
      { id: 'variant', name: 'Variant (wybory)', boost: {} },
    ],
  },
  {
    id: 'dragonborn',
    name: 'Dragonborn',
    speed: 30,
    languages: ['Common', 'Draconic'],
    boost: { str: 2, cha: 1 },
    subraces: [],
  },
  {
    id: 'gnome',
    name: 'Gnome',
    speed: 25,
    languages: ['Common', 'Gnomish'],
    boost: { int: 2 },
    subraces: [
      { id: 'forest', name: 'Forest Gnome', boost: { dex: 1 } },
      { id: 'rock', name: 'Rock Gnome', boost: { con: 1 } },
    ],
  },
  {
    id: 'half-elf',
    name: 'Half-Elf',
    speed: 30,
    languages: ['Common', 'Elvish'],
    boost: { cha: 2 },
    subraces: [],
  },
  {
    id: 'half-orc',
    name: 'Half-Orc',
    speed: 30,
    languages: ['Common', 'Orc'],
    boost: { str: 2, con: 1 },
    subraces: [],
  },
  {
    id: 'tiefling',
    name: 'Tiefling',
    speed: 30,
    languages: ['Common', 'Infernal'],
    boost: { int: 1, cha: 2 },
    subraces: [],
  },
];
const featNames = [
  'Actor',
  'Alert',
  'Athlete',
  'Charger',
  'Crossbow Expert',
  'Defensive Duelist',
  'Dual Wielder',
  'Dungeon Delver',
  'Durable',
  'Elemental Adept',
  'Grappler',
  'Great Weapon Master',
  'Healer',
  'Heavily Armored',
  'Heavy Armor Master',
  'Inspiring Leader',
  'Keen Mind',
  'Lightly Armored',
  'Linguist',
  'Lucky',
  'Mage Slayer',
  'Magic Initiate',
  'Martial Adept',
  'Medium Armor Master',
  'Mobile',
  'Moderately Armored',
  'Mounted Combatant',
  'Observant',
  'Polearm Master',
  'Resilient',
  'Ritual Caster',
  'Savage Attacker',
  'Sentinel',
  'Sharpshooter',
  'Shield Master',
  'Skilled',
  'Skulker',
  'Spell Sniper',
  'Tavern Brawler',
  'Tough',
  'War Caster',
  'Weapon Master',
];
export const feats = [
  ...featNames.map((name) => ({
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    pack: 'phb-2014',
    summary: featDetails[name][0],
    tags: featDetails[name][1],
    automation: ['Tough', 'Resilient', 'Durable', 'Skilled'].includes(name)
      ? 'automatic'
      : featAutomation[name]
        ? 'partial'
        : 'manual',
    automationNote:
      featAutomation[name] ??
      'Wybór i tagi są zapisane; szczegółowe warunki oraz skutki rozstrzyga DM.',
  })),
  {
    id: 'crusher',
    name: 'Crusher',
    pack: 'tasha-2020',
    summary: 'Obuchowe trafienia: opcjonalny ruch celu i odsłonięcie po krytyku.',
    tags: ['bludgeoning', 'forced-movement', 'critical', 'ability-score'],
    automation: 'partial',
    automationNote:
      'Wybór STR/CON +1; opcjonalne 5 stóp ruchu raz na turę, limit rozmiaru i wolne pole. Krytyk daje advantage do początku następnej tury. Mapa 2D; ściany i pion rozstrzyga DM.',
  },
];
export const maneuvers = [
  'Commander’s Strike',
  'Disarming Attack',
  'Distracting Strike',
  'Evasive Footwork',
  'Feinting Attack',
  'Goading Attack',
  'Lunging Attack',
  'Maneuvering Attack',
  'Menacing Attack',
  'Parry',
  'Precision Attack',
  'Pushing Attack',
  'Rally',
  'Riposte',
  'Sweeping Attack',
  'Trip Attack',
];
export const metamagics = [
  'Careful Spell',
  'Distant Spell',
  'Empowered Spell',
  'Extended Spell',
  'Heightened Spell',
  'Quickened Spell',
  'Subtle Spell',
  'Twinned Spell',
];
export const invocations = [
  'Agonizing Blast',
  'Armor of Shadows',
  'Ascendant Step',
  'Beast Speech',
  'Beguiling Influence',
  'Bewitching Whispers',
  'Book of Ancient Secrets',
  'Chains of Carceri',
  'Devil’s Sight',
  'Dreadful Word',
  'Eldritch Sight',
  'Eldritch Spear',
  'Eyes of the Rune Keeper',
  'Fiendish Vigor',
  'Gaze of Two Minds',
  'Lifedrinker',
  'Mask of Many Faces',
  'Master of Myriad Forms',
  'Minions of Chaos',
  'Mire the Mind',
  'Misty Visions',
  'One with Shadows',
  'Otherworldly Leap',
  'Repelling Blast',
  'Grasp of Hadar',
  'Sculptor of Flesh',
  'Sign of Ill Omen',
  'Thief of Five Fates',
  'Thirsting Blade',
  'Visions of Distant Realms',
  'Voice of the Chain Master',
  'Whispers of the Grave',
  'Witch Sight',
];
export const fullSlots: number[][] = [
  [],
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
const halfSlots: number[][] = [
  [],
  [],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];
const thirdSlots: number[][] = [
  [],
  [],
  [],
  [2],
  [3],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
];
export function classLevel(c: Character, id: ClassId) {
  return c.progression?.classes.find((cl) => cl.classId === id)?.level ?? 0;
}
export function hasSubclass(c: Character, id: string) {
  return !!c.progression?.classes.some((cl) => cl.subclassId === id);
}
export function slotMaximums(p: Progression) {
  const casters = p.classes.filter(
    (cl) =>
      ['bard', 'cleric', 'druid', 'sorcerer', 'wizard'].includes(cl.classId) ||
      (cl.level >= 2 && ['paladin', 'ranger'].includes(cl.classId)) ||
      (cl.level >= 3 && ['eldritch-knight', 'arcane-trickster'].includes(cl.subclassId)),
  );
  if (casters.length === 1) {
    const cl = casters[0];
    return (
      (['paladin', 'ranger'].includes(cl.classId)
        ? halfSlots
        : ['fighter', 'rogue'].includes(cl.classId)
          ? thirdSlots
          : fullSlots)[cl.level] ?? []
    );
  }
  const level = casters.reduce(
    (n, cl) =>
      n +
      (['paladin', 'ranger'].includes(cl.classId)
        ? Math.floor(cl.level / 2)
        : ['fighter', 'rogue'].includes(cl.classId)
          ? Math.floor(cl.level / 3)
          : cl.level),
    0,
  );
  return fullSlots[level] ?? [];
}
export function pactMaximum(level: number) {
  return {
    level: Math.max(1, Math.min(5, Math.ceil(level / 2))),
    max: level === 0 ? 0 : level === 1 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4,
  };
}
export function validateProgression(p: Progression, settings: CampaignSettings) {
  const errors: string[] = [];
  if (p.classes.reduce((n, c) => n + c.level, 0) > 20)
    errors.push('Łączny poziom nie może przekroczyć 20.');
  if (new Set(p.classes.map((c) => c.classId)).size !== p.classes.length)
    errors.push('Każda klasa powinna wystąpić raz.');
  if (!settings.allowMulticlass && p.classes.length > 1) errors.push('DM wyłączył multiclass.');
  if (!settings.allowFeats && p.feats.length) errors.push('DM wyłączył featy.');
  const designs = p.designs ?? [];
  if (
    new Set(designs.map((d) => d.type + ':' + d.base)).size !== designs.length ||
    designs.some((d) => !designLevel(p, d))
  )
    errors.push('Wariant nie pasuje do postaci.');
  if (designs.reduce((a, d) => a + d.blocks.length, 0) > 60)
    errors.push('Maksymalnie 60 własnych bloczków na postać.');
  if (designs.flatMap((d) => d.blocks).filter((b) => b.effect === 'pool').length > 24)
    errors.push('Maksymalnie 24 własne pule.');
  if (
    !(p.raceId === 'custom' && designFor(p, 'race', 'custom')) &&
    !races.some((r) => r.id === p.raceId)
  )
    errors.push('Wybierz rasę z aktywnej paczki.');
  for (const cl of p.classes) {
    const info = classes.find((i) => i.id === cl.classId)!;
    const selected = info.subclasses.find((s) => s.id === cl.subclassId);
    const custom = designFor(p, 'subclass', cl.classId);
    if (cl.subclassId && cl.level < info.subclassLevel) errors.push('Za niski poziom podklasy.');
    if (cl.level >= info.subclassLevel && !selected && !(custom && cl.subclassId === 'custom'))
      errors.push(`Wybierz podklasę ${info.name}.`);
    if (selected && !settings.packs.includes(selected.pack as CampaignSettings['packs'][number]))
      errors.push(`Paczka ${selected.pack} jest wyłączona.`);
  }
  if (p.feats.some((f) => !feats.some((i) => i.id === f))) errors.push('Nieznany feat.');
  if (
    p.feats.some((id) => {
      const feat = feats.find((f) => f.id === id);
      return feat && !settings.packs.includes(feat.pack as CampaignSettings['packs'][number]);
    })
  )
    errors.push('Paczka wybranego featu jest wyłączona.');
  return errors;
}
export function buildResources(c: Character): ResourcePool[] {
  const output: ResourcePool[] = [];
  const add = (
    id: string,
    name: string,
    max: number,
    recharge: ResourcePool['recharge'] = 'long',
    cost: ResourcePool['cost'] = 'free',
    description = '',
    selections: string[] = [],
  ) => {
    const old = c.resources.find((r) => r.id === id);
    output.push({
      id,
      name,
      max,
      remaining: Math.max(0, max - (old ? old.max - old.remaining : 0)),
      recharge,
      cost,
      active: old?.active ?? false,
      recovery: '',
      description,
      selections,
    });
  };
  const level = (id: ClassId) => classLevel(c, id),
    p = c.progression!,
    cha = Math.max(1, modifier(abilityScore(c, 'cha')));
  const domain = powerList(p),
    hasPower = (id: string) => domain.some((x) => x.id === id);
  for (const key of poolsFor(domain.map((x) => x.id))) {
    const [name, max] = creaturePools[key];
    add(key, name, max, key === 'legendary' ? 'none' : 'dawn');
  }
  const sourceRank = (base: number, matches: (power: (typeof domain)[number]) => boolean) =>
    Math.max(base, ...domain.filter(matches).map((x) => x.rank));
  const barb = sourceRank(level('barbarian'), (v) =>
      ['totem', 'frenzy', 'mindless', 'attuneSpirit'].includes(v.id),
    ),
    fighter = level('fighter'),
    monk = level('monk'),
    sorc = level('sorcerer'),
    wizard = level('wizard'),
    druid = level('druid'),
    cleric = level('cleric'),
    paladin = level('paladin'),
    bard = sourceRank(level('bard'), (x) => x.pool === 'bardic-inspiration');
  if (barb)
    add(
      'rage',
      'Rage',
      barb >= 20 ? 999 : barb >= 17 ? 6 : barb >= 12 ? 5 : barb >= 6 ? 4 : barb >= 3 ? 3 : 2,
      'long',
      'bonus',
      'Otrzymanie obrażeń lub atak na wroga podtrzymuje szał.',
    );
  if (!fighter && hasPower('chargeStep'))
    add('action-surge', 'Action Surge', 1, 'short', 'free', 'Odzyskaj akcję.');
  if (fighter) {
    add('second-wind', 'Second Wind', 1, 'short', 'bonus', 'Leczenie 1d10 + poziom Fightera.');
    if (fighter >= 2 || hasPower('chargeStep'))
      add(
        'action-surge',
        'Action Surge',
        fighter >= 17 ? 2 : 1,
        'short',
        'free',
        'Dodatkowa akcja.',
      );
    if (fighter >= 9)
      add(
        'indomitable',
        'Indomitable',
        fighter >= 17 ? 3 : fighter >= 13 ? 2 : 1,
        'long',
        'free',
        'Przerzut nieudanego save w panelu decyzji o rzucie.',
      );
  }

  if (sorc >= 2)
    add(
      'sorcery-points',
      'Sorcery Points',
      sorc,
      'long',
      'free',
      'Metamagia i elastyczne tworzenie slotów.',
      p.choices.metamagic ?? [],
    );

  if (monk >= 2 || domain.some((x) => x.pool === 'ki'))
    add(
      'ki',
      'Ki',
      sourceRank(monk, (x) => x.pool === 'ki'),
      'short',
      'free',
      'Koszty technik wybierane przez gracza.',
    );
  if (hasPower('natureRest'))
    add(
      'natural-recovery',
      'Natural Recovery',
      1,
      'long',
      'free',
      'Odzyskaj sloty po krótkim odpoczynku.',
    );
  if (bard)
    add(
      'bardic-inspiration',
      'Bardic Inspiration',
      cha,
      bard >= 5 ? 'short' : 'long',
      'bonus',
      'Kość inspiracji: d' + inspirationDie(bard),
    );

  for (const x of domain)
    if (oathCharges.includes(x.id)) add(x.id, x.name, 1, 'long', 'action', x.hint);
  if (cleric >= 2 || paladin >= 3 || domain.some((x) => x.pool === 'channel-divinity'))
    add(
      'channel-divinity',
      'Channel Divinity',
      cleric >= 18 ? 3 : cleric >= 6 ? 2 : 1,
      'short',
      'action',
      'Efekt zależy od podklasy.',
    );
  if (druid >= 2 || hasPower('moonShift') || hasPower('moonForms') || hasPower('elements'))
    add(
      'wild-shape',
      'Wild Shape',
      druid >= 20 ? 999 : 2,
      'short',
      'action',
      'Wybierz szablon formy w aktywnych efektach. CR, ruch, HP formy i czas sprawdza silnik.',
    );
  if (paladin)
    add(
      'lay-on-hands',
      'Lay on Hands',
      paladin * 5,
      'long',
      'action',
      'Wybierz liczbę punktów puli.',
    );
  if (wizard)
    add(
      'arcane-recovery',
      'Arcane Recovery',
      1,
      'long',
      'free',
      'Po short rest odzyskaj sloty o łącznym kręgu ≤ ' +
        Math.ceil(wizard / 2) +
        '; bez kręgów 6+.',
    );
  const masteryRank = domain.find((x) => x.id === 'superiorityDice')?.rank ?? 0;
  if (hasPower('superiorityDice'))
    add(
      'superiority',
      'Superiority Dice',
      masteryRank >= 15 ? 6 : masteryRank >= 7 ? 5 : 4,
      'short',
      'free',
      'Kość manewru: d' + (masteryRank >= 18 ? 12 : masteryRank >= 10 ? 10 : 8),
      p.choices.maneuvers ?? [],
    );
  if (p.feats.includes('lucky'))
    add(
      'lucky',
      'Lucky',
      3,
      'long',
      'free',
      'Dodatkowe d20 przed zatwierdzeniem własnego ataku, save lub testu.',
    );
  if (hasPower('gift'))
    add(
      'elemental-gift',
      'Elemental Gift',
      proficiency(c),
      'long',
      'bonus',
      'Lot 30 stóp przez 10 minut; bez koncentracji.',
    );
  if (hasPower('projectionGuard')) add('projectionGuard', 'Shadow Martyr', 1, 'short', 'reaction');
  if (hasPower('projectionLife'))
    add(
      'projectionLife',
      'Reclaim Potential',
      Math.max(1, modifier(abilityScore(c, 'con'))),
      'long',
      'free',
    );
  if (hasPower('echoStrike'))
    add(
      'unleash-incarnation',
      'Unleash Incarnation',
      Math.max(1, modifier(abilityScore(c, 'con'))),
      'long',
      'free',
      'Dodatkowy atak wręcz z pozycji echa w akcji Atak.',
    );
  for (const [lv, spell] of [
    [11, 6],
    [13, 7],
    [15, 8],
    [17, 9],
  ])
    if (level('warlock') >= lv)
      add(
        `arcanum-${spell}`,
        `Mystic Arcanum ${spell}`,
        1,
        'long',
        'action',
        'Wybrane zaklęcie rozlicz ręcznie.',
      );
  for (const s of ancestrySpells(p).filter((s) => s.daily))
    add(
      `ancestry:${s.id}`,
      `Pochodzenie · ${s.id}`,
      1,
      'long',
      'free',
      'Jedno rzucenie na long rest, bez slotu, na określonym kręgu.',
    );
  for (const { b, id, level } of unlocked(p))
    if (b.effect === 'pool')
      add(
        id,
        b.name,
        b.scale === 'level' ? level : b.scale === 'proficiency' ? proficiency(c) : b.value,
        b.recharge,
        b.cost,
        b.note,
      );
  const wis = Math.max(1, modifier(abilityScore(c, 'wis')));
  if (hasPower('spellThief'))
    add('spellThief', 'Spell Thief', 1, 'long', 'reaction', 'Przechwycenie zaklęcia.');
  if (hasPower('wholeBody'))
    add('wholeness', 'Wholeness of Body', 1, 'long', 'action', 'Leczenie 3 × poziom mnicha.');
  if (hasPower('vision'))
    add(
      'vision',
      'Visions of the Past',
      1,
      'short',
      'free',
      'Skupienie na historii miejsca lub przedmiotu.',
    );
  if (hasPower('flare'))
    add(
      'warding-flare',
      'Warding Flare',
      wis,
      'long',
      'reaction',
      'Włącz reakcję w mocach domeny.',
    );
  if (hasPower('priest'))
    add('war-priest', 'War Priest', wis, 'long', 'bonus', 'Dodatkowy atak bronią po akcji Atak.');
  if (hasPower('wrath'))
    add('storm-wrath', 'Wrath of the Storm', wis, 'long', 'reaction', 'Reakcja 2k8 · obrona DEX.');
  for (const x of domain) {
    if (
      [
        'tides',
        'fiend-luck',
        'fey-presence',
        'entropic',
        'mistEscape',
        'delirium',
        'hell',
        'vessel',
        'wish',
      ].includes(x.pool)
    )
      add(
        x.pool,
        x.name,
        1,
        ['tides', 'hell', 'vessel', 'wish'].includes(x.pool) ? 'long' : 'short',
        ['mistEscape', 'entropic'].includes(x.pool)
          ? 'reaction'
          : ['tides', 'fiend-luck', 'hell'].includes(x.pool)
            ? 'free'
            : 'action',
        x.hint,
      );
  }
  for (const x of domain) {
    if (['transpose', 'panacea', 'thirdEye', 'shapeSelf'].includes(x.pool))
      add(
        x.pool,
        x.name,
        1,
        ['thirdEye', 'shapeSelf'].includes(x.pool) ? 'short' : 'long',
        'action',
        x.hint,
      );
  }
  if (domain.some((x) => x.id === 'falseSelf'))
    add(
      'illusory-self',
      'Illusory Self',
      1,
      'short',
      'reaction',
      'Reakcja automatyczna po włączeniu w panelu mocy.',
    );
  return output;
}
function attackBudget(p: Progression, pactWeapon: boolean) {
  let count = powerList(p).some((x) => x.id === 'extraStrike') ? 2 : 1;
  for (const { classId, level } of p.classes) {
    if (level < 5) continue;
    if (classId === 'fighter') count = Math.max(count, level >= 20 ? 4 : level >= 11 ? 3 : 2);
    if (
      ['barbarian', 'monk', 'paladin', 'ranger'].includes(classId) ||
      (classId === 'warlock' && pactWeapon && p.choices.invocations?.includes('Thirsting Blade'))
    )
      count = Math.max(count, 2);
  }
  return count;
}
export function weaponAttackBudget(c: Character, pactWeapon = false) {
  if (c.wildShape || c.progression?.automatic === false) return c.attacksPerAction;
  return c.progression ? attackBudget(c.progression, pactWeapon) : 1;
}
export function applyProgression(c: Character) {
  const p = c.progression;
  if (!p) return;
  if (powerList(p).some((x) => x.id === 'valorTraining')) {
    c.proficiencies.armor = [...new Set([...c.proficiencies.armor, 'Medium', 'Shields'])];
    c.proficiencies.weapons = [...new Set([...c.proficiencies.weapons, 'Martial'])];
  }
  const speedBonus = p.feats.includes('mobile') ? 10 : 0;
  c.speed = Math.max(0, c.speed - p.speedBonus + speedBonus);
  p.speedBonus = speedBonus;
  c.level = p.classes.reduce((n, cl) => n + cl.level, 0);
  c.className = p.classes
    .map(
      (cl) =>
        `${designFor(p, 'class', cl.classId)?.name ?? classes.find((i) => i.id === cl.classId)!.name} ${cl.level}`,
    )
    .join(' / ')
    .slice(0, 60);
  c.subclass = p.classes
    .map(
      (cl) =>
        designFor(p, 'subclass', cl.classId)?.name ??
        classes.find((i) => i.id === cl.classId)?.subclasses.find((s) => s.id === cl.subclassId)
          ?.name,
    )
    .filter(Boolean)
    .join(' / ')
    .slice(0, 60);
  const race = races.find((r) => r.id === p.raceId) ?? blankRace;
  const design = designFor(p, 'race', p.raceId);
  if (design?.size) c.size = design.size;
  if (design?.creature) c.creatureType = design.creature;
  c.ancestry =
    designFor(p, 'race', p.raceId)?.name ??
    race.name +
      (p.subraceId
        ? ' · ' + (race.subraces.find((s) => s.id === p.subraceId)?.name ?? p.subraceId)
        : '');
  c.resources = buildResources(c);
  const slots = slotMaximums(p);
  c.slots = c.slots.map((old, i) => ({
    max: slots[i] ?? 0,
    remaining: Math.max(0, (slots[i] ?? 0) - (old.max - old.remaining)),
  }));
  const pact = pactMaximum(classLevel(c, 'warlock'));
  c.pactSlots = {
    ...pact,
    remaining: Math.max(0, pact.max - (c.pactSlots.max - c.pactSlots.remaining)),
  };
  c.hitDice = p.classes.map((cl) => {
    const old = c.hitDice.find((d) => d.classId === cl.classId);
    return {
      classId: cl.classId,
      sides: designDie(p, cl.classId, classes.find((i) => i.id === cl.classId)!.die),
      max: cl.level,
      remaining: Math.max(0, cl.level - (old ? old.max - old.remaining : 0)),
    };
  });
  c.attacksPerAction = attackBudget(p, true);
  c.modifiers = c.modifiers.filter((m) => !m.id.startsWith('progression-'));
  if (p.feats.includes('alert'))
    c.modifiers.push({
      id: 'progression-alert',
      label: 'Alert',
      target: 'initiative',
      value: 5,
      enabled: true,
      note: '',
    });
  // The initiative modifier stays in the named-bonus system, avoiding a second +5.
  const wizard = classLevel(c, 'wizard');
  c.ritualCasting = wizard
    ? 'book'
    : p.classes.some((cl) => ['bard', 'cleric', 'druid'].includes(cl.classId))
      ? 'prepared'
      : c.ritualCasting;
}
