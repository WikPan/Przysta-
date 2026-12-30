import { z } from 'zod';
import type { InventoryItem } from './character-extras.js';
import { damageTypes } from './progression-schema.js';
export const effects = {
  healing: 'Leczenie',
  temp: 'Tymczasowe HP',
  cleanse: 'Usuń zatrucie i choroby',
  blessed: 'Błogosławieństwo',
  haste: 'Przyspieszenie',
  flying: 'Lot z prędkością chodu',
  enlarged: 'Powiększenie',
  reduced: 'Pomniejszenie',
  invisible: 'Niewidzialność',
  resistance: 'Odporność',
  score: 'Minimum cechy',
  climb: 'Wspinaczka',
  water: 'Oddychanie wodą',
  gas: 'Postać gazowa',
  freedom: 'Swoboda ruchu',
  ethereal: 'Eteryczność',
  coat: 'Premia do broni lub amunicji',
  poison: 'Malejące obrażenia',
  choke: 'Duszenie',
  love: 'Zauroczenie po wskazaniu',
  animal: 'Przyjaźń zwierząt',
  mind: 'Czytanie myśli',
  sensor: 'Zdalny zmysł',
};
export type DoseKind = keyof typeof effects;
export const modes = {
  self: 'Na siebie',
  touch: 'Dotyk · do 5 stóp',
  area: 'W promieniu',
  gear: 'Broń lub amunicja',
};
export const doseEffect = z.object({
  kind: z.enum(Object.keys(effects) as [DoseKind, ...DoseKind[]]),
  rounds: z.number().int().min(1).max(14400).default(600),
  durationDice: z.enum(['1', '1d4', '2d4', '1d6', '1d8', '1d10']).default('1'),
  value: z.number().int().min(1).max(30).default(10),
  dc: z.number().int().min(1).max(40).default(13),
  ability: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).default('str'),
  damage: z.enum(damageTypes).default('poison'),
  dice: z.string().min(1).max(40).default('2d8+2'),
  breakOnAction: z.boolean().default(true),
});
export type DoseEffect = z.infer<typeof doseEffect>;
export const mixSchema = z.object({
  mode: z.enum(['self', 'touch', 'area', 'gear']).default('self'),
  radius: z.number().int().min(1).max(500).default(10),
  prep: z.number().int().min(0).max(60).default(0),
  scalable: z.boolean().default(false),
  spill: z.boolean().default(false),
  parts: z.array(doseEffect).min(1).max(12),
});
export type Mix = z.infer<typeof mixSchema>;
export const instant = ['cleanse', 'healing', 'poison', 'choke'];
export function describeDose(p: DoseEffect) {
  return [
    effects[p.kind],
    p.kind === 'healing' || p.kind === 'poison'
      ? p.dice
      : p.kind === 'score'
        ? p.ability.toUpperCase() + ' ' + p.value
        : p.kind === 'temp'
          ? p.value
          : p.kind === 'coat'
            ? '+' + p.value
            : '',
    instant.includes(p.kind)
      ? ''
      : (p.durationDice === '1' ? '' : p.durationDice + ' × ') + p.rounds + ' rund',
  ]
    .filter(Boolean)
    .join(' · ');
}
export function mixtures() {
  const result: Partial<InventoryItem>[] = [];
  type P = z.input<typeof doseEffect>;
  const part = (kind: DoseKind, o: Partial<P> = {}): P => ({ kind, ...o });
  function add(
    id: string,
    name: string,
    tier: InventoryItem['tier'],
    parts: P[],
    options: Partial<z.input<typeof mixSchema>> = {},
  ) {
    const mix = mixSchema.parse({ ...options, parts });
    result.push({
      id,
      name,
      tier,
      tags: ['magic', 'srd-2014', 'consumable'],
      description: mix.parts.map(describeDose).join(' / '),
      consumable: { kind: 'mix', expression: '1d4', cost: 'action', mix },
    });
  }
  add(
    'dust-disappearance',
    'Pył znikania',
    'uncommon',
    [part('invisible', { durationDice: '2d4', rounds: 10 })],
    { mode: 'area', radius: 10 },
  );
  add('dust-sneezing', 'Pył kichania i duszenia', 'uncommon', [part('choke', { dc: 15 })], {
    mode: 'area',
    radius: 30,
  });
  add('oil-etherealness', 'Olej eteryczności', 'rare', [part('ethereal')], {
    mode: 'touch',
    prep: 10,
    scalable: true,
  });
  add('oil-sharpness', 'Olej ostrości', 'very rare', [part('coat', { value: 3 })], {
    mode: 'gear',
    prep: 1,
  });
  add('oil-slipperiness', 'Śliski olej', 'uncommon', [part('freedom', { rounds: 4800 })], {
    mode: 'touch',
    prep: 10,
    spill: true,
    scalable: true,
  });
  add('philter-love', 'Napój miłości', 'uncommon', [part('love', { rounds: 100 })]);
  add('potion-animal-friendship', 'Mikstura przyjaźni zwierząt', 'uncommon', [part('animal')]);
  add('potion-clairvoyance', 'Mikstura jasnowidzenia', 'rare', [part('sensor', { rounds: 100 })]);
  add('potion-climbing', 'Mikstura wspinaczki', 'common', [part('climb')]);
  add('potion-diminution', 'Mikstura pomniejszenia', 'rare', [
    part('reduced', { durationDice: '1d4' }),
  ]);
  add('potion-flying', 'Mikstura lotu', 'very rare', [part('flying')]);
  add('potion-gas', 'Mikstura postaci gazowej', 'rare', [part('gas')]);
  for (const [giant, value, tier] of [
    ['wzgórz', 21, 'uncommon'],
    ['mrozu', 23, 'rare'],
    ['kamienia', 23, 'rare'],
    ['ognia', 25, 'rare'],
    ['chmur', 27, 'very rare'],
    ['burzy', 29, 'legendary'],
  ] as const)
    add(
      'potion-strength-' +
        ['hill', 'frost', 'stone', 'fire', 'cloud', 'storm'][
          ['wzgórz', 'mrozu', 'kamienia', 'ognia', 'chmur', 'burzy'].indexOf(giant)
        ],
      'Mikstura siły olbrzyma ' + giant,
      tier,
      [part('score', { value })],
    );
  add('potion-growth', 'Mikstura powiększenia', 'uncommon', [
    part('enlarged', { durationDice: '1d4' }),
  ]);
  add('potion-heroism', 'Mikstura heroizmu', 'rare', [part('blessed'), part('temp')]);
  add('potion-invisibility', 'Mikstura niewidzialności', 'very rare', [part('invisible')]);
  add('potion-mind', 'Mikstura czytania myśli', 'rare', [part('mind', { rounds: 10 })]);
  add('potion-poison', 'Mikstura trucizny', 'uncommon', [part('poison', { dice: '3d6' })]);
  add('potion-speed', 'Mikstura szybkości', 'very rare', [part('haste', { rounds: 10 })]);
  add('potion-water', 'Mikstura oddychania wodą', 'uncommon', [part('water')]);
  add(
    'restorative-ointment',
    'Maść regenerująca · dawka',
    'uncommon',
    [part('healing'), part('cleanse')],
    { mode: 'touch' },
  );
  return result;
}
