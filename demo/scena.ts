import { progressionSchema } from '../src/shared/progression-schema';
import { itemCatalog } from '../src/shared/item-catalog';
import { magicItemCatalog } from '../src/shared/magic-item-catalog';
import { featureLibrary } from '../src/shared/character-extras';
import { buildResources, applyProgression } from '../src/shared/rule-packs';
import { generatedFeatures } from '../src/shared/character-build';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createCampaign } from '../src/server/campaign';
import { campaignSchema, type Campaign } from '../src/shared/model';
import {
  starterCharacters,
  blankCharacter,
  spellLibrary,
  type Character,
} from '../src/shared/characters';
import { inventoryItemSchema } from '../src/shared/character-extras';
import { syncEffectState } from '../src/server/effect-state';
import { animateDead } from '../src/server/undead';

export async function buildDemo(directory: string, arena = false) {
  const state: Campaign = createCampaign();
  const maps = path.join(directory, 'maps');
  await mkdir(maps, { recursive: true });
  for (const [file, name, size] of [
    ['Krypta', 'Krypta pod jesionami', 48],
    ['Most', 'Szmaragdowy most', 64],
    ['Port', 'Nabrzeże przemytników', 32],
  ] as const) {
    const png = await readFile(path.resolve('demo/maps', file + '.png'));
    const filename = createHash('sha256').update(png).digest('hex') + '.png';
    const data = {
      mapUrl: '/assets/maps/' + filename,
      width: png.readUInt32BE(16),
      height: png.readUInt32BE(20),
      grid: { size, offsetX: 0, offsetY: 0 },
    };
    await writeFile(path.join(maps, filename), png);
    state.compendium.push({
      id: randomUUID(),
      name,
      ownerId: 'dm',
      kind: 'map',
      shared: false,
      tags: [],
      data,
    });
    if (file === 'Krypta') Object.assign(state.scene, data, { name });
  }
  state.characters = [];
  state.scene.tokens = [];
  state.identities.find((p) => p.id === 'borin')!.name = 'Drużyna Miry';
  state.identities.find((p) => p.id === 'lira')!.name = 'Drużyna Iskry';
  function place(c: Character, x: number, y: number, initials: string, color: string) {
    state.characters.push(c);
    state.scene.tokens.push({
      id: c.id,
      name: c.name,
      subtitle: c.className,
      kind: c.ownerId === 'dm' ? 'creature' : 'hero',
      ownerId: c.ownerId,
      initials,
      color,
      visible: true,
      revision: 0,
      x: 48 * x + 24,
      y: 48 * y + 24,
    });
    return c;
  }
  function mage(id: string, owner: string, name: string, spells: string[], hp: number) {
    const b = starterCharacters()[1];
    Object.assign(b, {
      id,
      ownerId: owner,
      name,
      level: 7,
      experience: 23000,
      ancestry: 'Człowiek',
      className: 'Wizard',
      hp: { max: hp, current: hp, temp: 0 },
      componentMode: 'pouch',
    });
    b.abilities.int = 18;
    b.slots = [4, 3, 3, 1, 0, 0, 0, 0, 0].map((max) => ({ max, remaining: max }));
    b.spells = spells.map((id) => ({
      ...structuredClone(spellLibrary.find((s) => s.id === id)!),
      prepared: true,
    }));
    b.pinned = spells.map((id) => 'spell:' + id);
    b.inventory = spellLibrary
      .find((s) => s.id === 'find-familiar')!
      .materials.map((m) =>
        inventoryItemSchema.parse({
          name: m.label,
          id: randomUUID(),
          location: 'components',
          quantity: m.consumed ? 3 : 1,
          componentKey: m.key,
          unitValueGP: m.costGP,
        }),
      );
    return b;
  }
  const mira = place(
    mage(
      'borin',
      'borin',
      'Mira',
      ['animate-dead', 'find-familiar', 'haste', 'fire-bolt', 'mage-armor'],
      43,
    ),
    10,
    10,
    'Mi',
    '#e2b2ff',
  );
  mira.subclass = 'Necromancy';
  mira.notes =
    'Poza walką wybierz Animate Dead z 4. kręgu i trzy ciała. Zaznacz kości lub zwłoki. Szkielet S1 już działa pod Twoją kontrolą.';
  const fairy = place(
    mage(
      'lira',
      'lira',
      'Iskra',
      ['fly', 'enlarge-reduce', 'haste', 'fire-bolt', 'find-familiar'],
      37,
    ),
    14,
    9,
    'Is',
    '#7ce4d5',
  );
  fairy.ancestry = 'Wróżka';
  fairy.size = 'small';
  fairy.creatureType = 'fey';
  fairy.notes =
    'Wybierz pionek i kliknij Lot, aby zadeklarować naturalny lot. Wypróbuj zmianę rozmiaru oraz Enlarge/Reduce.';
  state.scene.tokens[1].naturalFlight = true;
  const ally = place(
    mage(
      'orion',
      'borin',
      'Orion',
      ['haste', 'fly', 'enlarge-reduce', 'spike-growth', 'fire-bolt'],
      46,
    ),
    9,
    13,
    'Or',
    '#ecc17b',
  );
  ally.notes = 'Rzuć Haste na Mirę, potem Fly. Sprawdź zmianę koncentracji i oznaczenia na mapie.';
  for (const [i, [x, y]] of (
    [
      [10, 8],
      [12, 10],
      [10, 12],
      [8, 10],
    ] as const
  ).entries()) {
    const corpse = place(
      blankCharacter('body-' + i, 'dm', 'Ciało ' + (i + 1)),
      x,
      y,
      '†',
      '#aaa99c',
    );
    corpse.className = 'Humanoid · zwłoki';
    corpse.hp = { max: 10, current: 0, temp: 0 };
    corpse.lifeState = 'dead';
  }
  animateDead(state, mira, ['body-3'], 'skeleton', false, 3);
  for (const [id, name, x, y, hp, ac, speed, type] of [
    ['wolf', 'Wilk', 18, 7, 11, 13, 40, 'beast'],
    ['goblin', 'Goblin', 20, 10, 7, 15, 30, 'humanoid'],
    ['guard', 'Strażnik krypty', 21, 13, 25, 14, 25, 'undead'],
  ] as const) {
    const m = blankCharacter(id, 'dm', name);
    m.creatureType = type;
    m.className = 'Przeciwnik';
    m.hp = { max: hp, current: hp, temp: 0 };
    m.speed = speed;
    m.armor = { base: ac, addDex: false, dexCap: null, shield: 0, bonus: 0, label: 'Pancerz' };
    m.weapons = [
      {
        ...starterCharacters()[1].weapons[0],
        id: 'strike',
        name: id === 'wolf' ? 'Ugryzienie' : id === 'goblin' ? 'Sztylet' : 'Miecz',
        ability: 'str',
        equipped: true,
        proficient: true,
        range: '5 stóp',
        damage: { count: 1, sides: '6', bonus: 1, type: 'Kłute' },
      },
    ];
    m.pinned = ['weapon:strike'];
    place(m, x, y, name.slice(0, 2), '#ff987e');
  }
  if (arena) {
    const heroes = [
      [
        'dao',
        'Darian',
        'warlock',
        'genie',
        ['eldritch-blast', 'hex', 'fly'],
        {
          genieKind: ['dao'],
          invocations: ['Agonizing Blast', 'Repelling Blast', 'Grasp of Hadar'],
        },
        ['crusher'],
      ],
      [
        'sora',
        'Sora',
        'sorcerer',
        'draconic-bloodline',
        ['fire-bolt', 'fireball', 'haste', 'hold-person', 'scorching-ray'],
        { metamagic: ['Quickened Spell', 'Twinned Spell'] },
        [],
      ],
      [
        'ivar',
        'Ivar',
        'fighter',
        'battle-master',
        [],
        { maneuvers: ['Trip Attack', 'Precision Attack', 'Disarming Attack'] },
        ['shield-master'],
      ],
      ['lin', 'Lin', 'monk', 'open-hand', [], {}, ['lucky']],
    ] as const;
    for (const [
      index,
      [id, name, classId, subclassId, spells, choices, feats],
    ] of heroes.entries()) {
      const hero = mage(id, 'borin', name, [...spells], classId === 'fighter' ? 54 : 42);
      hero.progression = progressionSchema.parse({
        raceId: 'human',
        subraceId: 'standard',
        classes: [{ classId, level: 5, subclassId }],
        choices,
        feats,
      });
      hero.abilities.cha = 18;
      hero.spellAbility = 'cha';
      hero.experience = 6500;
      if (classId === 'fighter') {
        hero.abilities.str = 18;
        hero.armor.shield = 2;
        hero.proficiencies.weapons = ['Simple', 'Martial'];
        hero.weapons = [
          {
            id: 'sword',
            name: 'Długi miecz',
            range: '5 stóp',
            ability: 'str',
            proficient: true,
            equipped: true,
            attackBonus: 0,
            damage: { count: 1, sides: '8', bonus: 0, type: 'Sieczne' },
          },
        ];
        hero.inventory.push(
          inventoryItemSchema.parse({
            id: 'axes',
            name: 'Siekierka',
            quantity: 4,
            location: 'equipment',
            tags: ['improvised', 'handaxe'],
          }),
        );
      }
      if (classId === 'monk') {
        hero.abilities.dex = 18;
        hero.abilities.wis = 16;
        hero.weapons[0].ability = 'dex';
      }
      applyProgression(hero);
      generatedFeatures(hero);
      place(hero, 13 + index, 14, name.slice(0, 2), '#87c6ff');
    }
    for (let i = 0; i < 6; i++) {
      const z = blankCharacter('zombie-' + i, 'dm', 'Zombie ' + (i + 1));
      z.creatureType = 'undead';
      z.className = 'Nieumarły';
      z.speed = 20;
      z.hp = { max: 22, current: 22, temp: 0 };
      z.armor.base = 8;
      z.armor.addDex = false;
      z.weapons = [
        {
          id: 'slam',
          name: 'Uderzenie',
          range: '5 stóp',
          ability: 'str',
          proficient: true,
          equipped: true,
          attackBonus: 0,
          damage: { count: 1, sides: '6', bonus: 0, type: 'Obuchowe' },
        },
      ];
      place(z, 17 + (i % 3), 14 + Math.floor(i / 3), 'Z' + (i + 1), '#d29a76');
    }
    for (const wizard of [mira, fairy, ally]) {
      wizard.progression = progressionSchema.parse({
        raceId: wizard === fairy ? 'fairy' : 'human',
        classes: [{ classId: 'wizard', level: 7, subclassId: wizard === mira ? 'necromancy' : '' }],
      });
      wizard.resources = buildResources(wizard);
    }
    const scout = starterCharacters()[0];
    Object.assign(scout, {
      id: 'nela',
      ownerId: 'borin',
      name: 'Nela',
      pinned: ['weapon:dagger-a', 'weapon:dagger-b'],
    });
    scout.progression = progressionSchema.parse({
      raceId: 'half-elf',
      classes: [{ classId: 'rogue', level: 3, subclassId: 'thief' }],
    });
    scout.weapons = ['a', 'b'].map((side, i) => ({
      id: 'dagger-' + side,
      name: i ? 'Sztylet · lewy' : 'Sztylet · prawy',
      baseType: 'dagger',
      tags: ['two-weapon'],
      ability: 'finesse',
      equipped: true,
      proficient: true,
      range: '5 stóp',
      attackBonus: 0,
      damage: { count: 1, sides: '4', bonus: 0, type: 'Kłute' },
    }));
    place(scout, 17, 13, 'Ne', '#b18bea');
    const curse = structuredClone(spellLibrary.find((s) => s.id === 'sacred-flame')!);
    Object.assign(curse, {
      id: 'ash-touch',
      name: 'Popiół · czar testowy',
      school: 'Necromancy',
      description: 'Test amuletu. Rzut obronny na Zręczność, przy porażce obrażenia nekrotyczne.',
    });
    curse.dice.type = 'Nekrotyczne';
    mira.spells.push(curse);
    mira.pinned.unshift('spell:ash-touch');
    fairy.features.push(structuredClone(featureLibrary.find((f) => f.id === 'fey-ancestry')!));
    const potion = itemCatalog.find((e) => e.item.id === 'healing')!.item;
    for (const hero of [mira, state.characters.find((c) => c.id === 'lin')!]) {
      hero.inventory.push({
        ...structuredClone(potion),
        id: randomUUID(),
        quantity: 3,
        quickAccess: true,
      });
    }
    mira.inventory.push(
      {
        ...structuredClone(magicItemCatalog.find((i) => i.id === 'wand-fireballs')!),
        id: randomUUID(),
        location: 'equipment',
        equipped: true,
        attuned: true,
        quickAccess: true,
      },
      inventoryItemSchema.parse({
        id: randomUUID(),
        name: 'Amulet nekromancji',
        slot: 'neck',
        category: 'magic',
        location: 'equipment',
        quantity: 1,
        equipped: true,
        bonuses: [
          {
            id: randomUUID(),
            target: 'spellDC',
            label: 'Nekromancja',
            value: 1,
            enabled: true,
            requiresTags: ['school-necromancy'],
          },
        ],
      }),
    );
    state.scene.tokens.find((t) => t.id === 'lira')!.altitude = 30;
  }
  syncEffectState(state);
  return campaignSchema.parse(state);
}
