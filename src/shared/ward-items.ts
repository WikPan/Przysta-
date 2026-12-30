import type { z } from 'zod';
import type { CatalogItem } from './item-catalog.js';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
import { wardSchema, wardText } from './ward.js';
import { newPower, writePowers } from './forge-powers.js';
import { damageTypes } from './progression-schema.js';
export function addWards(items: CatalogItem[], bases: CatalogItem[]) {
  function add(
    id: string,
    name: string,
    slot: InventoryItem['slot'],
    tier: InventoryItem['tier'],
    rules: z.input<typeof wardSchema>,
    base = '',
    attune = true,
  ) {
    const b = bases.find((x) => x.item.id === base),
      ward = wardSchema.parse(rules);
    const item = inventoryItemSchema.parse({
      ...b?.item,
      id,
      name,
      quantity: 1,
      category: b?.item.category ?? 'magic',
      location: 'backpack',
      magicItemId: id,
      requiresAttunement: attune,
      slot,
      tier,
      ward,
      tags: [
        ...(b?.item.tags ?? []),
        'magic',
        'srd-2014',
        ...(base === 'shield' ? ['shield'] : []),
      ],
      description: wardText(ward),
      unitValueGP: 0,
    });
    items.push({
      item,
      armor: b?.armor,
      weapon: b?.weapon
        ? {
            ...b.weapon,
            id,
            name,
            baseType: base,
            attackBonus: 3,
            magical: true,
            damage: { ...b.weapon.damage, bonus: 3 },
          }
        : undefined,
    });
    return item;
  }
  function feat(i: InventoryItem, data: object) {
    i.features.push(
      featureSchema.parse({
        name: i.name,
        id: 'ward-effect',
        enabled: true,
        source: 'item',
        description: i.name,
        ...data,
      }),
    );
  }
  function plus(i: InventoryItem, target: string, value: number) {
    i.bonuses.push({ id: 'gear-' + target, label: i.name, target, value, note: '', enabled: true });
  }
  add(
    'animated-shield',
    'Animowana tarcza',
    'off-hand',
    'very rare',
    { flags: ['animate'], rounds: 10 },
    'shield',
  );
  feat(
    add(
      'invulnerable',
      'Pancerz niewrażliwości',
      'body',
      'legendary',
      { flags: ['impervious'], rounds: 100, max: 1, restore: '1' },
      'plate',
    ),
    { nonmagicalResistances: [...damageTypes] },
  );
  add(
    'arrow-catcher',
    'Tarcza łapiąca strzały',
    'off-hand',
    'rare',
    { flags: ['intercept'], ranged: 2, radius: 5 },
    'shield',
  );
  add('displacement', 'Płaszcz przemieszczenia', 'cloak', 'rare', { flags: ['displace'] });
  add(
    'defender',
    'Obrońca',
    'main-hand',
    'legendary',
    { flags: ['transfer'], bonus: 3 },
    'longsword',
  );
  for (const [color, label, type] of [
    ['black', 'czarna', 'acid'],
    ['blue', 'niebieska', 'lightning'],
    ['brass', 'mosiężna', 'fire'],
    ['bronze', 'brązowa', 'lightning'],
    ['copper', 'miedziana', 'acid'],
    ['gold', 'złota', 'fire'],
    ['green', 'zielona', 'poison'],
    ['red', 'czerwona', 'fire'],
    ['silver', 'srebrna', 'cold'],
    ['white', 'biała', 'cold'],
  ]) {
    const i = add(
      'dragon-' + color,
      'Smocza łuska · ' + label,
      'body',
      'very rare',
      { flags: ['sense', 'dragon'], kind: 'dragon', variant: color, max: 1, restore: '1' },
      'scale-mail',
    );
    feat(i, { damageResistances: [type] });
    plus(i, 'ac', 1);
  }
  add('snaring', 'Rękawice chwytania pocisków', 'hands', 'uncommon', { flags: ['snare'] });
  for (const b of bases.filter(
    (b) => b.armor && b.armor.category !== 'light' && b.item.id !== 'hide',
  ))
    add(
      'mithral-' + b.item.id,
      'Mithral · ' + b.item.name,
      'body',
      'uncommon',
      { flags: ['mithral'] },
      b.item.id,
      false,
    );
  add(
    'periapt-health',
    'Amulet zdrowia przeciw chorobom',
    'neck',
    'uncommon',
    { flags: ['disease'] },
    '',
    false,
  );
  add('ring-evasion', 'Pierścień uniku', 'ring-left', 'rare', {
    flags: ['rescue'],
    filter: 'dex',
    max: 3,
    restore: '1d3',
  });
  add('spell-turning', 'Pierścień odbijania zaklęć', 'ring-left', 'legendary', {
    flags: ['single', 'turn'],
    level: 7,
  });
  for (const [alignment, name] of [
    ['good', 'biała'],
    ['neutral', 'szara'],
    ['evil', 'czarna'],
  ] as const) {
    const i = add('archmagi-' + alignment, 'Szata arcymaga · ' + name, 'body', 'legendary', {
      ac: 15,
      alignment,
    });
    i.attuneClasses = ['sorcerer', 'warlock', 'wizard'];
    feat(i, { magicResistance: true });
    plus(i, 'spellDC', 2);
    plus(i, 'spellAttack', 2);
  }
  add('rod-absorption', 'Berło pochłaniania', 'main-hand', 'very rare', {
    flags: ['energy'],
    initial: 10,
    max: 50,
    level: 5,
  });
  const rod = add('rod-alertness', 'Berło czujności', 'main-hand', 'very rare', {
    flags: ['alert', 'aura', 'reveal'],
    radius: 60,
    bonus: 1,
    rounds: 100,
    max: 1,
    restore: '1',
  });
  Object.assign(
    rod,
    writePowers(
      ['detect-evil-and-good', 'detect-magic', 'detect-poison-and-disease', 'see-invisibility'].map(
        (k, n) => ({ ...newPower(k), cost: 0, shared: n > 0 }),
      ),
    ),
  );
  add('scarab-protection', 'Skarabeusz ochrony', 'neck', 'legendary', {
    flags: ['spellAdv', 'rescue', 'break'],
    max: 12,
    filter: 'necromancy,undead',
  });
  const shield = add(
    'missile-attraction',
    'Tarcza przyciągania pocisków',
    'off-hand',
    'rare',
    { flags: ['attract', 'missile'], radius: 10 },
    'shield',
  );
  shield.curse = { target: 'binding', damage: 'piercing', value: 1, note: 'Przyciąganie pocisków' };
  feat(
    add(
      'spellguard',
      'Tarcza przeciw zaklęciom',
      'off-hand',
      'very rare',
      { flags: ['spellDis'] },
      'shield',
    ),
    { magicResistance: true },
  );
}
