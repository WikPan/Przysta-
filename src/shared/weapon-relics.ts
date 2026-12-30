import type { z } from 'zod';
import type { CatalogItem } from './item-catalog.js';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
import { weaponSchema } from './characters.js';
import { arsenalSchema, armSummary, type strikeRule } from './strikes.js';
type Rule = z.input<typeof strikeRule>;
type Options = Partial<Omit<z.input<typeof arsenalSchema>, 'rules'>> & {
  light?: number;
  fire?: boolean;
  classes?: string[];
  attune?: boolean;
  cost?: 'always' | 'bonus' | 'free';
};
export function weaponRelics(bases: CatalogItem[]) {
  const out: CatalogItem[] = [];
  function add(
    id: string,
    name: string,
    base: string,
    tier: InventoryItem['tier'],
    bonus: number,
    rules: Rule[],
    o: Options = {},
  ) {
    const b = bases.find((x) => x.item.id === base),
      blade = b?.weapon;
    const arsenal = arsenalSchema.parse({ ...o, rules });
    const item = inventoryItemSchema.parse({
      ...b?.item,
      id,
      name,
      quantity: 1,
      category: base === 'ring' ? 'magic' : b!.item.category,
      location: 'backpack',
      weight: b?.item.weight ?? 0,
      unitValueGP: 0,
      magicItemId: id,
      tier,
      slot: blade ? 'main-hand' : base === 'ring' ? 'ring-left' : undefined,
      requiresAttunement: o.attune ?? true,
      attuneClasses: o.classes,
      tags: ['srd-2014', 'magic'],
      arsenal,
      description: arsenal.rules.map(armSummary).join(' / '),
      features: o.light
        ? [
            featureSchema.parse({
              name: 'Światło',
              id: 'weapon-light',
              description: 'Blask broni',
              source: 'item',
              enabled: true,
              light: { bright: o.light, dim: o.light, cost: o.cost ?? 'always' },
              damageResistances: o.fire ? ['fire'] : [],
            }),
          ]
        : [],
      ammo: b?.item.ammo ? { ...b.item.ammo, magical: true } : undefined,
      bonuses: o.requires
        ? [
            {
              id: 'bane',
              label: 'Siła',
              target: 'scoreAdd:str',
              value: 4,
              scoreCap: 30,
              enabled: true,
            },
          ]
        : [],
    });
    const sun = rules.some((x) => x.kind === 'beam');
    out.push({
      item,
      weapon: blade
        ? weaponSchema.parse({
            ...blade,
            id,
            name,
            baseType: base,
            magical: true,
            ability: sun ? 'finesse' : blade.ability,
            attackBonus: bonus,
            damage: { ...blade.damage, bonus, type: sun ? 'radiant' : blade.damage.type },
          })
        : undefined,
    });
  }
  const living = 'undead,construct,object',
    evil = 'undead,fiend',
    free = { attune: false };
  add(
    'arrow-slaying',
    'Strzała zagłady',
    'arrows',
    'very rare',
    0,
    [
      {
        kind: 'damage',
        targets: 'dragon',
        count: 6,
        sides: '10',
        damage: 'piercing',
        save: 'con',
        dc: 17,
        half: true,
      },
    ],
    free,
  );
  add(
    'dagger-venom',
    'Sztylet jadu',
    'dagger',
    'rare',
    1,
    [
      {
        kind: 'damage',
        trigger: 'armed',
        except: 'object',
        count: 2,
        sides: '10',
        damage: 'poison',
        save: 'con',
        status: 'poisoned',
      },
    ],
    { ...free, max: 1, recovery: '1' },
  );
  add('dancing-sword', 'Tańczący miecz', 'longsword', 'very rare', 0, [
    { kind: 'dance', limit: 4 },
  ]);
  add(
    'dwarven-thrower',
    'Krasnoludzki młot',
    'warhammer',
    'very rare',
    3,
    [
      { kind: 'throw', returns: true, value: 20, radius: 60 },
      { kind: 'damage', trigger: 'thrown', damage: 'bludgeoning', sides: '8' },
      { kind: 'damage', trigger: 'thrown', targets: 'giant', damage: 'bludgeoning', sides: '8' },
    ],
    { ancestry: 'dwarf' },
  );
  add(
    'frost-brand',
    'Mroźne ostrze',
    'longsword',
    'very rare',
    0,
    [
      { kind: 'damage', damage: 'cold' },
      { kind: 'quench', rounds: 600 },
    ],
    { light: 10, fire: true, cost: 'free' },
  );
  add(
    'giant-slayer',
    'Pogromca olbrzymów',
    'longsword',
    'rare',
    1,
    [
      {
        kind: 'damage',
        targets: 'giant',
        count: 2,
        damage: 'slashing',
        save: 'str',
        fullOnSave: true,
        status: 'prone',
        rounds: 0,
      },
    ],
    free,
  );
  add(
    'hammer-thunderbolts',
    'Młot piorunów',
    'maul',
    'legendary',
    1,
    [
      { kind: 'slay', targets: 'giant', trigger: 'twenty', save: 'con', dc: 17 },
      { kind: 'blast', value: 20, radius: 30, save: 'con', dc: 17, status: 'stunned', rounds: 1 },
    ],
    { requires: 'giant-,ogre-power', max: 5, recovery: '1d4+1' },
  );
  add(
    'holy-avenger',
    'Święty mściciel',
    'longsword',
    'legendary',
    3,
    [
      { kind: 'damage', targets: evil, count: 2, sides: '10', damage: 'radiant' },
      { kind: 'aura', radius: 10, value: 30, limit: 17 },
    ],
    { classes: ['paladin'] },
  );
  add(
    'javelin-lightning',
    'Oszczep błyskawicy',
    'javelin',
    'uncommon',
    0,
    [
      { kind: 'line', radius: 120, count: 4, damage: 'lightning', save: 'dex', dc: 13, half: true },
      { kind: 'throw', value: 30, radius: 120 },
    ],
    { ...free, max: 1, recovery: '1' },
  );
  add(
    'mace-disruption',
    'Buława rozpraszania',
    'mace',
    'rare',
    0,
    [
      { kind: 'damage', targets: evil, count: 2, damage: 'radiant' },
      {
        kind: 'slay',
        targets: evil,
        after: true,
        threshold: 25,
        save: 'wis',
        fear: true,
        rounds: 1,
      },
    ],
    { light: 20 },
  );
  add(
    'mace-smiting',
    'Buława pogromcy',
    'mace',
    'rare',
    1,
    [
      { kind: 'enhance', targets: 'construct', value: 2 },
      { kind: 'damage', trigger: 'twenty', count: 2, damage: 'bludgeoning' },
      { kind: 'damage', targets: 'construct', trigger: 'twenty', count: 2, damage: 'bludgeoning' },
      { kind: 'slay', trigger: 'twenty', targets: 'construct', after: true, threshold: 25 },
    ],
    free,
  );
  add(
    'nine-lives',
    'Złodziej dziewięciu żyć',
    'longsword',
    'very rare',
    2,
    [
      {
        kind: 'slay',
        trigger: 'critical',
        except: living,
        threshold: 99,
        save: 'con',
        consumeKill: true,
      },
    ],
    { max: 9, initial: '1d8+1' },
  );
  add('oathbow', 'Łuk przysięgi', 'longbow', 'very rare', 0, [
    { kind: 'mark', value: 7, count: 3, damage: 'piercing' },
  ]);
  add(
    'ring-ram',
    'Pierścień tarana',
    'ring',
    'rare',
    0,
    [{ kind: 'ram', value: 7, radius: 60, limit: 3, count: 2, sides: '10', damage: 'force' }],
    { max: 3, recovery: '1d3' },
  );
  add('scimitar-speed', 'Sejmitar szybkości', 'scimitar', 'very rare', 2, [{ kind: 'bonus' }]);
  add(
    'staff-striking',
    'Kostur uderzenia',
    'quarterstaff',
    'very rare',
    3,
    [{ kind: 'damage', trigger: 'spend', limit: 3, damage: 'force' }],
    { max: 10, recovery: '1d6+4', burnout: true },
  );
  add(
    'staff-withering',
    'Kostur więdnięcia',
    'quarterstaff',
    'rare',
    0,
    [
      {
        kind: 'damage',
        trigger: 'spend',
        count: 2,
        sides: '10',
        damage: 'necrotic',
        fullOnSave: true,
        status: 'weak',
        rounds: 600,
        save: 'con',
      },
    ],
    { classes: ['cleric', 'druid', 'warlock'], max: 3, recovery: '1d3' },
  );
  add(
    'sun-blade',
    'Słoneczny miecz',
    'longsword',
    'rare',
    2,
    [
      { kind: 'beam', value: 10, radius: 30 },
      { kind: 'damage', targets: 'undead', damage: 'radiant', sides: '8' },
    ],
    { light: 15, cost: 'bonus' },
  );
  add('life-stealer', 'Miecz kradzieży życia', 'longsword', 'rare', 0, [
    { kind: 'drain', trigger: 'twenty', except: living, count: 3, damage: 'necrotic' },
  ]);
  add('sword-wounding', 'Miecz ran', 'longsword', 'rare', 0, [
    { kind: 'wound', sides: '4', damage: 'necrotic', save: 'con' },
  ]);
  add('vorpal-sword', 'Ścinające ostrze', 'longsword', 'legendary', 3, [
    {
      kind: 'sever',
      trigger: 'twenty',
      count: 6,
      sides: '8',
      damage: 'slashing',
      ignoreResistance: true,
    },
  ]);
  return out;
}
