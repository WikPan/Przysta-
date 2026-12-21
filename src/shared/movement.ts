import type { Scene } from './model.js';
import type { Combat, Area } from './combat.js';
import { feetDistance } from './combat.js';
type Point = { x: number; y: number; altitude?: number };
function insideInterval(area: Area, from: Point, to: Point, size: number): [number, number] | null {
  if (area.shape !== 'circle') return null;
  const dx = to.x - from.x,
    dy = to.y - from.y,
    x = from.x - area.x,
    y = from.y - area.y,
    r = (area.sizeFeet * size) / 5,
    a = dx * dx + dy * dy;
  if (!a) return null;
  const b = 2 * (x * dx + y * dy),
    c = x * x + y * y - r * r,
    disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const lo = Math.max(0, (-b - Math.sqrt(disc)) / (2 * a)),
    hi = Math.min(1, (-b + Math.sqrt(disc)) / (2 * a));
  return hi > lo ? [lo, hi] : null;
}
export function movementTrace(
  scene: Scene,
  combat: Combat,
  from: Point,
  to: Point,
  flying = false,
  ignoreDifficultTerrain = false,
) {
  const distance = feetDistance(
      from,
      { ...to, altitude: to.altitude ?? from.altitude },
      scene.grid.size,
    ),
    intervals: [number, number][] = [],
    zones: { id: string; distance: number }[] = [];
  if (!flying)
    for (const effect of combat.concentrations)
      if (effect.area && effect.tags?.includes('spike-growth')) {
        const interval = insideInterval(effect.area, from, to, scene.grid.size);
        if (interval) {
          intervals.push(interval);
          zones.push({ id: effect.id, distance: (interval[1] - interval[0]) * distance });
        }
      }
  intervals.sort((a, b) => a[0] - b[0]);
  let covered = 0,
    lastEnd = -1;
  for (const [lo, hi] of intervals) {
    covered += Math.max(0, hi - Math.max(lastEnd, lo));
    lastEnd = Math.max(lastEnd, hi);
  }
  return { distance, cost: distance * (1 + (ignoreDifficultTerrain ? 0 : covered)), zones };
}
