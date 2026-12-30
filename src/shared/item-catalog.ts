import { addCallings } from './calling-items.js';
import { addWards } from './ward-items.js';
import { addTravel } from './travel-items.js';
import { weaponRelics } from './weapon-relics.js';
import { mixtures } from './doses.js';
import { chargedItems } from './charged-items.js';
import { assembleItem, unpackItem } from './item-blueprint.js';
import { damageNames, damageTypes } from './progression-schema.js';
import { featureSchema, inventoryItemSchema, type InventoryItem } from './character-extras.js';
import { weaponSchema, type Weapon } from './characters.js';
import { magicItemCatalog } from './magic-item-catalog.js';
export type CatalogItem = {
  item: InventoryItem;
  weapon?: Weapon;
  armor?: {
    base: number;
    addDex: boolean;
    dexCap: number | null;
    category: 'light' | 'medium' | 'heavy';
  };
};
const item = (
  id: string,
  name: string,
  category: InventoryItem['category'],
  weight: number,
  price: number,
  extra: Partial<InventoryItem> = {},
): CatalogItem => ({
  item: inventoryItemSchema.parse({
    id,
    name,
    category,
    weight,
    unitValueGP: price,
    location: category === 'component' ? 'components' : 'backpack',
    quantity: 1,
    ...extra,
  }),
});
export const itemCatalog: CatalogItem[] = [
  item('waterskin', 'Bukłak', 'gear', 1, 0.2, { reservoir: { capacity: 4, full: true } }),
  item('water-bucket', 'Wiadro', 'gear', 2, 0.05, { reservoir: { capacity: 24, full: false } }),
  item('water-jug', 'Dzban', 'gear', 4, 0.02, { reservoir: { capacity: 8, full: false } }),
  item('water-barrel', 'Beczka', 'gear', 70, 2, { reservoir: { capacity: 320, full: false } }),
  ...magicItemCatalog.map((item) => ({ item })),
  ...(
    [
      ['club', 'Maczuga', 1, 4, 'Obuchowe', 'str', 2, 0.1],
      ['dagger', 'Sztylet', 1, 4, 'Kłute', 'finesse', 1, 2],
      ['greatclub', 'Wielka maczuga', 1, 8, 'Obuchowe', 'str', 10, 0.2],
      ['handaxe', 'Toporek', 1, 6, 'Cięte', 'str', 2, 5],
      ['javelin', 'Oszczep', 1, 6, 'Kłute', 'str', 2, 0.5],
      ['light-hammer', 'Lekki młot', 1, 4, 'Obuchowe', 'str', 2, 2],
      ['mace', 'Buzdygan', 1, 6, 'Obuchowe', 'str', 4, 5],
      ['quarterstaff', 'Kostur', 1, 6, 'Obuchowe', 'str', 4, 0.2],
      ['sickle', 'Sierp', 1, 4, 'Cięte', 'str', 2, 1],
      ['spear', 'Włócznia', 1, 6, 'Kłute', 'str', 3, 1],
      ['battleaxe', 'Topór bojowy', 1, 8, 'Cięte', 'str', 4, 10],
      ['flail', 'Kiścień', 1, 8, 'Obuchowe', 'str', 2, 10],
      ['glaive', 'Glewia', 1, 10, 'Cięte', 'str', 6, 20],
      ['greataxe', 'Wielki topór', 1, 12, 'Cięte', 'str', 7, 30],
      ['greatsword', 'Wielki miecz', 2, 6, 'Cięte', 'str', 6, 50],
      ['halberd', 'Halabarda', 1, 10, 'Cięte', 'str', 6, 20],
      ['lance', 'Lanca', 1, 12, 'Kłute', 'str', 6, 10],
      ['longsword', 'Długi miecz', 1, 8, 'Cięte', 'str', 3, 15],
      ['maul', 'Młot dwuręczny', 2, 6, 'Obuchowe', 'str', 10, 10],
      ['morningstar', 'Morgenstern', 1, 8, 'Kłute', 'str', 4, 15],
      ['pike', 'Pika', 1, 10, 'Kłute', 'str', 18, 5],
      ['rapier', 'Rapier', 1, 8, 'Kłute', 'finesse', 2, 25],
      ['scimitar', 'Sejmitar', 1, 6, 'Cięte', 'finesse', 3, 25],
      ['shortsword', 'Krótki miecz', 1, 6, 'Kłute', 'finesse', 2, 10],
      ['trident', 'Trójząb', 1, 6, 'Kłute', 'str', 4, 5],
      ['war-pick', 'Nadziak', 1, 8, 'Kłute', 'str', 2, 5],
      ['warhammer', 'Młot bojowy', 1, 8, 'Obuchowe', 'str', 2, 15],
      ['whip', 'Bicz', 1, 4, 'Cięte', 'finesse', 3, 2],
      ['shortbow', 'Krótki łuk', 1, 6, 'Kłute', 'dex', 2, 25],
      ['longbow', 'Długi łuk', 1, 8, 'Kłute', 'dex', 2, 50],
      ['light-crossbow', 'Lekka kusza', 1, 8, 'Kłute', 'dex', 5, 25],
      ['heavy-crossbow', 'Ciężka kusza', 1, 10, 'Kłute', 'dex', 18, 50],
      ['hand-crossbow', 'Kusza ręczna', 1, 6, 'Kłute', 'dex', 3, 75],
      ['sling', 'Proca', 1, 4, 'Obuchowe', 'dex', 0, 0.1],
      ['dart', 'Rzutka', 1, 4, 'Kłute', 'finesse', 0.25, 0.05],
    ] as const
  ).map(([id, name, count, sides, type, ability, weight, price]) => {
    const ranged = [
        'shortbow',
        'longbow',
        'light-crossbow',
        'heavy-crossbow',
        'hand-crossbow',
        'sling',
      ].includes(id),
      ammo = id.includes('crossbow') ? 'bolts' : id.includes('bow') ? 'arrows' : 'bullets';
    const range =
      id === 'longbow'
        ? '150/600'
        : id === 'shortbow' || id === 'light-crossbow'
          ? '80/320'
          : id === 'heavy-crossbow'
            ? '100/400'
            : id === 'hand-crossbow'
              ? '30/120'
              : id === 'sling'
                ? '30/120'
                : ['glaive', 'halberd', 'pike', 'whip', 'lance'].includes(id)
                  ? '10'
                  : '5';
    return {
      ...item(id, name, 'weapon', weight, price, {
        description:
          'SRD 5.1. Właściwości versatile, loading, thrown, heavy i warunki ataku potwierdza DM.',
      }),
      weapon: weaponSchema.parse({
        baseType: id,
        id,
        name,
        ability,
        proficient: true,
        equipped: true,
        attackBonus: 0,
        ranged,
        heavy: [
          'glaive',
          'greataxe',
          'greatsword',
          'halberd',
          'maul',
          'pike',
          'longbow',
          'heavy-crossbow',
        ].includes(id),
        damage: { count, sides: String(sides), bonus: 0, type },
        range: range + ' stóp',
        ...(ranged ? { ammunition: ammo } : {}),
      }),
    };
  }),
  ...(
    [
      ['padded', 'Przeszywanica', 11, true, null, 'light', 8, 5],
      ['leather', 'Skórzany pancerz', 11, true, null, 'light', 10, 10],
      ['studded', 'Ćwiekowana skóra', 12, true, null, 'light', 13, 45],
      ['hide', 'Skóry', 12, true, 2, 'medium', 12, 10],
      ['chain-shirt', 'Koszulka kolcza', 13, true, 2, 'medium', 20, 50],
      ['scale-mail', 'Pancerz łuskowy', 14, true, 2, 'medium', 45, 50],
      ['breastplate', 'Napierśnik', 14, true, 2, 'medium', 20, 400],
      ['half-plate', 'Półpłytowy', 15, true, 2, 'medium', 40, 750],
      ['ring-mail', 'Kolczuga pierścieniowa', 14, false, null, 'heavy', 40, 30],
      ['chain-mail', 'Kolczuga', 16, false, null, 'heavy', 55, 75],
      ['splint', 'Pancerz pasmowy', 17, false, null, 'heavy', 60, 200],
      ['plate', 'Płytowy pancerz', 18, false, null, 'heavy', 65, 1500],
    ] as const
  ).map(([id, name, base, addDex, dexCap, category, weight, price]) => ({
    ...item(id, name, 'armor', weight, price, {
      tags: [
        ...([
          'padded',
          'scale-mail',
          'half-plate',
          'ring-mail',
          'chain-mail',
          'splint',
          'plate',
        ].includes(id)
          ? ['stealth-disadvantage']
          : []),
        ...(id === 'chain-mail'
          ? ['strength-13']
          : ['splint', 'plate'].includes(id)
            ? ['strength-15']
            : []),
        ...([
          'chain-shirt',
          'scale-mail',
          'breastplate',
          'half-plate',
          'ring-mail',
          'chain-mail',
          'splint',
          'plate',
        ].includes(id)
          ? ['metal-armor']
          : []),
      ],
    }),
    armor: { base, addDex, dexCap, category },
  })),
  item('shield', 'Tarcza', 'armor', 6, 10, {
    description: '+2 KP po wyposażeniu; podstawę pancerza wybierz osobno.',
    bonuses: [{ id: 'shield', label: 'Tarcza', target: 'ac', value: 2, enabled: true, note: '' }],
  }),
  ...(
    [
      ['healing', 'Mikstura leczenia', '2d4+2', 0.5, 50],
      ['greater-healing', 'Większa mikstura leczenia', '4d4+4', 0.5, 100],
      ['superior-healing', 'Wybitna mikstura leczenia', '8d4+8', 0.5, 500],
      ['supreme-healing', 'Najpotężniejsza mikstura leczenia', '10d4+20', 0.5, 1000],
    ] as const
  ).map(([id, name, expression, weight, price]) =>
    item(id, name, 'potion', weight, price, {
      consumable: { kind: 'healing', expression, cost: 'action' },
      tags: ['consumable', 'healing'],
      description:
        'Wypicie za akcję według zasad 2014. Cena poza zwykłą Potion of Healing jest wartością umowną do zmiany przez DM-a.',
    }),
  ),
  ...(['arrows', 'bolts', 'bullets'] as const).map((kind, i) =>
    item(
      kind,
      ['Strzała', 'Bełt', 'Pocisk do procy'][i],
      'ammunition',
      kind === 'bullets' ? 0.075 : 0.05,
      kind === 'bullets' ? 0.002 : 0.05,
      { quantity: 20, ammo: { kind, attackBonus: 0, magical: false } },
    ),
  ),
  item('arrow-plus-one', 'Strzała +1', 'ammunition', 0.05, 0, {
    ammo: { kind: 'arrows', attackBonus: 1, magical: true },
    bonuses: [],
    description: 'Magiczna amunicja +1. Dodatek do obrażeń ustawiono we właściwościach amunicji.',
    tags: ['magic', 'ammunition'],
  }),
  item('fire-arrow', 'Ognista strzała (własna)', 'ammunition', 0.05, 0, {
    ammo: {
      kind: 'arrows',
      attackBonus: 0,
      magical: true,
      extraDamage: { count: 1, sides: '6', bonus: 0, type: 'Ogień' },
    },
    tags: ['homebrew', 'fire'],
  }),
  item('familiar-incense', 'Węgiel, kadzidło i zioła', 'component', 1, 10, {
    componentKey: 'familiar-incense',
    description: 'Zestaw za 10 gp zużywany przy Find Familiar.',
  }),
  item('brass-brazier', 'Mosiężne palenisko', 'component', 5, 1, {
    componentKey: 'brass-brazier',
    description:
      'Palenisko do spalenia składników Find Familiar. Cena i masa umowne; skoryguj z DM-em.',
  }),
  ...(
    [
      ['backpack', 'Plecak', 5, 2],
      ['bedroll', 'Posłanie', 7, 1],
      ['rope', 'Lina konopna 50 stóp', 10, 1],
      ['torch', 'Pochodnia', 1, 0.01],
      ['rations', 'Racje na dzień', 2, 0.5],

      ['component-pouch', 'Component pouch', 2, 25],
      ['spellbook', 'Księga zaklęć', 3, 50],
      ['healers-kit', 'Zestaw uzdrowiciela', 3, 5],
      ['thieves-tools', 'Narzędzia złodziejskie', 1, 25],
    ] as const
  ).map(([id, name, weight, price]) => item(id, name, 'gear', weight, price)),
];

// Enhancement is scoped to this weapon, not a global attack/damage modifier.
const mundaneTemplates = [...itemCatalog].filter((entry) => !entry.item.tags?.includes('magic'));
for (const entry of mundaneTemplates) {
  if (!entry.weapon && !entry.armor) continue;
  for (const bonus of [1, 2, 3]) {
    const id = `${entry.item.id}-plus-${bonus}`,
      name = `${entry.item.name} +${bonus}`;
    const armor = entry.armor ? { ...entry.armor, base: entry.armor.base + bonus } : undefined;
    itemCatalog.push({
      item: inventoryItemSchema.parse({
        ...entry.item,
        id,
        name,
        magicItemId: id,
        unitValueGP: 0,
        slot: armor ? 'body' : 'main-hand',
        armorProfile: armor,
        tags: [
          ...new Set([
            ...(entry.item.tags ?? []),
            'magic',
            'srd-2014',
            entry.weapon ? 'weapon' : 'armor',
          ]),
        ],
        description: `Magiczne wzmocnienie +${bonus}. Cena i dostępność: decyzja DM-a. ${entry.item.description}`,
      }),
      ...(armor ? { armor } : {}),
      ...(entry.weapon
        ? {
            weapon: weaponSchema.parse({
              ...entry.weapon,
              id,
              name,
              magical: true,
              attackBonus: entry.weapon.attackBonus + bonus,
              damage: { ...entry.weapon.damage, bonus: entry.weapon.damage.bonus + bonus },
            }),
          }
        : {}),
    });
  }
}

const passive = (id: string, name: string, values: Partial<InventoryItem['features'][number]>) =>
  featureSchema.parse({ name, id, description: name, enabled: true, source: 'item', ...values });
for (const { item: base, armor } of mundaneTemplates) {
  if (!armor || base.magicItemId) continue;
  const addArmor = (
    id: string,
    name: string,
    feature: InventoryItem['features'][number],
    requiresAttunement: boolean,
  ) => {
    itemCatalog.push({
      armor,
      item: inventoryItemSchema.parse({
        ...base,
        id: id + '-' + base.id,
        name: base.name + ' · ' + name,
        slot: 'body',
        magicItemId: id,
        tier: requiresAttunement ? 'rare' : 'uncommon',
        unitValueGP: 0,
        requiresAttunement,
        features: [feature],
        tags: [...(base.tags ?? []), 'magic', 'srd-2014', id],
      }),
    });
  };
  if (armor.category !== 'light' && base.id !== 'hide')
    addArmor(
      'adamantine',
      'Adamant',
      passive('adamantine', 'Ochrona przed krytykiem', { criticalProtection: true }),
      false,
    );
  for (const t of damageTypes.filter((t) => !['piercing', 'bludgeoning', 'slashing'].includes(t)))
    addArmor(
      'resistance-' + t,
      'Odporność · ' + damageNames[t],
      passive('resist-' + t, 'Odporność · ' + damageNames[t], { damageResistances: [t] }),
      true,
    );
}
itemCatalog.push(
  item('mantle-spell-resistance', 'Mantle of Spell Resistance', 'magic', 1, 0, {
    slot: 'cloak',
    requiresAttunement: true,
    tier: 'rare',
    features: [passive('magic-resistance', 'Przewaga na magię', { magicResistance: true })],
    tags: ['magic', 'srd-2014', 'cloak'],
  }),
  item('periapt-proof-poison', 'Periapt of Proof against Poison', 'magic', 1, 0, {
    slot: 'neck',
    tier: 'rare',
    features: [
      passive('immune-poison', 'Niewrażliwość na truciznę', { damageImmunities: ['poison'] }),
      passive('immune-poisoned', 'Ochrona przed zatruciem', { immuneConditions: ['poisoned'] }),
    ],
    tags: ['magic', 'srd-2014', 'neck'],
  }),
);
for (const kind of ['arrows', 'bolts', 'bullets'] as const)
  for (const n of [1, 2, 3]) {
    if (n === 1 && kind === 'arrows') continue;
    const base = itemCatalog.find((e) => e.item.id === kind)!.item;
    itemCatalog.push({
      item: {
        ...base,
        id: kind + '-plus-' + n,
        name: base.name + ' +' + n,
        quantity: 1,
        unitValueGP: 0,
        ammo: { kind, attackBonus: n, magical: true },
        tags: ['magic', 'srd-2014'],
      },
    });
  }
for (const type of damageTypes.filter(
  (t) => !['piercing', 'bludgeoning', 'slashing'].includes(t),
)) {
  itemCatalog.push(
    item(
      'potion-resistance-' + type,
      'Mikstura odporności · ' + damageNames[type],
      'potion',
      0.5,
      0,
      {
        tier: 'uncommon',
        tags: ['magic', 'srd-2014'],
        consumable: {
          kind: 'resistance',
          resistance: type,
          rounds: 600,
          expression: '1d4',
          cost: 'action',
        },
      },
    ),
  );
}
const relicPower = (form: string, minutes: number, recharge: 'long' | 'short' | 'dawn') => ({
  form,
  minutes,
  recharge,
  max: 1,
  remaining: 1,
  cost: 'action' as const,
  mode: 'after-owner' as const,
});
itemCatalog.push(
  item('wolf-figurine', 'Figurka wilka', 'magic', 1, 0, {
    slot: 'other',
    tier: 'rare',
    calling: relicPower('wolf', 10, 'dawn'),
    description: 'Przywołaj wilka na 10 minut. Odnawia się o świcie.',
    tags: ['magic', 'custom'],
  }),
  item('eagle-cloak', 'Płaszcz orła', 'magic', 1, 0, {
    slot: 'cloak',
    requiresAttunement: true,
    tier: 'rare',
    transformation: relicPower('giant-eagle', 10, 'long'),
    description: 'Przyjmij postać wielkiego orła na 10 minut.',
    tags: ['magic', 'custom'],
  }),
  item('winter-fang', 'Kieł zimy', 'magic', 1, 0, {
    slot: 'neck',
    requiresAttunement: true,
    tier: 'rare',
    curse: { target: 'vulnerability', damage: 'fire', value: 1, note: 'Ogień parzy podwójnie.' },
    features: [passive('winter', 'Odporność na zimno', { damageResistances: ['cold'] })],
    calling: relicPower('wolf', 1, 'short'),
    transformation: { ...relicPower('brown-bear', 1, 'long'), cost: 'bonus' },
    description: 'Odporność na zimno. Po dostrojeniu i wyposażeniu wiąże właściciela klątwą.',
    tags: ['magic', 'custom'],
  }),
);
for (const protectedType of ['piercing', 'bludgeoning', 'slashing'] as const) {
  const [damage, secondDamage] = (['piercing', 'bludgeoning', 'slashing'] as const).filter(
    (t) => t !== protectedType,
  );
  const plate = itemCatalog.find((x) => x.item.id === 'plate')!;
  itemCatalog.push({
    armor: plate.armor,
    item: inventoryItemSchema.parse({
      ...plate.item,
      id: 'vulnerability-' + protectedType,
      magicItemId: 'vulnerability',
      tier: 'rare',
      name: 'Płyta podatności · ' + damageNames[protectedType],
      slot: 'body',
      requiresAttunement: true,
      unitValueGP: 0,
      features: [
        passive('plate-resist', 'Odporność · ' + damageNames[protectedType], {
          damageResistances: [protectedType],
        }),
      ],
      curse: { target: 'vulnerability', damage, secondDamage, value: 1, note: 'Więź z pancerzem.' },
      description:
        'Wariant stołowy. Odporność na jeden typ i podatność na dwa pozostałe. Zdjęcie klątwy przez MG usuwa obie podatności.',
      tags: ['magic', 'custom', 'metal-armor'],
    }),
  });
}
const bonusBlock = (target: string, label: string, value: number, ...requiresTags: string[]) => ({
  id: 'gear-' + target,
  label,
  target,
  value,
  requiresTags,
  enabled: true,
  note: '',
});
const enchanted = (
  id: string,
  name: string,
  slot: InventoryItem['slot'],
  tier: InventoryItem['tier'],
  bonuses: InventoryItem['bonuses'],
  description: string,
  tags: string[] = [],
  features: InventoryItem['features'] = [],
) =>
  item(id, name, 'magic', 1, 0, {
    features,
    magicItemId: id,
    slot,
    tier,
    bonuses,
    description,
    tags: ['srd-2014', 'magic', ...tags],
    requiresAttunement: true,
  });
itemCatalog.push(
  enchanted(
    'bracers-defense',
    'Bracers of Defense',
    'hands',
    'rare',
    [bonusBlock('ac', 'KP', 2, 'unarmored', 'no-shield')],
    'Premia do KP wymaga braku pancerza i tarczy.',
  ),
  enchanted(
    'bracers-archery',
    'Bracers of Archery',
    'hands',
    'uncommon',
    [
      bonusBlock('weaponTraining', 'Biegłość', 1, 'bow'),
      bonusBlock('damage', 'Obrażenia', 2, 'bow', 'ranged'),
    ],
    'Biegłość w krótkich i długich łukach. Ataki dystansowe nimi zadają 2 dodatkowe obrażenia.',
  ),
  enchanted(
    'luckstone',
    'Stone of Good Luck',
    'other',
    'uncommon',
    [bonusBlock('checks', 'Testy cech', 1), bonusBlock('saves', 'Rzuty obronne', 1)],
    'Premia obejmuje testy umiejętności i inicjatywę.',
  ),
  enchanted(
    'boots-striding',
    'Boots of Striding and Springing',
    'feet',
    'uncommon',
    [
      bonusBlock('minSpeed', 'Minimalny ruch', 30),
      bonusBlock('jumpMultiplier', 'Długość skoku', 3),
    ],
    'Ruch pieszy co najmniej 30 stóp. Trzykrotnie dłuższy skok nadal zużywa ruch. Ograniczenia obciążenia rozstrzyga MG.',
  ),
  ...([1, 2, 3] as const).map((n) =>
    enchanted(
      'war-mage-plus-' + n,
      'Wand of the War Mage +' + n,
      'main-hand',
      (['uncommon', 'rare', 'very rare'] as const)[n - 1],
      [
        bonusBlock('spellAttack', 'Atak czarem', n),
        bonusBlock('spellHalfCover', 'Pomiń półosłonę', 1),
      ],
      'Ataki zaklęciami pomijają osłonę +2. Osłona +5 pozostaje.',
      ['spellcaster-attunement', 'wand'],
    ),
  ),
);
const scoreItem = (
  id: string,
  name: string,
  slot: InventoryItem['slot'],
  tier: InventoryItem['tier'],
  key: string,
  label: string,
  value: number,
) =>
  enchanted(
    id,
    name,
    slot,
    tier,
    [bonusBlock('scoreFloor:' + key, 'Modyfikacja cechy', value)],
    label + ' wynosi co najmniej ' + value + ' po wyposażeniu i dostrojeniu.',
  );
itemCatalog.push(
  scoreItem('ogre-power', 'Gauntlets of Ogre Power', 'hands', 'uncommon', 'str', 'Siła', 19),
  scoreItem('intellect', 'Headband of Intellect', 'head', 'uncommon', 'int', 'Inteligencja', 19),
  scoreItem('amulet-health', 'Amulet of Health', 'neck', 'rare', 'con', 'Kondycja', 19),
  ...(
    [
      ['Hill', 21, 'rare'],
      ['Stone', 23, 'very rare'],
      ['Frost', 23, 'very rare'],
      ['Fire', 25, 'very rare'],
      ['Cloud', 27, 'legendary'],
      ['Storm', 29, 'legendary'],
    ] as const
  ).map(([type, value, tier]) =>
    scoreItem(
      'giant-' + type.toLowerCase(),
      'Belt of ' + type + ' Giant Strength',
      'belt',
      tier,
      'str',
      'Siła',
      value,
    ),
  ),
  enchanted(
    'dwarvenkind',
    'Belt of Dwarvenkind',
    'belt',
    'rare',
    [
      { ...bonusBlock('scoreAdd:con', 'Modyfikacja cechy', 2), scoreCap: 20 },
      { ...bonusBlock('skillEdge:persuasion', 'Perswazja', 1), note: 'Rozmowa z krasnoludami' },
    ],
    'Kondycja +2 do 20. Przewaga przy rozmowie z krasnoludami. Po dostrojeniu o świcie 50% szans na brodę. Ochrona przed trucizną, widzenie i język dotyczą postaci innych niż krasnoludy.',
    [],
    [
      passive('belt-sight', 'Widzenie w ciemności', {
        exceptRace: 'dwarf',
        darkvision: { feet: 60, mode: 'minimum' },
      }),
      passive('belt-speech', 'Język', { exceptRace: 'dwarf', language: 'Dwarvish' }),
      passive('belt-poison', 'Odporność · Trucizna', {
        exceptRace: 'dwarf',
        damageResistances: ['poison'],
      }),
      passive('belt-save', 'Przewaga na obrażenia · Trucizna', {
        exceptRace: 'dwarf',
        saveAdvantageDamageTypes: ['poison'],
      }),
      passive('belt-condition', 'Przewaga na stan · Zatrucie', {
        exceptRace: 'dwarf',
        advantageConditions: ['poisoned'],
      }),
      passive('belt-beard', 'Zmiana wyglądu', { dawnAppearance: { chance: 50, trait: 'Broda' } }),
    ],
  ),
);
itemCatalog.push(
  item('night-goggles', 'Goggles of Night', 'magic', 1, 0, {
    magicItemId: 'night-goggles',
    slot: 'head',
    tier: 'uncommon',
    tags: ['srd-2014', 'magic'],
    description: 'Dodają 60 stóp widzenia w ciemności, również przy braku naturalnego zasięgu.',
    features: [
      passive('night-sight', 'Widzenie w ciemności', { darkvision: { feet: 60, mode: 'add' } }),
    ],
  }),
  enchanted(
    'robe-eyes',
    'Robe of Eyes',
    'body',
    'rare',
    [{ ...bonusBlock('skillEdge:perception', 'Percepcja', 1), note: 'Obserwacja wzrokowa' }],
    'Widzenie w ciemności do 120 stóp i przewaga przy obserwacji. MG rozstrzyga widzenie dookoła, niewidzialność, plan eteryczny i oślepienie światłem.',
    [],
    [passive('robe-sight', 'Widzenie w ciemności', { darkvision: { feet: 120, mode: 'minimum' } })],
  ),
  enchanted(
    'boots-winter',
    'Boots of the Winterlands',
    'feet',
    'uncommon',
    [],
    'Odporność na zimno. MG pomija utrudnienia od śniegu i lodu oraz uwzględnia ochronę przed niską temperaturą.',
    [],
    [passive('winter-cold', 'Odporność · Zimno', { damageResistances: ['cold'] })],
  ),
);
function checkItem(
  id: string,
  name: string,
  slot: InventoryItem['slot'],
  skill: string,
  note: string,
  requiresAttunement: boolean,
  description: string,
  value?: number,
) {
  const target = (value ? 'skillPlus:' : 'skillEdge:') + skill;
  return item(id, name, 'magic', 1, 0, {
    magicItemId: id,
    slot,
    tier: 'uncommon',
    tags: ['srd-2014', 'magic'],
    requiresAttunement,
    description,
    bonuses: [{ ...bonusBlock(target, name, value ?? 1), id: 'check-' + id, note }],
  });
}
itemCatalog.push(
  checkItem(
    'boots-elvenkind',
    'Boots of Elvenkind',
    'feet',
    'stealth',
    'Ciche poruszanie się',
    false,
    'Kroki są bezgłośne. Wybierz przewagę przy skradaniu wymagającym ciszy.',
  ),
  checkItem(
    'cloak-elvenkind',
    'Cloak of Elvenkind',
    'cloak',
    'stealth',
    'Ukrywanie z założonym kapturem',
    true,
    'Założenie i zdjęcie kaptura wymaga akcji. MG rozlicza tę akcję i utrudnienie wzrokowego wykrycia przez obserwatorów.',
  ),
  checkItem(
    'eyes-eagle',
    'Eyes of the Eagle',
    'head',
    'perception',
    'Obserwacja wzrokowa',
    true,
    'Przewaga przy testach Percepcji opartych na wzroku. Szczegóły widoczne w oddali opisuje MG.',
  ),
  checkItem(
    'eyes-minute',
    'Eyes of Minute Seeing',
    'head',
    'investigation',
    'Oględziny w zasięgu 1 stopy',
    false,
    'Przewaga przy badaniu wzrokiem obszaru lub przedmiotu do jednej stopy.',
  ),
  checkItem(
    'gloves-swimming',
    'Gloves of Swimming and Climbing',
    'hands',
    'athletics',
    'Pływanie lub wspinaczka',
    true,
    'Atletyka +5 przy pływaniu lub wspinaczce. Pominięcie dodatkowego kosztu ruchu rozlicza MG.',
    5,
  ),
);
// The worn state represents an orbiting stone; stowing it disables its blocks.
itemCatalog.push(
  ...(
    [
      ['agility', 'Agility', 'dex'],
      ['fortitude', 'Fortitude', 'con'],
      ['insight', 'Insight', 'wis'],
      ['intellect', 'Intellect', 'int'],
      ['leadership', 'Leadership', 'cha'],
      ['strength', 'Strength', 'str'],
    ] as const
  ).map(([id, name, key]) =>
    enchanted(
      'ioun-' + id,
      'Ioun Stone of ' + name,
      'other',
      'very rare',
      [{ ...bonusBlock('scoreAdd:' + key, name, 2), scoreCap: 20 }],
      'Podczas orbitowania daje +2 do cechy, maksymalnie 20. Wyposażenie oznacza orbitowanie; akcję wypuszczenia lub schowania i przechwycenie rozlicza MG.',
      ['ioun-stone'],
    ),
  ),
  enchanted(
    'ioun-protection',
    'Ioun Stone of Protection',
    'other',
    'rare',
    [bonusBlock('ac', 'Ochrona Ioun', 1)],
    'Orbitujący kamień daje +1 KP. Wypuszczenie, schowanie i przechwycenie rozlicza MG.',
    ['ioun-stone'],
  ),
  enchanted(
    'ioun-regeneration',
    'Ioun Stone of Regeneration',
    'other',
    'legendary',
    [],
    'Gdy kamień orbituje, co godzinę odzyskujesz 15 HP, jeśli masz co najmniej 1 HP.',
    ['ioun-stone'],
    [
      passive('ioun-heal', 'Regeneracja HP', {
        regeneration: { minutes: 60, amount: 15, sides: 0 },
      }),
    ],
  ),
  enchanted(
    'ring-regeneration',
    'Ring of Regeneration',
    'ring-left',
    'very rare',
    [],
    'Co 10 minut odzyskujesz 1d6 HP, jeśli masz co najmniej 1 HP. Utracona część ciała odrasta po 1d6 + 1 dniach ciągłego noszenia przy co najmniej 1 HP.',
    [],
    [
      passive('ring-heal', 'Regeneracja HP', {
        regeneration: { minutes: 10, amount: 1, sides: 6 },
      }),
      passive('ring-regrowth', 'Odrastanie', { regrowth: { unit: 'days', sides: 6, bonus: 1 } }),
    ],
  ),
  enchanted(
    'ioun-mastery',
    'Ioun Stone of Mastery',
    'other',
    'legendary',
    [bonusBlock('proficiency', 'Biegłość Ioun', 1)],
    'Orbitujący kamień zwiększa premię do biegłości o 1. Wypuszczenie, schowanie i przechwycenie rozlicza MG.',
    ['ioun-stone'],
  ),
);
const reserveStone = enchanted(
  'ioun-reserve',
  'Ioun Stone of Reserve',
  'other',
  'rare',
  [],
  'Magazynuje łącznie trzy kręgi zaklęć. Zachowuje parametry rzucającego; wyposażenie oznacza orbitowanie. MG rozlicza wypuszczenie i przechwycenie.',
  ['ioun-stone'],
);
reserveStone.item.spellStoring = { capacity: 3, spells: [] };
itemCatalog.push(reserveStone);
itemCatalog.push(
  enchanted(
    'brooch-shielding',
    'Brooch of Shielding',
    'other',
    'uncommon',
    [],
    'Odporność na obrażenia od mocy i niewrażliwość na Magic Missile podczas noszenia i dostrojenia.',
    [],
    [
      passive('brooch-force', 'Odporność · Moc', { damageResistances: ['force'] }),
      passive('brooch-missile', 'Brooch of Shielding', { magicMissileImmunity: true }),
    ],
  ),
  enchanted(
    'wound-closure',
    'Periapt of Wound Closure',
    'neck',
    'uncommon',
    [],
    'Stabilizuje umierającego na początku jego tury. Podwaja HP odzyskane przez rzut kością wytrzymałości, wraz z modyfikatorem Kondycji.',
    [],
    [
      passive('wound-stabilize', 'Stabilizacja na początku tury', { stabilizeDying: true }),
      passive('wound-healing', 'Podwójne leczenie kością wytrzymałości', {
        doubleHitDieHealing: true,
      }),
    ],
  ),
);
itemCatalog.push(
  enchanted(
    'ring-free-action',
    'Ring of Free Action',
    'ring-left',
    'rare',
    [],
    'Trudny teren nie kosztuje dodatkowego ruchu. Magia nie może zmniejszać prędkości, paraliżować ani unieruchamiać. Zwykłe więzy i obrażenia terenu nadal działają.',
    ['ring'],
    [passive('free-action', 'Swoboda ruchu', { freeAction: true })],
  ),
  enchanted(
    'ring-mind-shielding',
    'Ring of Mind Shielding',
    'ring-left',
    'uncommon',
    [],
    'Chroni przed magicznym odczytem myśli, wykrywaniem kłamstw, charakteru i typu istoty. Wymaga zgody na telepatię. Może ukryć sam pierścień i przechować jedną duszę.',
    ['ring'],
    [passive('mind-shielding', 'Osłona umysłu', { mindShielding: true })],
  ),
);
const sharpBase = mundaneTemplates.find((e) => e.item.id === 'longsword')!;
const sharpId = 'sword-sharpness',
  sharpName = 'Sword of Sharpness';
itemCatalog.push({
  item: inventoryItemSchema.parse({
    ...sharpBase.item,
    id: sharpId,
    name: sharpName,
    magicItemId: sharpId,
    requiresAttunement: true,
    tier: 'very rare',
    slot: 'main-hand',
    tags: ['srd-2014', 'magic', 'weapon'],
    description:
      'Naturalne 20 dodaje 4d6 ciętych. Drugie 20 odcina część ciała wskazaną przez MG. Przeciw przedmiotom kości broni dają maksimum. Światło na komendę.',
    features: [
      passive('sharp-light', 'Światło', { light: { bright: 10, dim: 10, cost: 'free' } }),
      passive('sharp-max', 'Maksimum przeciw przedmiotom', { maximizeObjects: true }),
    ],
    hitRules: [
      {
        id: '95b456fb-3426-4ffb-a6cc-cee02b2d038e',
        enabled: true,
        trigger: 'weapon',
        frequency: 'always',
        criticalOnly: false,
        natural20: true,
        creaturesOnly: true,
        severAt: 20,
        attackTags: [],
        ownerTags: [],
        targetTags: [],
        effect: 'damage',
        type: 'slashing',
        count: 4,
        sides: '6',
        bonus: 0,
      },
    ],
  }),
  weapon: weaponSchema.parse({ ...sharpBase.weapon, id: sharpId, name: sharpName, magical: true }),
});
const flameId = 'flame-tongue',
  flameName = 'Flame Tongue';
itemCatalog.push({
  item: inventoryItemSchema.parse({
    ...sharpBase.item,
    id: flameId,
    name: flameName,
    magicItemId: flameId,
    requiresAttunement: true,
    tier: 'rare',
    slot: 'main-hand',
    tags: ['srd-2014', 'magic', 'weapon'],
    description:
      'Akcja dodatkowa zapala lub gasi ostrze. Płonące ostrze zadaje dodatkowe 2d6 ognia.',
    features: [
      passive('flame-light', 'Światło', { light: { bright: 40, dim: 40, cost: 'bonus' } }),
    ],
    hitRules: [
      {
        id: '95b456fb-3426-4ffb-a6cc-cee02b2d038f',
        enabled: true,
        trigger: 'weapon',
        frequency: 'always',
        criticalOnly: false,
        whileLit: true,
        attackTags: [],
        ownerTags: [],
        targetTags: [],
        effect: 'damage',
        type: 'fire',
        count: 2,
        sides: '6',
        bonus: 0,
      },
    ],
  }),
  weapon: weaponSchema.parse({ ...sharpBase.weapon, id: flameId, name: flameName, magical: true }),
});
for (const dragon of [true, false]) {
  const id = dragon ? 'dragon-slayer' : 'vicious-longsword',
    name = dragon ? 'Dragon Slayer' : 'Vicious Longsword',
    bonus = dragon ? 1 : 0;
  itemCatalog.push({
    item: inventoryItemSchema.parse({
      ...sharpBase.item,
      id,
      name,
      magicItemId: id,
      tier: 'rare',
      slot: 'main-hand',
      tags: ['srd-2014', 'magic', 'weapon'],
      description: dragon
        ? 'Miecz +1. Przeciw smokom zadaje dodatkowe 3d6 ciętych.'
        : 'Na naturalnym 20 zadaje dodatkowe 2d6 ciętych.',
      hitRules: [
        {
          id: dragon
            ? '95b456fb-3426-4ffb-a6cc-cee02b2d038a'
            : '95b456fb-3426-4ffb-a6cc-cee02b2d038b',
          enabled: true,
          trigger: 'weapon',
          frequency: 'always',
          criticalOnly: false,
          natural20: !dragon,
          attackTags: [],
          ownerTags: [],
          targetTags: dragon ? ['dragon'] : [],
          effect: 'damage',
          type: 'slashing',
          count: dragon ? 3 : 2,
          sides: '6',
          bonus: 0,
        },
      ],
    }),
    weapon: weaponSchema.parse({
      ...sharpBase.weapon,
      id,
      name,
      magical: true,
      attackBonus: bonus,
      damage: { ...sharpBase.weapon!.damage, bonus },
    }),
  });
}
for (const v of mixtures()) itemCatalog.push(item(v.id!, v.name!, 'potion', 0.5, 0, v));
itemCatalog.push(...weaponRelics(mundaneTemplates));
addTravel(itemCatalog);
addWards(itemCatalog, mundaneTemplates);
addCallings(itemCatalog);
itemCatalog.push(...chargedItems(mundaneTemplates));
for (const entry of itemCatalog) {
  const { item, weapon, armor } = entry;
  if (armor) item.armorProfile = armor;
  const bonus = weapon?.attackBonus ?? Number(item.id.match(/plus-(\d)$/)?.[1] ?? 0);
  const grade = bonus + (bonus && armor ? 1 : 0);
  const known: Record<string, InventoryItem['tier']> = {
    'greater-healing': 'uncommon',
    'superior-healing': 'rare',
    'supreme-healing': 'very rare',
    'cloak-protection': 'uncommon',
    'wand-magic-detection': 'uncommon',
    'wand-magic-missiles': 'uncommon',
    'fire-arrow': 'magic',
    'arrow-plus-one': 'uncommon',
  };
  item.tier ??=
    known[item.id] ??
    (grade
      ? (['common', 'uncommon', 'rare', 'very rare', 'legendary'] as const)[grade]
      : item.magicItemId
        ? 'rare'
        : 'common');
  const built = assembleItem(item, weapon, unpackItem(item, weapon));
  entry.item = built.item;
  if (built.weapon) entry.weapon = built.weapon;
}
export const catalogWeaponTags = [...new Set(itemCatalog.flatMap((c) => c.weapon?.tags ?? []))];
