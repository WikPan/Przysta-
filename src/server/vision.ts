import { obscuredPath } from '../shared/movement.js';
import type { Campaign } from '../shared/model.js';
import { fogCell, fogReveals } from '../shared/encounter-schema.js';
import { darkvisionFeet } from '../shared/character-extras.js';
import { crossesWall } from '../shared/utility-powers.js';
import { domainPower } from '../shared/domain-powers.js';
type Point = { x: number; y: number };
function eyes(s: Campaign, viewer: string) {
  const seen = new Set<string>();
  return s.combat.effects.flatMap((e) => {
    if (!e.tags.includes('avatar-sight') || seen.has(e.actorId)) return [];
    const c = s.characters.find((v) => v.id === e.actorId && v.ownerId === viewer);
    if (!c || !c.hp.current || c.plane) return [];
    const echo = s.characters.find(
      (v) =>
        e.tags.includes(v.id) && v.summon?.projection && v.summon.parentId === c.id && v.hp.current,
    );
    const origin = echo && s.scene.tokens.find((t) => t.id === echo.id && t.visible);
    if (!origin) return [];
    seen.add(c.id);
    const ft = domainPower(c, 'projectionSight')?.vision ?? Math.max(30, darkvisionFeet(c));
    return [{ origin, range: (ft * s.scene.grid.size) / 5 }];
  });
}
export function clearSightLine(s: Campaign, a: Point, b: Point) {
  if (crossesWall(s, a, b)) return false;
  return !obscuredPath(s.combat, s.scene.grid.size, a, b);
}
// Extend only the recipient's copy, never the GM's persistent exploration.
export function viewerScene(s: Campaign, viewer: string) {
  const scene = s.scene,
    g = scene.grid;
  if (!scene.fog?.enabled) return scene;
  const sources = eyes(s, viewer);
  if (!sources.length) return scene;
  const cells = new Set(scene.fog.revealed);
  for (const { origin, range } of sources) {
    const radius = Math.ceil(range / g.size);
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        if (cells.size >= 50000) break;
        const v = { x: origin.x + i * g.size, y: origin.y + j * g.size };
        if (
          v.x < 0 ||
          v.x >= scene.width ||
          v.y < 0 ||
          v.y >= scene.height ||
          Math.hypot(i, j) * g.size > range + 0.01
        )
          continue;
        if (clearSightLine(s, origin, v)) cells.add(fogCell(v, g));
      }
  }
  return { ...scene, fog: { enabled: true, revealed: [...cells] } };
}
export function playerSees(s: Campaign, viewer: string, p: Point) {
  return fogReveals(viewerScene(s, viewer), p);
}
