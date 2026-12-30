import { z } from 'zod';
const n = (max = 1000) => z.number().int().min(0).max(max).default(0);
export const grounds = {
  ground: 'Ziemia',
  snow: 'Śnieg / lód',
  water: 'Woda',
  climb: 'Wspinaczka',
  wall: 'Ściana / sufit',
  slick: 'Śliska ściana',
  web: 'Sieć',
  rough: 'Trudny teren',
  liquid: 'Inna ciecz',
};
export const surface = z.enum(
  Object.keys(grounds) as [keyof typeof grounds, ...(keyof typeof grounds)[]],
);
export const travelSchema = z.object({
  cost: z.enum(['passive', 'free', 'action', 'bonus']).default('passive'),
  walk: n(),
  multiplier: z.number().int().min(1).max(5).default(1),
  fly: n(),
  swim: n(),
  climb: n(),
  minutes: n(1440),
  minimum: n(),
  rest: z.boolean().default(false),
  recharge: n(1440),
  idleHours: n(),
  cooldownDie: z.enum(['0', '4', '6', '8', '10', '12', '20']).default('0'),
  limit: n(10000),
  slowAt: n(10000),
  slowSpeed: n(),
  descent: n(),
  cold: n(),
  clothing: n(),
  rope: n(),
  step: n(),
  shorter: n(),
  ac: n(50),
  hp: n(),
  repair: n(1440),
  march: n(),
  flags: z
    .array(
      z.enum([
        'walkFlight',
        'levitate',
        'evade',
        'web',
        'snow',
        'terrain',
        'water',
        'air',
        'allAir',
        'gas',
        'swimmer',
        'climber',
        'walls',
        'dry',
        'tracks',
        'load',
        'hooves',
      ]),
    )
    .default([]),
});
export const flagLabels = {
  walkFlight: 'Lot równy chodowi',
  levitate: 'Lewitacja z koncentracją',
  evade: 'Utrudnij ataki okazyjne',
  web: 'Odporność na uwięzienie w sieci',
  snow: 'Ignoruj śnieg i lód',
  terrain: 'Pomijaj trudny teren',
  water: 'Chód po cieczach',
  air: 'Oddech pod wodą',
  allAir: 'Oddech wszędzie',
  gas: 'Przewaga przeciw gazom',
  swimmer: 'Pływanie bez dopłaty',
  climber: 'Wspinaczka bez dopłaty',
  walls: 'Ściany i sufity',
  dry: 'Tylko nieśliskie ściany',
  tracks: 'Bez śladów',
  load: 'Pomiń karę obciążenia',
  hooves: 'Wymaga kopyt',
};
export type Travel = z.infer<typeof travelSchema>;
export const journey = z.object({
  on: z.boolean().default(false),
  spent: n(14400),
  elapsed: n(14400),
  idle: n(600000),
  wait: n(600000),
  damage: n(),
  repairTime: n(14400),
  length: n(),
  goal: n(),
  knots: z.boolean().default(false),
  tied: z.boolean().default(false),
});
export const landscape = z.object({
  surface: surface.default('ground'),
  weight: n(10000),
  penalty: n(),
  hooves: z.boolean().default(false),
  descending: n(),
  remaining: n(10000),
});
export const travelInput = z.object({
  op: z.enum([
    'toggle',
    'terrain',
    'knots',
    'extend',
    'damage',
    'swim',
    'tie',
    'cold',
    'gas',
    'breath',
    'march',
    'climb',
    'jump',
  ]),
  id: z.string().max(120).default(''),
  surface: surface.optional(),
  amount: z.number().int().min(0).max(10000).default(0),
  penalty: n(),
  hooves: z.boolean().default(false),
  heavy: z.boolean().default(false),
});
export function travelSummary(p: Travel) {
  return [
    ...p.flags.map((f) => flagLabels[f]),
    ...(
      [
        ['Chód +', p.walk],
        ['Lot', p.fly],
        ['Pływanie', p.swim],
        ['Wspinaczka', p.climb],
        ['Spadanie', p.descent],
        ['Lina', p.rope],
      ] as const
    )
      .filter((x) => x[1])
      .map(([l, v]) => l + ' ' + v + ' stóp'),
    p.multiplier > 1 ? 'Chód ×' + p.multiplier : '',
    p.minutes ? p.minutes + ' min' : '',
    p.limit ? p.limit + ' lb' : '',
    p.cold ? 'do −' + p.cold + ' °F' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
