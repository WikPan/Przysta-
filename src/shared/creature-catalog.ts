import type { Campaign } from './model.js';
const make = (
  id: string,
  name: string,
  hp: number,
  ac: number,
  speed: number,
  str: number,
  dex: number,
  attack: number,
  count: number,
  sides: string,
  bonus: number,
  type: string,
) => ({
  id: `creature:${id}`,
  name,
  ownerId: 'srd',
  kind: 'creature' as const,
  shared: true,
  tags: ['srd-2014'],
  data: {
    name,
    hp,
    ac,
    speed,
    abilities: { str, dex, con: 10, int: 8, wis: 10, cha: 8 },
    weapons: [
      {
        id: 'attack',
        name: 'Atak',
        ability: 'str' as const,
        proficient: false,
        equipped: true,
        attackBonus: attack - Math.floor((str - 10) / 2),
        damage: { count, sides, bonus: bonus - Math.floor((str - 10) / 2), type },
        range: '5 stóp',
      },
    ],
    description:
      'Podstawowy szablon starcia. Szczególne zdolności i pełny statblock można dopisać we własnym kompendium.',
    resistances: [],
    nonmagicalResistances: [],
  },
});
export const creatureCatalog: Campaign['compendium'] = [
  make('kobold', 'Kobold', 5, 12, 30, 7, 15, 4, 1, '4', 2, 'Kłute'),
  make('goblin', 'Goblin', 7, 15, 30, 8, 14, 4, 1, '6', 2, 'Cięte'),
  make('skeleton', 'Szkielet', 13, 13, 30, 10, 14, 4, 1, '6', 2, 'Kłute'),
  make('zombie', 'Zombie', 22, 8, 20, 13, 6, 3, 1, '6', 1, 'Obuchowe'),
  make('wolf', 'Wilk', 11, 13, 40, 12, 15, 4, 2, '4', 2, 'Kłute'),
];
