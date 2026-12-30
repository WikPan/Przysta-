import type { Character } from './characters.js';
import type { Scene } from './model.js';
import { areaContains, type Combat } from './combat.js';
import { domainPower } from './domain-powers.js';
import { effectiveFeatures } from './character-extras.js';
import { movementTrace } from './movement.js';
import { terrainCost, hasTravel } from './travel-rules.js';
type Point = { x: number; y: number; altitude?: number };
export function route(
  scene: Scene,
  combat: Combat,
  c: Character | undefined,
  from: Point,
  to: Point,
  air: boolean,
) {
  const free = !!c && effectiveFeatures(c).some((f) => f.freeAction);
  const trace = movementTrace(
    scene,
    combat,
    from,
    to,
    air,
    free,
    !!c && hasTravel(c, 'snow'),
    !!c && !!domainPower(c, 'strideLand'),
    !!c && hasTravel(c, 'web'),
  );
  if (!c || air) return trace;
  if (!free) {
    const plants = combat.zones
      .slice()
      .reverse()
      .find((z) => z.spellId === 'speak-with-plants' && areaContains(z.area, to, scene.grid.size));
    if (
      plants?.label.startsWith('Splącz') ||
      combat.zones.some(
        (z) => z.spellId === 'dose-grease' && areaContains(z.area, to, scene.grid.size),
      )
    )
      trace.cost = Math.max(trace.cost, trace.distance * 2);
  }
  trace.cost = terrainCost(c, trace.distance, trace.cost, air, free, trace.waterFeet);
  return trace;
}
