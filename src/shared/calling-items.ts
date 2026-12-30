import type { z } from 'zod';
import { forms } from './called-forms.js';
import { bondSchema, bondLabel } from './bonds.js';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
import type { CatalogItem } from './item-catalog.js';
import { writePowers, newPower } from './forge-powers.js';
export function addCallings(items: CatalogItem[]) {
  function add(id: string, name: string, tier: InventoryItem['tier'], extra: object = {}) {
    const item = inventoryItemSchema.parse({
      name,
      id,
      magicItemId: id,
      category: 'magic',
      quantity: 1,
      location: 'backpack',
      slot: 'other',
      tier,
      unitValueGP: 0,
      weight: 1,
      tags: ['magic', 'srd-2014'],
      ...extra,
    });
    items.push({ item });
    return item;
  }
  function trait(i: InventoryItem, data: object) {
    i.features.push(
      featureSchema.parse({
        id: 'relic-effect',
        name: i.name,
        source: 'item',
        enabled: true,
        description: i.name,
        ...data,
      }),
    );
  }
  function call(
    id: string,
    name: string,
    key: string,
    minutes: number,
    opts: z.input<typeof bondSchema>,
    tier: InventoryItem['tier'] = 'rare',
    max = 1,
    extra: object = {},
  ) {
    const f = forms[key],
      bond = bondSchema.parse({ multi: f.multi, flight: f.flight, ...opts });
    return add(id, name, tier, {
      calling: {
        form: key,
        template: f.template,
        bond,
        minutes,
        max,
        remaining: max,
        cost: 'action',
        mode: bond.group.length ? 'after-owner' : 'own',
        recharge: bond.days || bond.consume || bond.refillReturn ? 'none' : 'dawn',
      },
      description: bondLabel(bond) + ' · ' + f.template.description,
      ...extra,
    });
  }
  call(
    'apparatus-crab',
    'Mechaniczny krab',
    'crab',
    1,
    {
      end: 'indefinite',
      refillReturn: true,
      breaks: true,
      requirement: 'MG rozlicza załogę, dźwignie i zapas powietrza.',
    },
    'legendary',
    1,
    { weight: 500 },
  );
  for (const [id, name, list] of [
    ['gray', 'szary', 'weasel giantRat badger boar panther giantBadger direWolf elk'],
    ['rust', 'rdzawy', 'rat owl mastiff goat giantGoat giantBoar lion brown'],
    ['tan', 'piaskowy', 'jackal ape baboon axe black giantWeasel hyena tiger'],
  ]) {
    const group = list.split(' ');
    call(
      'bag-' + id,
      'Worek sztuczek · ' + name,
      group[0],
      1,
      { group, end: 'dawn', parallel: true, order: 'bonus' },
      'uncommon',
      3,
    );
  }
  for (const [id, name, color, req, lang] of [
    ['water', 'Misa dowodzenia wodą', 'Szafir', 'Misa pełna wody', 'Aquan'],
    ['fire', 'Palenisko dowodzenia ogniem', 'Korund', 'Płonący ogień', 'Ignan'],
    ['air', 'Kadzielnica powietrza', 'Szafir błękitny', 'Płonące kadzidło', 'Auran'],
    ['earth', 'Kamień kierowania ziemią', 'Szmaragd', 'Kamień w dłoni na ziemi', 'Terran'],
  ]) {
    call('vessel-' + id, name, id, 60, { control: 'release', requirement: req });
    call(
      'gem-' + id,
      'Klejnot żywiołu · ' +
        (id === 'water' ? 'Szmaragd' : id === 'earth' ? 'Żółty diament' : color),
      id,
      60,
      { control: 'release', consume: true },
      'uncommon',
    );
    for (const awakened of [false, true]) {
      const keys: Record<string, [string, number][]> = {
        air: [
          ['chain-lightning', 3],
          ['gust-of-wind', 2],
          ['wind-wall', 1],
        ],
        water: [
          ['create-or-destroy-water', 1],
          ['control-water', 3],
          ['ice-storm', 2],
          ['wall-of-ice', 3],
        ],
        earth: [
          ['stone-shape', 2],
          ['stoneskin', 3],
          ['wall-of-stone', 3],
        ],
        fire: [
          ['burning-hands', 1],
          ['fireball', 2],
          ['wall-of-fire', 3],
        ],
      };
      const spells: [string, number][] = [['dominate-monster', 2], ...(awakened ? keys[id] : [])];
      const i = add(
        'command-' + id + (awakened ? '-awakened' : ''),
        'Pierścień żywiołów · ' +
          forms[id].template.name.slice(9) +
          (awakened ? ' · przebudzony' : ''),
        'legendary',
        {
          slot: 'ring-left',
          requiresAttunement: true,
          description:
            lang +
            ' · Po pomocy w zabiciu właściwego żywiołaka MG zamienia pierścień na przebudzony.',
          travel:
            id === 'water'
              ? { flags: awakened ? ['water', 'air', 'swimmer'] : ['water'] }
              : id === 'earth'
                ? { flags: ['terrain'] }
                : id === 'air'
                  ? { descent: 60, flags: awakened ? ['walkFlight'] : [] }
                  : undefined,
          ...writePowers(
            spells.map(([key, cost], n) => ({
              ...newPower(key),
              shared: n > 0,
              max: 5,
              restore: 5,
              recovery: '1d4+1',
              cost,
              mode: 'fixed',
              dc: 17,
            })),
          ),
        },
      );
      i.customTags = ['command-' + id];
      trait(i, {
        damageResistances:
          id === 'fire' && !awakened
            ? ['fire']
            : id === 'air' && awakened
              ? ['lightning']
              : id === 'earth' && awakened
                ? ['acid']
                : [],
        damageImmunities: id === 'fire' && awakened ? ['fire'] : [],
      });
    }
  }
  for (const alignment of ['good', 'neutral', 'evil']) {
    const i = add(
      'candle-' + alignment,
      'Świeca przywołania · ' +
        ({ good: 'dobro', neutral: 'neutralność', evil: 'zło' } as Record<string, string>)[
          alignment
        ],
      'very rare',
      {
        requiresAttunement: true,
        description: 'Zgodny charakter w świetle daje przewagę. Alternatywną bramę otwiera MG.',
      },
    );
    trait(i, { light: { bright: 0, dim: 30, cost: 'action', alignment, minutes: 240 } });
  }
  const cloak = add('bat-cloak', 'Płaszcz nietoperza', 'rare', {
    slot: 'cloak',
    requiresAttunement: true,
    travel: { cost: 'free', fly: 40 },
    transformation: {
      form: 'bat',
      minutes: 60,
      max: 1,
      remaining: 1,
      cost: 'action',
      recharge: 'dawn',
      bond: { control: 'focus', requirement: 'Półmrok lub ciemność. Lot wymaga obu dłoni.' },
    },
    customTags: ['edge-stealth'],
  });
  cloak.description = 'Przewaga w skradaniu. Lot w ciemności lub półmroku, obie dłonie zajęte.';
  call(
    'efreet-bottle',
    'Butelka ifryta',
    'efreet',
    60,
    {
      control: 'bottle',
      days: 1,
      requirement: 'Pierwsze otwarcie rozstrzyga k100. Życzenia realizuje MG.',
    },
    'very rare',
  );
  for (const [id, name, key, hours, days, count] of [
    ['bronze', 'Gryf z brązu', 'griffon', 6, 5, 1],
    ['ebony', 'Hebanowa mucha', 'fly', 12, 2, 1],
    ['gold', 'Złote lwy', 'lion', 1, 7, 2],
    ['travel', 'Koza podróżna', 'horse', 24, 7, 1],
    ['work', 'Koza trudu', 'giantGoat', 3, 30, 1],
    ['terror', 'Koza grozy', 'giantGoat', 3, 15, 1],
    ['marble', 'Marmurowy słoń', 'elephant', 24, 7, 1],
    ['obsidian', 'Obsydianowy rumak', 'nightmare', 24, 5, 1],
    ['onyx', 'Onyksowy pies', 'mastiff', 6, 7, 1],
    ['owl', 'Serpentynowa sowa', 'giantowl', 8, 2, 1],
    ['silver', 'Srebrny kruk', 'raven', 12, 2, 1],
  ] as const) {
    const i = call(
      'figurine-' + id,
      'Figurka · ' + name,
      key,
      hours * 60,
      { days, count, requirement: 'MG rozlicza specjalne zdolności figurki.' },
      id === 'silver' ? 'uncommon' : id === 'obsidian' ? 'very rare' : 'rare',
    );
    if (id === 'terror') i.calling!.template!.weapons = [];
  }
  for (const [id, name, dice, count, requirement] of [
    ['silver', 'srebrny', 2, 2, ''],
    ['brass', 'mosiężny', 3, 3, 'Biegłość we wszystkich broniach prostych'],
    ['bronze', 'brązowy', 4, 4, 'Biegłość we wszystkich pancerzach średnich'],
    ['iron', 'żelazny', 5, 4, 'Biegłość we wszystkich broniach żołnierskich'],
  ] as const)
    call(
      'valhalla-' + id,
      'Róg Walhalli · ' + name,
      'berserker',
      60,
      {
        days: 7,
        dice,
        count,
        requirement,
        training: dice === 3 ? 'simple' : dice === 4 ? 'medium' : dice === 5 ? 'martial' : 'none',
      },
      dice === 5 ? 'legendary' : dice === 4 ? 'very rare' : 'rare',
    );
  for (const [id, buildDays, gold] of [
    ['clay', 30, 65000],
    ['flesh', 60, 50000],
    ['iron', 120, 100000],
    ['stone', 90, 80000],
  ] as const)
    call(
      'manual-' + id,
      'Podręcznik · ' + forms[id].template.name,
      id,
      1,
      {
        buildDays,
        slotCount: 2,
        slotLevel: 5,
        backlash: 6,
        gold,
        consume: true,
        end: 'indefinite',
        requirement: 'Dwa sloty 5. kręgu. Po upływie czasu dokończ budowę.',
      },
      'very rare',
    );
  call(
    'pipes-rats',
    'Piszczałki szczurów',
    'swarm',
    1,
    {
      control: 'dm',
      training: 'wind',
      bothActions: true,
      perCharge: true,
      parallel: true,
      restoreDie: 3,
      end: 'indefinite',
      requirement: 'Instrumenty dęte. MG ocenia dostępność szczurów i przejęcie kontroli.',
    },
    'uncommon',
    3,
    { requiresAttunement: true },
  );
  call(
    'djinni-ring',
    'Pierścień dżina',
    'djinni',
    60,
    { days: 1, control: 'focus', breaks: true },
    'legendary',
    1,
    { slot: 'ring-left', requiresAttunement: true },
  );
  call(
    'python-staff',
    'Kostur pytona',
    'python',
    1,
    { bonusReturn: true, refillReturn: true, breaks: true, end: 'indefinite', range: 60 },
    'uncommon',
    1,
    { requiresAttunement: true, slot: 'main-hand', attuneClasses: ['cleric', 'druid', 'warlock'] },
  );
}
