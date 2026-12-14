import { inventoryItemSchema, type InventoryItem } from './character-extras.js';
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
        : [],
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
      ['waterskin', 'Bukłak pełny', 5, 0.2],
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
