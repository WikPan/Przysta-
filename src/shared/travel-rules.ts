import { wildForms } from './beast-forms.js';
import { domainPower } from './domain-powers.js';
import { abilityScore, ancestryKey } from './character-extras.js';
import type { Character } from './characters.js';
import { activeBenefitItems } from './character-extras.js';
import type { Travel } from './travel.js';
export function modes(c: Character) {
  return activeBenefitItems(c).flatMap((i) => {
    const p = i.travel;
    return p &&
      (!p.hp || (i.journey?.damage ?? 0) < p.hp) &&
      (p.cost === 'passive' || i.journey?.on) &&
      (!p.flags.includes('hooves') || c.terrain?.hooves)
      ? [p]
      : [];
  });
}
export const hasTravel = (c: Character, k: Travel['flags'][number]) =>
  modes(c).some((p) => p.flags.includes(k));
export const flightGear = (p: Travel) => !!p.fly || p.flags.includes('walkFlight');
export const airGear = (c: Character) => modes(c).find(flightGear);
export function travelSpeed(c: Character, walk: number) {
  const ps = modes(c),
    s = c.terrain?.surface;
  const str = abilityScore(c, 'str');
  const armorPenalty =
    ancestryKey(c) !== 'dwarf' &&
    activeBenefitItems(c).some(
      (i) =>
        i.armorProfile &&
        !i.ward?.flags.includes('mithral') &&
        i.tags?.some((t) => t.startsWith('strength-') && Number(t.slice(9)) > str),
    )
      ? 10
      : 0;
  const base =
    Math.max(
      0,
      walk +
        ps.reduce((a, p) => a + p.walk, 0) -
        (hasTravel(c, 'load') ? 0 : Math.max(armorPenalty, c.terrain?.penalty ?? 0)),
    ) * Math.max(1, ...ps.map((p) => p.multiplier));
  const f = airGear(c);
  if (f) return f.slowAt && (c.terrain?.weight ?? 0) > f.slowAt ? f.slowSpeed : f.fly || base;
  if (s === 'water' && c.wildShape) {
    const swim = wildForms.find((f) => f.id === c.wildShape?.formId)?.swim;
    if (swim) return swim;
  }
  if (s === 'water' && !hasTravel(c, 'water')) return Math.max(0, ...ps.map((p) => p.swim)) || base;
  if (s === 'wall' || s === 'climb' || s === 'slick')
    return Math.max(0, ...ps.map((p) => p.climb)) || base;
  return base;
}
export function terrainCost(
  c: Character,
  d: number,
  cost: number,
  air: boolean,
  free: boolean,
  waterFeet = 0,
) {
  if (air) return cost;
  const s = c.terrain?.surface,
    ps = modes(c),
    flag = (k: Travel['flags'][number]) => ps.some((p) => p.flags.includes(k));
  if (flag('terrain') || free) cost = d;
  else if (
    s === 'web' ||
    (!domainPower(c, 'strideLand') && (s === 'rough' || (s === 'snow' && !flag('snow'))))
  )
    cost = Math.max(cost, d * 2);
  if (
    (s === 'water' || waterFeet > 0) &&
    !wildForms.some((f) => f.id === c.wildShape?.formId && f.swim) &&
    !c.modifiers.some((m) => m.id === 'effect:alterSwim') &&
    !flag('water') &&
    !ps.some((p) => p.swim || p.flags.includes('swimmer'))
  )
    cost += s === 'water' ? d : waterFeet;
  if (
    s === 'climb' &&
    !domainPower(c, 'secondStory') &&
    !ps.some((p) => p.climb || p.flags.includes('climber')) &&
    !c.modifiers.some((m) => m.id === 'effect:climb')
  )
    cost += d;
  return cost;
}
