import { fogReveals } from './encounter-schema.js';
import type { Scene } from './model.js';
type Point = { x: number; y: number };
// Test every grid interval crossed by a segment, including narrow diagonal crossings.
export function drawingVisible(scene: Scene, points: Point[]) {
  if (!scene.fog?.enabled) return true;
  return points.every((b, i) => {
    if (!fogReveals(scene, b)) return false;
    const a = points[Math.max(0, i - 1)],
      cuts = [0, 1],
      size = scene.grid.size;
    for (const [key, offset] of [
      ['x', scene.grid.offsetX],
      ['y', scene.grid.offsetY],
    ] as const) {
      const delta = b[key] - a[key];
      if (!delta) continue;
      const lo = Math.min(a[key], b[key]),
        hi = Math.max(a[key], b[key]);
      for (let line = offset + Math.ceil((lo - offset) / size) * size; line <= hi; line += size) {
        const t = (line - a[key]) / delta;
        if (t > 0 && t < 1) cuts.push(t);
      }
    }
    cuts.sort((x, y) => x - y);
    return cuts.slice(1).every((v, n) => {
      const t = (v + cuts[n]) / 2;
      return fogReveals(scene, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    });
  });
}
