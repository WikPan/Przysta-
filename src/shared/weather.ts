import type { Combat } from './combat.js';
export const weatherNames = [
  'bezchmurnie',
  'deszcz',
  'śnieg',
  'burza',
  'mgła',
  'wiatr',
  'mróz',
  'zamieć',
  'ulewa',
] as const;
export function weatherRules(w?: Combat['currentWeather']) {
  return {
    wind: w === 'wiatr' || w === 'burza' || w === 'zamieć',
    snow: w === 'śnieg' || w === 'zamieć',
    extremeCold: w === 'mróz' || w === 'zamieć',
    visibility:
      w === 'mgła' ? 5 : w === 'zamieć' ? 10 : w === 'ulewa' || w === 'burza' ? 30 : Infinity,
    extinguish: w === 'deszcz' || w === 'burza' || w === 'ulewa' || w === 'zamieć',
  };
}
export const groundNames = {
  snow: 'Zaspa',
  ice: 'Śliski lód',
  rough: 'Trudny teren',
  fog: 'Gęsta mgła',
};
export type GroundKind = keyof typeof groundNames;
export function fields(combat: Combat) {
  return [
    ...combat.zones.map((z) => (z.ground ? { ...z, spellId: z.ground } : z)),
    ...combat.concentrations.flatMap((e) => {
      if (!e.area) return [];
      const kind = Object.keys(groundNames).find((k) => e.tags?.includes('terrain-' + k));
      return kind
        ? [
            {
              area: e.area,
              burns: e.burns,
              web: e.tags?.includes('web'),
              spellId: 'terrain-' + kind,
              slipDC: Number(e.tags?.find((t) => t.startsWith('slip-'))?.slice(5)) || 10,
            },
          ]
        : [];
    }),
  ];
}

type Point = { x: number; y: number; altitude?: number };
export function sheltered(combat: Combat, size: number, at: Point, end = at) {
  return combat.zones.some(
    (z) =>
      z.spellId === 'terrain-shelter' &&
      [at, end].every(
        (p) =>
          Math.max(Math.abs(p.x - z.area.x), Math.abs(p.y - z.area.y)) * 10 <=
            size * z.area.sizeFeet && (p.altitude ?? 0) < z.area.sizeFeet,
      ),
  );
}
export function extinguishExposed(combat: Combat, size: number) {
  if (weatherRules(combat.currentWeather).extinguish)
    combat.zones = combat.zones.filter(
      (z) => z.spellId !== 'small-fire' || sheltered(combat, size, z.area),
    );
}
