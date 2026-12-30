import { activeBenefitItems, ancestryKey, type Feature } from './character-extras.js';
import type { Character } from './characters.js';

export function regenerationText(r: NonNullable<Feature['regeneration']>) {
  return (r.sides ? r.amount + 'd' + r.sides : r.amount) + ' HP co ' + r.minutes + ' min';
}

export function regenerationSources(c: Character) {
  return activeBenefitItems(c).flatMap((item) =>
    item.features.flatMap((f) => {
      const rule = f.regeneration;
      if (!rule || !f.enabled || f.exceptRace === ancestryKey(c)) return [];
      const key = JSON.stringify([item.id, f.id, rule.minutes, rule.amount, rule.sides]);
      return [{ key, rule, name: item.name }];
    }),
  );
}

export function retainTimers(c: Character, previous: Character) {
  syncInjuries(c, previous);
  const active = new Set(regenerationSources(c).map((s) => s.key));
  c.regenerationTimers = previous.regenerationTimers?.filter((t) => active.has(t.key));
}

export function regrowthText(r: NonNullable<Feature['regrowth']>) {
  return (
    (r.sides ? '1d' + r.sides + (r.bonus ? ' + ' + r.bonus : '') : r.bonus) +
    ' ' +
    { days: 'dni', hours: 'godz.', minutes: 'min' }[r.unit]
  );
}
export function regrowthSources(c: Character) {
  return activeBenefitItems(c).flatMap((i) =>
    i.features.flatMap((f) => {
      const rule = f.regrowth;
      if (!rule || !f.enabled || f.exceptRace === ancestryKey(c)) return [];
      return [
        {
          name: i.name,
          rule,
          key: JSON.stringify([i.id, f.id, rule.unit, rule.sides, rule.bonus]),
        },
      ];
    }),
  );
}
export function interruptRegrowth(c: Character) {
  for (const injury of c.injuries ?? []) if (injury.duration) injury.remaining = injury.duration;
}
export function syncInjuries(c: Character, previous: Character) {
  c.injuries = structuredClone(previous.injuries);
  if (!c.injuries?.length) return;
  const sources = regrowthSources(c);
  for (const wound of c.injuries)
    if (!c.hp.current || !sources.some((s) => s.key === wound.source))
      wound.remaining = wound.duration;
}
