import { fields, weatherRules, sheltered } from './weather.js';
import type { Scene } from './model.js';
import type { Combat, Area } from './combat.js';
import { feetDistance } from './combat.js';
type Point = { x: number; y: number; altitude?: number };
function insideInterval(area: Area, from: Point, to: Point, size: number): [number, number] | null {
  if (area.shape === 'cube') {
    const r = (area.sizeFeet * size) / 10;
    let lo = 0,
      hi = 1;
    for (const axis of ['x', 'y'] as const) {
      const a = from[axis] - area[axis],
        d = to[axis] - from[axis];
      if (!d) {
        if (Math.abs(a) > r) return null;
        continue;
      }
      const u = (-r - a) / d,
        v = (r - a) / d;
      lo = Math.max(lo, Math.min(u, v));
      hi = Math.min(hi, Math.max(u, v));
    }
    return hi > lo ? [lo, hi] : null;
  }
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
// Clip a movement or sight segment against the horizontal footprint and vertical extent.
export function wallSpans(area: Area, from: Point, to: Point, size: number): [number, number][] {
  let lo = 0,
    hi = 1;
  function clip(a: number, b: number, min: number, max: number) {
    if (a === b) return a >= min && a <= max;
    const u = (min - a) / (b - a),
      v = (max - a) / (b - a);
    lo = Math.max(lo, Math.min(u, v));
    hi = Math.min(hi, Math.max(u, v));
    return hi > lo;
  }
  const floor = area.altitude ?? 0;
  if (
    area.heightFeet &&
    !clip(from.altitude ?? 0, to.altitude ?? from.altitude ?? 0, floor, floor + area.heightFeet)
  )
    return [];
  if (area.shape === 'line') {
    const local = (p: Point) => {
      const x = ((p.x - area.x) * 5) / size,
        y = ((p.y - area.y) * 5) / size,
        c = Math.cos(area.angle),
        s = Math.sin(area.angle);
      return [x * c + y * s, y * c - x * s];
    };
    const a = local(from),
      b = local(to),
      r = area.widthFeet / 2;
    return clip(a[0], b[0], 0, area.sizeFeet) && clip(a[1], b[1], -r, r) ? [[lo, hi]] : [];
  }
  const outer = insideInterval(area, from, to, size);
  if (!outer) return [];
  lo = Math.max(lo, outer[0]);
  hi = Math.min(hi, outer[1]);
  if (hi <= lo) return [];
  if (!area.ring || area.sizeFeet <= area.widthFeet) return [[lo, hi]];
  const inner = insideInterval(
    { ...area, sizeFeet: area.sizeFeet - area.widthFeet },
    from,
    to,
    size,
  );
  if (!inner) return [[lo, hi]];
  const spans: [number, number][] = [
    [lo, Math.min(hi, inner[0])],
    [Math.max(lo, inner[1]), hi],
  ];
  return spans.filter(([a, b]) => b > a);
}
export function obscuredPath(combat: Combat, size: number, a: Point, b: Point) {
  if (
    feetDistance(a, b, size) > weatherRules(combat.currentWeather).visibility + 0.01 &&
    !sheltered(combat, size, a, b)
  )
    return true;
  if (
    combat.concentrations.some(
      (k) => k.tags?.includes('blocks-sight') && k.area && wallSpans(k.area, a, b, size).length,
    )
  )
    return true;
  return fields(combat).some((z) => {
    if (z.spellId !== 'terrain-fog' && z.spellId !== 'wild-fog') return false;
    if (z.area.shape === 'cube') return !!insideInterval(z.area, a, b, size);
    const dx = b.x - a.x,
      dy = b.y - a.y,
      k = Math.max(
        0,
        Math.min(1, ((z.area.x - a.x) * dx + (z.area.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
    return (
      Math.hypot(a.x + k * dx - z.area.x, a.y + k * dy - z.area.y) * 5 <= z.area.sizeFeet * size
    );
  });
}
export function movementTrace(
  scene: Scene,
  combat: Combat,
  from: Point,
  to: Point,
  flying = false,
  ignoreDifficultTerrain = false,
  winterGear = false,
  stride = false,
  ignoreWeb = false,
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
      if (
        effect.area &&
        (effect.tags?.includes('spike-growth') || effect.tags?.includes('difficult-terrain'))
      ) {
        if (effect.area.shape === 'line' || effect.area.ring) {
          intervals.push(...wallSpans(effect.area, from, to, scene.grid.size));
          continue;
        }
        const interval = insideInterval(effect.area, from, to, scene.grid.size);
        if (interval) {
          intervals.push(interval);
          if (effect.tags?.includes('spike-growth'))
            zones.push({ id: effect.id, distance: (interval[1] - interval[0]) * distance });
        }
      }
  let slipDC = 0;
  if (!flying && !winterGear && !stride && weatherRules(combat.currentWeather).snow) {
    const roofs = combat.zones
      .filter((z) => z.spellId === 'terrain-shelter')
      .flatMap((z) => {
        const span = insideInterval(z.area, from, to, scene.grid.size);
        return span ? [span] : [];
      })
      .sort((a, b) => a[0] - b[0]);
    let start = 0;
    for (const [lo, hi] of roofs) {
      if (lo > start) intervals.push([start, lo]);
      start = Math.max(start, hi);
    }
    if (start < 1) intervals.push([start, 1]);
  }
  const water: [number, number][] = [];
  if (!flying)
    for (const z of fields(combat)) {
      if (ignoreWeb && 'web' in z && z.web) continue;
      const winter = z.spellId === 'terrain-snow' || z.spellId === 'terrain-ice';
      if (winter && winterGear) continue;
      if (!winter && !['terrain-water', 'terrain-rough'].includes(z.spellId ?? '')) continue;
      const segment = insideInterval(z.area, from, to, scene.grid.size);
      if (segment && z.spellId === 'terrain-ice' && segment[0] > 0)
        slipDC = Math.max(slipDC, z.slipDC ?? 10);
      if (
        stride &&
        z.spellId !== 'terrain-water' &&
        combat.zones.includes(z as Combat['zones'][number])
      )
        continue;
      if (segment) {
        let spans = [segment];
        if ('burns' in z)
          for (const b of z.burns ?? []) {
            if (b.until !== null || (b.altitude ?? 0) > 0) continue;
            const hole = insideInterval(
              { ...z.area, x: b.x, y: b.y, shape: 'cube', sizeFeet: 5 },
              from,
              to,
              scene.grid.size,
            );
            if (hole)
              spans = spans
                .flatMap(
                  ([l, h]) =>
                    [
                      [l, Math.min(h, hole[0])],
                      [Math.max(l, hole[1]), h],
                    ] as [number, number][],
                )
                .filter(([a, b]) => b > a);
          }
        (z.spellId === 'terrain-water' ? water : intervals).push(...spans);
      }
    }
  function fraction(intervals: [number, number][]) {
    intervals.sort((a, b) => a[0] - b[0]);
    let covered = 0,
      lastEnd = -1;
    for (const [lo, hi] of intervals) {
      covered += Math.max(0, hi - Math.max(lastEnd, lo));
      lastEnd = Math.max(lastEnd, hi);
    }
    return covered;
  }
  const dense = combat.concentrations.flatMap((k) =>
    k.area && k.tags?.includes('cost-4') ? wallSpans(k.area, from, to, scene.grid.size) : [],
  );
  const heavy = fraction(dense);
  const covered = fraction([...intervals, ...dense]) - heavy;
  return {
    distance,
    slipDC,
    waterFeet: distance * fraction(water),
    cost: distance * (1 + 3 * heavy + (ignoreDifficultTerrain ? 0 : covered)),
    zones,
  };
}

export function terrainBarrier(
  combat: Combat,
  size: number,
  from: Point,
  to: Point,
  stone = false,
  fluid = false,
) {
  return combat.zones.some((z) => {
    if (z.spellId !== 'terrain-stone' && z.spellId !== 'terrain-gap') return false;
    if (z.spellId === 'terrain-stone' ? stone : fluid) return false;
    if (
      (from.altitude ?? 0) >= z.area.sizeFeet &&
      (to.altitude ?? from.altitude ?? 0) >= z.area.sizeFeet
    )
      return false;
    return !!insideInterval(z.area, from, to, size);
  });
}
