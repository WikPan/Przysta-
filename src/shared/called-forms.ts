import type { CreatureTemplate } from './creature-template.js';
export const forms: Record<
  string,
  {
    template: CreatureTemplate;
    type: 'beast' | 'elemental' | 'construct' | 'humanoid' | 'fiend';
    multi: number;
    flight: boolean;
  }
> = {};
type Kind = (typeof forms)[string]['type'];
function profile(
  id: string,
  name: string,
  hp: number,
  ac: number,
  speed: number,
  hit: number,
  count: number,
  sides: 4 | 6 | 8 | 10 | 12,
  bonus: number,
  type = 'piercing',
  multi = 1,
  flight = false,
  kind: Kind = 'beast',
  stats = [10, 10, 10, 4, 12, 6],
  reach = 5,
) {
  const [str, dex, con, int, wis, cha] = stats,
    mod = Math.floor((str - 10) / 2);
  forms[id] = {
    type: kind,
    multi,
    flight,
    template: {
      name,
      hp,
      ac,
      speed,
      abilities: { str, dex, con, int, wis, cha },
      description: 'Profil bojowy · ' + name + '. Zdolności specjalne rozlicza MG.',
      resistances: [],
      nonmagicalResistances:
        kind === 'elemental' && !['djinni', 'efreet'].includes(id)
          ? ['slashing', 'piercing', 'bludgeoning']
          : [],
      weapons: count
        ? [
            {
              id: 'natural',
              name: type === 'bludgeoning' ? 'Uderzenie' : type === 'slashing' ? 'Cięcie' : 'Atak',
              ability: 'str',
              proficient: false,
              equipped: true,
              attackBonus: hit - mod,
              damage: { count, sides: String(sides) as '6', bonus: bonus - mod, type },
              range: reach + ' stóp',
            },
          ]
        : [],
    },
  };
}
profile(
  'air',
  'Żywiołak powietrza',
  90,
  15,
  90,
  8,
  2,
  8,
  5,
  'bludgeoning',
  2,
  true,
  'elemental',
  [14, 20, 14, 6, 10, 6],
);
profile(
  'fire',
  'Żywiołak ognia',
  102,
  13,
  50,
  6,
  2,
  6,
  3,
  'fire',
  2,
  false,
  'elemental',
  [10, 17, 16, 6, 10, 7],
);
profile(
  'water',
  'Żywiołak wody',
  114,
  14,
  30,
  7,
  2,
  8,
  4,
  'bludgeoning',
  2,
  false,
  'elemental',
  [18, 14, 18, 5, 10, 8],
);
profile(
  'earth',
  'Żywiołak ziemi',
  126,
  17,
  30,
  8,
  2,
  8,
  5,
  'bludgeoning',
  2,
  false,
  'elemental',
  [20, 8, 20, 5, 10, 5],
  10,
);
forms.air.template.resistances = ['lightning', 'thunder'];
forms.water.template.resistances = ['acid'];
profile(
  'djinni',
  'Dżin',
  161,
  17,
  90,
  9,
  2,
  6,
  5,
  'slashing',
  3,
  true,
  'elemental',
  [21, 15, 22, 15, 16, 20],
);
profile(
  'efreet',
  'Ifryt',
  200,
  17,
  40,
  10,
  2,
  6,
  6,
  'slashing',
  2,
  false,
  'elemental',
  [22, 12, 24, 16, 15, 16],
);
for (const id of ['djinni', 'efreet'])
  forms[id].template.weapons[0].extraDamage = {
    count: id === 'djinni' ? 1 : 2,
    sides: '6',
    bonus: 0,
    type: id === 'djinni' ? 'lightning' : 'fire',
  };
profile(
  'python',
  'Olbrzymi dusiciel',
  60,
  12,
  30,
  6,
  2,
  6,
  4,
  'piercing',
  1,
  false,
  'beast',
  [19, 14, 12, 1, 10, 3],
  10,
);
forms.python.template.weapons.push({
  ...forms.python.template.weapons[0],
  id: 'constrict',
  name: 'Ściskanie · uwolnienie ST 16',
  range: '5 stóp',
  damage: { count: 2, sides: '8', bonus: 0, type: 'bludgeoning' },
});
profile(
  'berserker',
  'Berserker',
  67,
  13,
  30,
  5,
  1,
  12,
  3,
  'slashing',
  1,
  false,
  'humanoid',
  [16, 12, 17, 9, 11, 9],
);
profile(
  'crab',
  'Mechaniczny krab',
  200,
  20,
  30,
  8,
  2,
  6,
  0,
  'bludgeoning',
  2,
  false,
  'construct',
  undefined,
  10,
);
profile('swarm', 'Rój szczurów', 24, 10, 30, 2, 2, 6, 0);
profile(
  'clay',
  'Golem gliniany',
  133,
  14,
  20,
  8,
  2,
  10,
  5,
  'bludgeoning',
  2,
  false,
  'construct',
  [20, 9, 18, 3, 8, 1],
);
profile(
  'flesh',
  'Golem z ciała',
  93,
  9,
  30,
  7,
  2,
  8,
  4,
  'bludgeoning',
  2,
  false,
  'construct',
  [19, 9, 18, 6, 10, 5],
);
profile(
  'iron',
  'Golem żelazny',
  210,
  20,
  30,
  13,
  3,
  8,
  7,
  'bludgeoning',
  2,
  false,
  'construct',
  [24, 9, 20, 3, 11, 1],
);
profile(
  'stone',
  'Golem kamienny',
  178,
  17,
  30,
  10,
  3,
  8,
  6,
  'bludgeoning',
  2,
  false,
  'construct',
  [22, 9, 20, 3, 11, 1],
);
profile('griffon', 'Gryf', 59, 12, 80, 6, 2, 6, 4, 'slashing', 2, true);
profile('fly', 'Wielka mucha', 19, 11, 60, 0, 0, 4, 0, 'piercing', 1, true);
profile('horse', 'Koza podróżna', 13, 10, 60, 5, 2, 4, 3, 'bludgeoning');
profile('elephant', 'Słoń', 76, 12, 40, 8, 3, 8, 6);
profile('nightmare', 'Koszmar', 68, 13, 90, 6, 2, 8, 4, 'bludgeoning', 1, true, 'fiend');
profile('giantowl', 'Wielka sowa', 19, 12, 60, 3, 2, 6, 1, 'slashing', 1, true);
profile('raven', 'Kruk', 1, 12, 50, 4, 1, 4, -1, 'piercing', 1, true);
profile('weasel', 'Łasica', 1, 13, 30, 5, 1, 4, -1);
profile('giantRat', 'Olbrzymi szczur', 7, 12, 30, 4, 1, 4, 2);
profile('badger', 'Borsuk', 3, 10, 20, 2, 1, 4, -1);
profile('boar', 'Dzik', 11, 11, 40, 3, 1, 6, 1, 'slashing');
profile('panther', 'Pantera', 13, 12, 50, 4, 1, 6, 2);
profile('giantBadger', 'Olbrzymi borsuk', 13, 10, 30, 3, 1, 6, 1, 'piercing', 2);
profile('direWolf', 'Wilk straszliwy', 37, 14, 50, 5, 2, 6, 3);
profile('elk', 'Olbrzymi jeleń', 42, 14, 60, 6, 2, 6, 4, 'bludgeoning');
profile('rat', 'Szczur', 1, 10, 20, 0, 1, 4, -1);
profile('owl', 'Sowa', 1, 11, 60, 3, 1, 4, -1, 'slashing', 1, true);
profile('mastiff', 'Mastif', 5, 12, 40, 3, 1, 6, 1);
profile('goat', 'Koza', 4, 10, 40, 3, 1, 4, 1, 'bludgeoning');
profile('giantGoat', 'Olbrzymia koza', 19, 11, 40, 5, 2, 4, 3, 'bludgeoning');
profile('giantBoar', 'Olbrzymi dzik', 42, 12, 40, 5, 2, 6, 3, 'slashing');
profile('lion', 'Lew', 26, 12, 50, 5, 1, 8, 3);
profile('brown', 'Niedźwiedź brunatny', 34, 11, 40, 5, 2, 6, 4, 'slashing', 2);
profile('jackal', 'Szakal', 3, 12, 40, 1, 1, 4, -1);
profile('ape', 'Małpa', 19, 12, 30, 5, 1, 6, 3, 'bludgeoning', 2);
profile('baboon', 'Pawian', 3, 12, 30, 1, 1, 4, -1);
profile('axe', 'Toporodziób', 19, 11, 50, 4, 1, 8, 2, 'slashing');
profile('black', 'Niedźwiedź czarny', 19, 11, 40, 3, 1, 6, 2, 'slashing', 2);
profile('giantWeasel', 'Olbrzymia łasica', 9, 13, 40, 5, 1, 4, 3);
profile('hyena', 'Olbrzymia hiena', 45, 12, 50, 5, 2, 6, 3);
profile('tiger', 'Tygrys', 37, 12, 40, 5, 1, 10, 3);
