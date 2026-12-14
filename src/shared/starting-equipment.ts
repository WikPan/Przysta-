import { itemCatalog } from './item-catalog.js';
import { inventoryItemSchema } from './character-extras.js';
import type { Character } from './characters.js';
import { syncEquipment } from './equipment.js';
type Stack = [string, number?];
const kits: Record<string, Stack[]> = {
  barbarian: [['greataxe'], ['handaxe', 2], ['javelin', 4]],
  bard: [['rapier'], ['leather'], ['dagger'], ['lute']],
  cleric: [
    ['mace'],
    ['scale-mail'],
    ['shield'],
    ['light-crossbow'],
    ['bolts', 20],
    ['holy-symbol'],
  ],
  druid: [['scimitar'], ['leather'], ['shield'], ['druidic-focus']],
  fighter: [['longsword'], ['chain-mail'], ['shield'], ['light-crossbow'], ['bolts', 20]],
  monk: [['shortsword'], ['dart', 10]],
  paladin: [['longsword'], ['chain-mail'], ['shield'], ['javelin', 5], ['holy-symbol']],
  ranger: [['scale-mail'], ['shortsword', 2], ['longbow'], ['arrows', 20]],
  rogue: [['rapier'], ['shortbow'], ['arrows', 20], ['leather'], ['dagger', 2], ['thieves-tools']],
  sorcerer: [['light-crossbow'], ['bolts', 20], ['dagger', 2], ['component-pouch']],
  warlock: [
    ['light-crossbow'],
    ['bolts', 20],
    ['quarterstaff'],
    ['dagger', 2],
    ['leather'],
    ['component-pouch'],
  ],
  wizard: [['quarterstaff'], ['component-pouch'], ['spellbook']],
};
const packs: Record<string, string> = {
  barbarian: 'explorer',
  bard: 'entertainer',
  cleric: 'priest',
  druid: 'explorer',
  fighter: 'dungeoneer',
  monk: 'dungeoneer',
  paladin: 'priest',
  ranger: 'dungeoneer',
  rogue: 'burglar',
  sorcerer: 'dungeoneer',
  warlock: 'scholar',
  wizard: 'scholar',
};
const extra: Record<string, [string, number, number]> = {
  lute: ['Lutnia', 2, 35],
  'holy-symbol': ['Święty symbol', 1, 5],
  'druidic-focus': ['Fokus druidyczny', 1, 1],
};
export function startingEquipment(classId: string, variant = 'standard'): Stack[] {
  if (variant === 'none') return [];
  let entries = structuredClone(kits[classId] ?? []);
  if (variant === 'light') {
    entries = entries.map(([id, n]) => [
      id === 'chain-mail' || id === 'scale-mail' ? 'leather' : id,
      n,
    ]);
    if (classId === 'fighter')
      entries = entries
        .filter(([id]) => !['shield', 'light-crossbow', 'bolts'].includes(id))
        .concat([['longbow'], ['arrows', 20]]);
  }
  return [...entries, [`pack-${packs[classId] ?? 'explorer'}`]];
}
export function starterName(id: string) {
  return (
    itemCatalog.find((e) => e.item.id === id)?.item.name ??
    extra[id]?.[0] ??
    {
      'pack-explorer': 'Pakiet podróżnika',
      'pack-dungeoneer': 'Pakiet poszukiwacza lochów',
      'pack-burglar': 'Pakiet włamywacza',
      'pack-priest': 'Pakiet kapłana',
      'pack-entertainer': 'Pakiet artysty',
      'pack-scholar': 'Pakiet uczonego',
    }[id] ??
    id
  );
}
// Packs are expanded into individual stacks so weight and consumables remain editable.
const packContents: Record<string, Stack[]> = {
  explorer: [
    ['backpack'],
    ['bedroll'],
    ['mess-kit'],
    ['tinderbox'],
    ['torch', 10],
    ['rations', 10],
    ['waterskin'],
    ['rope'],
  ],
  dungeoneer: [
    ['backpack'],
    ['crowbar'],
    ['hammer'],
    ['piton', 10],
    ['torch', 10],
    ['tinderbox'],
    ['rations', 10],
    ['waterskin'],
    ['rope'],
  ],
  burglar: [
    ['backpack'],
    ['ball-bearings'],
    ['string'],
    ['bell'],
    ['candle', 5],
    ['crowbar'],
    ['hammer'],
    ['piton', 10],
    ['hooded-lantern'],
    ['oil', 2],
    ['rations', 5],
    ['tinderbox'],
    ['waterskin'],
    ['rope'],
  ],
  priest: [
    ['backpack'],
    ['blanket'],
    ['candle', 10],
    ['tinderbox'],
    ['alms-box'],
    ['incense', 2],
    ['censer'],
    ['vestments'],
    ['rations', 2],
    ['waterskin'],
  ],
  entertainer: [
    ['backpack'],
    ['bedroll'],
    ['costume', 2],
    ['candle', 5],
    ['rations', 5],
    ['waterskin'],
    ['disguise-kit'],
  ],
  scholar: [
    ['backpack'],
    ['lore-book'],
    ['ink'],
    ['ink-pen'],
    ['parchment', 10],
    ['sand-bag'],
    ['small-knife'],
  ],
};
const packGear: Record<string, [string, number, number]> = {
  'mess-kit': ['Menażka', 1, 0.2],
  tinderbox: ['Krzesiwo', 1, 0.5],
  torch: ['Pochodnia', 1, 0.01],
  crowbar: ['Łom', 5, 2],
  hammer: ['Młotek', 3, 1],
  piton: ['Haczyk wspinaczkowy', 0.25, 0.05],
  'ball-bearings': ['Kulki metalowe (1000)', 2, 1],
  string: ['Sznurek 10 stóp', 0, 0.01],
  bell: ['Dzwonek', 0, 1],
  candle: ['Świeca', 0, 0.01],
  'hooded-lantern': ['Latarnia osłaniana', 2, 5],
  oil: ['Olej (flaszka)', 1, 0.1],
  blanket: ['Koc', 3, 0.5],
  'alms-box': ['Skrzynka na datki', 1, 0],
  incense: ['Kadzidło (blok)', 0, 0],
  censer: ['Trybularz', 1, 0],
  vestments: ['Szaty kapłańskie', 2, 0],
  costume: ['Kostium', 4, 5],
  'disguise-kit': ['Zestaw do charakteryzacji', 3, 25],
  'lore-book': ['Książka z wiedzą', 5, 25],
  ink: ['Atrament (butelka)', 0, 10],
  'ink-pen': ['Pióro', 0, 0.02],
  parchment: ['Pergamin', 0, 0.1],
  'sand-bag': ['Woreczek piasku', 0, 0],
  'small-knife': ['Mały nożyk', 0, 0],
};
export function applyStartingEquipment(c: Character, variant = 'standard') {
  const classId = c.progression?.classes[0]?.classId;
  if (!classId || variant === 'none') {
    c.weapons = [];
    c.inventory = [];
    c.pinned = [];
    return;
  }
  const stacks = startingEquipment(classId, variant).flatMap(([id, n]) =>
    id.startsWith('pack-') ? packContents[id.slice(5)] : [[id, n] as Stack],
  );
  c.inventory = [];
  c.weapons = [];
  let main = false;
  for (const [id, quantity = 1] of stacks) {
    const catalog = itemCatalog.find((e) => e.item.id === id),
      fallback = extra[id] ?? packGear[id];
    if (!catalog && !fallback) throw Error(`Brak szablonu wyposażenia ${id}`);
    const key = catalog?.weapon && !main ? 'starter-weapon' : `starter:${id}`;
    const item = inventoryItemSchema.parse(
      catalog
        ? { ...catalog.item, id: key, quantity }
        : {
            id: key,
            name: fallback[0],
            weight: fallback[1],
            unitValueGP: fallback[2],
            quantity,
            location: 'backpack',
            category: 'gear',
          },
    );
    if (catalog?.armor) {
      item.armorProfile = catalog.armor;
      item.slot = 'body';
      item.equipped = true;
      item.location = 'equipment';
    }
    if (id === 'shield') {
      item.slot = 'off-hand';
      item.equipped = true;
      item.location = 'equipment';
    }
    if (catalog?.weapon) {
      const equipped = !main;
      main = true;
      item.slot = equipped ? 'main-hand' : undefined;
      item.equipped = equipped;
      item.location = equipped ? 'equipment' : 'backpack';
      c.weapons.push({ ...catalog.weapon, id: key, equipped });
    }
    c.inventory.push(item);
  }
  c.pinned = c.weapons.filter((w) => w.equipped).map((w) => `weapon:${w.id}`);
  syncEquipment(c);
}
