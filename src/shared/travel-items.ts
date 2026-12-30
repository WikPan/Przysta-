import type { z } from 'zod';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
import { newPower, writePowers } from './forge-powers.js';
import type { CatalogItem } from './item-catalog.js';
import { travelSchema, travelSummary } from './travel.js';
export function addTravel(items: CatalogItem[]) {
  function add(
    id: string,
    name: string,
    slot: InventoryItem['slot'],
    opts: z.input<typeof travelSchema>,
    attune = true,
    tier: InventoryItem['tier'] = 'uncommon',
    resist?: 'poison' | 'cold',
  ) {
    const travel = travelSchema.parse(opts);
    const old = items.find((v) => v.item.id === id);
    if (old) {
      old.item.travel = travel;
      old.item.description =
        travelSummary(travel) +
        (id === 'boots-striding'
          ? ' · chód min. 30, skok ×3'
          : id === 'gloves-swimming'
            ? ' · Atletyka +5'
            : '');
      return old.item;
    }
    const item = inventoryItemSchema.parse({
      name,
      id,
      magicItemId: id,
      category: 'magic',
      quantity: 1,
      location: 'backpack',
      slot,
      requiresAttunement: attune,
      tier,
      weight: ['rope-climbing', 'broom-flying'].includes(id) ? 3 : 0,
      unitValueGP: 0,
      travel,
      tags: ['srd-2014', 'magic'],
      description: travelSummary(travel),
      features: resist
        ? [
            featureSchema.parse({
              name: 'Odporność',
              enabled: true,
              id: 'travel-resist',
              source: 'item',
              description: 'Ochrona',
              damageResistances: [resist],
            }),
          ]
        : [],
    });
    items.push({ item });
    return item;
  }
  add('boots-striding', '', 'feet', { flags: ['load'] });
  add('boots-winter', '', 'feet', { cold: 50, clothing: 100, flags: ['snow'] });
  add('gloves-swimming', '', 'hands', { flags: ['swimmer', 'climber'] });
  add('ring-warmth', 'Pierścień ciepła', 'ring-left', { cold: 50 }, true, 'uncommon', 'cold');
  add(
    'boots-levitation',
    'Buty lewitacji',
    'feet',
    { cost: 'action', fly: 20, minutes: 10, limit: 500, flags: ['levitate'] },
    true,
    'rare',
  );
  add(
    'boots-speed',
    'Buty szybkości',
    'feet',
    { cost: 'bonus', multiplier: 2, minutes: 10, rest: true, flags: ['evade'] },
    true,
    'rare',
  );
  add(
    'broom-flying',
    'Latająca miotła',
    'other',
    { cost: 'free', fly: 50, slowAt: 200, slowSpeed: 30, limit: 400 },
    false,
  );
  for (const [size, weight, fly] of [
    ['3×5', 200, 80],
    ['4×6', 400, 60],
    ['5×7', 600, 40],
    ['6×9', 800, 30],
  ] as const)
    add(
      'carpet-' + weight,
      'Latający dywan ' + size + ' stóp',
      'other',
      { cost: 'action', fly, slowAt: weight, limit: weight * 2, slowSpeed: fly / 2 },
      false,
      'very rare',
    );
  const spider = add(
    'cloak-arachnida',
    'Płaszcz pająka',
    'cloak',
    { flags: ['walls', 'web', 'climber'] },
    true,
    'very rare',
    'poison',
  );
  Object.assign(spider, writePowers([{ ...newPower('web'), mode: 'fixed', dc: 13, areaFeet: 40 }]));
  add('cloak-manta', 'Płaszcz manty', 'cloak', { cost: 'action', swim: 60, flags: ['air'] }, false);
  add(
    'shoes-zephyr',
    'Podkowy zefiru',
    'feet',
    { march: 12, flags: ['water', 'terrain', 'tracks', 'hooves'] },
    false,
    'very rare',
  );
  add('shoes-speed', 'Podkowy szybkości', 'feet', { walk: 30, flags: ['hooves'] }, false, 'rare');
  add('necklace-adaptation', 'Naszyjnik adaptacji', 'neck', { flags: ['allAir', 'gas'] });
  add('ring-feather', 'Pierścień powolnego spadania', 'ring-left', { descent: 60 }, true, 'rare');
  add('ring-swim', 'Pierścień pływania', 'ring-left', { swim: 40 }, false);
  add('ring-water', 'Pierścień chodzenia po wodzie', 'ring-left', { flags: ['water'] }, false);
  add(
    'rope-climbing',
    'Lina wspinaczki',
    'other',
    { rope: 60, shorter: 10, ac: 20, hp: 20, repair: 5, step: 10, limit: 3000, cost: 'action' },
    false,
  );
  add('slippers-spider', 'Pajęcze pantofle', 'feet', { flags: ['walls', 'climber', 'dry'] });
  add('winged-boots', 'Skrzydlate buty', 'feet', {
    cost: 'free',
    minutes: 240,
    minimum: 1,
    recharge: 120,
    idleHours: 12,
    descent: 30,
    flags: ['walkFlight'],
  });
  add(
    'wings-flying',
    'Skrzydła latania',
    'cloak',
    { cost: 'action', fly: 60, minutes: 60, cooldownDie: '12' },
    true,
    'rare',
  );
}
