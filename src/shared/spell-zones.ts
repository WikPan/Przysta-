import type { Spell } from './characters.js';
import { areaContains, type Area, type Combat } from './combat.js';
import type { Campaign } from './model.js';
import { damageKey } from './progression-schema.js';

export const supports = {
  auto: 'Automatycznie z mapy',
  anchored: 'Między dwiema podporami',
  surface: 'Podłoże, ściana lub sufit · 5 stóp',
  none: 'Bez podparcia · jedna runda',
};
export type Support = keyof typeof supports;
type MapState = {
  scene: Campaign['scene'];
  combat: Combat;
  characters: Pick<
    Campaign['characters'][number],
    'id' | 'creatureType' | 'objectOpen' | 'lifeState'
  >[];
};
export function supportFor(s: MapState, a: Area, choice: Support) {
  if (choice !== 'auto') return choice;
  const size = s.scene.grid.size;
  const points: { x: number; y: number }[] = [];
  const reach = { ...a, sizeFeet: a.sizeFeet + 5 };
  for (const t of s.scene.tokens) {
    if (!t.visible || !areaContains(reach, t, size)) continue;
    const c = s.characters.find((v) => v.id === t.id);
    if (c?.creatureType === 'object' && !c.objectOpen && c.lifeState !== 'dead') points.push(t);
  }
  for (const z of s.combat.zones)
    if (
      z.spellId === 'terrain-stone' &&
      areaContains({ ...a, sizeFeet: a.sizeFeet + z.area.sizeFeet }, z.area, size)
    )
      points.push(z.area);
  if (
    points.some((p) =>
      points.some((q) => q !== p && (p.x - a.x) * (q.x - a.x) + (p.y - a.y) * (q.y - a.y) < 0),
    )
  )
    return 'anchored';
  if (
    (a.altitude ?? 0) > 0 ||
    s.combat.zones.some((z) => z.spellId === 'terrain-gap' && areaContains(z.area, a, size))
  )
    return 'none';
  return 'surface';
}
export function canIgnite(sp: Spell) {
  return (
    sp.kind === 'attack' &&
    sp.targeting.kind === 'creatures' &&
    !sp.separateAttacks &&
    sp.targeting.baseTargets === 1 &&
    damageKey(sp.dice.type) === 'fire' &&
    sp.dice.count > 0
  );
}
export function cellTarget(sp: Spell) {
  return {
    ...sp.targeting,
    kind: 'area' as const,
    shape: 'cube' as const,
    origin: 'point' as const,
    sizeFeet: 5,
    extraSizePerSlot: 0,
    persistent: false,
  };
}
