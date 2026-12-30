import { terrainBarrier } from './movement.js';
import type { Campaign } from './model.js';
import { feetDistance } from './combat.js';
import { planes } from './charge-reactions.js';
export const summonProfiles = {
  'giant-insect': [
    ['Pająk', 3, 26, 14, 30, 5, '1d8+3'],
    ['Osa', 5, 13, 12, 50, 4, '1d6+2'],
    ['Skorpion', 1, 52, 15, 40, 4, '1d10+2'],
    ['Wij', 10, 4, 13, 30, 4, '1d4+2'],
  ],
  'conjure-elemental': [
    ['Ogień', 1, 102, 13, 50, 6, '2d6+3'],
    ['Ziemia', 1, 126, 17, 30, 8, '2d8+5'],
    ['Powietrze', 1, 90, 15, 90, 8, '2d8+5'],
    ['Woda', 1, 114, 14, 30, 7, '2d8+4'],
  ],
  'planar-ally': [
    ['Niebianin', 1, 136, 17, 90, 8, '1d6+4'],
    ['Czart', 1, 52, 13, 30, 5, '1d8+3'],
    ['Żywiołak', 1, 102, 13, 50, 6, '2d6+3'],
  ],
} as const;
export type Calling = keyof typeof summonProfiles;
export const choices: Record<string, readonly string[]> = {
  'plane-shift': planes,
  'speak-with-plants': ['Rozsuń roślinność', 'Splącz roślinność'],
  'locate-animals-or-plants': ['Bestia', 'Roślina'],
  ...Object.fromEntries(Object.entries(summonProfiles).map(([id, v]) => [id, v.map((p) => p[0])])),
};
export const powerText: Record<string, string> = {
  'disguise-self': 'Imię widoczne na mapie',
  awaken: 'Język przebudzonego',
  'locate-animals-or-plants': 'Gatunek lub nazwa na mapie',
};
export const objectSpells = ['knock', 'arcane-lock', 'mage-hand'];
export const protectedTypes = ['aberration', 'celestial', 'elemental', 'fey', 'fiend', 'undead'];
type Pos = { x: number; y: number; altitude?: number };
export function crossesWall(state: Campaign, from: Pos, to: Pos, stone = false, fluid = false) {
  if (terrainBarrier(state.combat, state.scene.grid.size, from, to, stone, fluid)) return true;
  return state.combat.concentrations.some((k) => {
    if (k.spellId !== 'wall-of-force' || !k.area) return false;
    const a = k.area,
      size = state.scene.grid.size;
    const side = (p: Pos) => (p.y - a.y) * Math.cos(a.angle) - (p.x - a.x) * Math.sin(a.angle);
    const d = side(from),
      e = side(to);
    if (d * e > 0 || Math.abs(d - e) < 1e-6) return false;
    const f = d / (d - e),
      along =
        (((from.x + (to.x - from.x) * f - a.x) * Math.cos(a.angle) +
          (from.y + (to.y - from.y) * f - a.y) * Math.sin(a.angle)) *
          5) /
        size;
    const z = (from.altitude ?? 0) * (1 - f) + (to.altitude ?? 0) * f;
    return along >= 0 && along <= a.sizeFeet && z >= 0 && z <= 10;
  });
}
export function globeBlocks(state: Campaign, from: Pos, to: Pos, level: number) {
  return state.combat.concentrations.some(
    (k) =>
      k.spellId === 'globe-of-invulnerability' &&
      k.area &&
      level < Number(k.tags?.find((v) => v.startsWith('barrier-'))?.slice(8) ?? 6) &&
      feetDistance(from, k.area, state.scene.grid.size) > k.area.sizeFeet + 0.01 &&
      feetDistance(to, k.area, state.scene.grid.size) <= k.area.sizeFeet + 0.01,
  );
}
export function inPassage(state: Campaign, p: Pos) {
  return state.combat.zones.some((k) => {
    if (k.spellId !== 'passwall') return false;
    const { x, y, angle, sizeFeet } = k.area,
      scale = 5 / state.scene.grid.size;
    const dx = (p.x - x) * scale,
      dy = (p.y - y) * scale,
      along = dx * Math.cos(angle) + dy * Math.sin(angle);
    return (
      along >= -0.01 &&
      along <= sizeFeet + 0.01 &&
      Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) <= 2.51
    );
  });
}
