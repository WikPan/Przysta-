import type { Campaign } from './model.js';
type Point = { x: number; y: number; altitude?: number; id?: string };
export type Cut = { x: number; y: number; z: number; span: number };
export function cutout(cuts: Cut[], x: number, y: number, z: number) {
  return cuts.some(
    (c) =>
      x >= c.x && x < c.x + c.span && y >= c.y && y < c.y + c.span && z >= c.z && z < c.z + c.span,
  );
}
// The segment and each remaining solid cell share the object's local grid.
export function solidHit(
  t: Point,
  n: number,
  cuts: Cut[],
  grid: number,
  from: Point,
  to: Point,
  radius = 0,
) {
  const start = [
    (from.x - t.x) / grid + n / 2,
    (from.y - t.y) / grid + n / 2,
    ((from.altitude ?? 0) - (t.altitude ?? 0)) / 5,
  ];
  const delta = [
    (to.x - from.x) / grid,
    (to.y - from.y) / grid,
    ((to.altitude ?? 0) - (from.altitude ?? 0)) / 5,
  ];
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (cutout(cuts, x, y, z)) continue;
        let enter = 0,
          exit = 1;
        const intersects = [x, y, z].every((v, i) => {
          const lo = v - (i === 2 ? 0 : radius),
            hi = v + 1 + (i === 2 ? 0 : radius);
          if (!delta[i]) return start[i] >= lo && start[i] < hi;
          const a = (lo - start[i]) / delta[i],
            b = (hi - start[i]) / delta[i];
          enter = Math.max(enter, Math.min(a, b));
          exit = Math.min(exit, Math.max(a, b));
          return exit - enter > 1e-8;
        });
        if (intersects) return true;
      }
  return false;
}
export function shotBlocked(s: Campaign, from: Point, to: Point) {
  return s.scene.tokens.some(
    (t) =>
      t.visible &&
      t.cuts?.length &&
      t.id !== from.id &&
      t.id !== to.id &&
      solidHit(t, t.footprint ?? 3, t.cuts, s.scene.grid.size, from, to),
  );
}
