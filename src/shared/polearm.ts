import type { Character, Weapon } from './characters.js';
import type { Combat } from './combat.js';
const aliases: Record<string, string> = {
  kostur: 'quarterstaff',
  włócznia: 'spear',
  glewia: 'glaive',
  halabarda: 'halberd',
  pika: 'pike',
};
export function polearmKind(w: Weapon) {
  const name = (w.baseType ?? w.name)
    .toLowerCase()
    .replace(/\s*\+\d.*$/, '')
    .trim();
  return aliases[name] ?? name;
}
export function polearmBonusEligible(c: Character, combat: Combat, w: Weapon) {
  const a = combat.actors.find((a) => a.id === c.id);
  return !!(
    combat.active &&
    combat.currentId === c.id &&
    c.progression?.feats.includes('polearm-master') &&
    w.equipped &&
    ['glaive', 'halberd', 'quarterstaff', 'spear'].includes(polearmKind(w)) &&
    a?.bonus &&
    a.attackAction &&
    a.attackWeapons?.includes(w.id) &&
    a.attackWeapons.every((id) => {
      const used = c.weapons.find((w) => w.id === id);
      return used && ['glaive', 'halberd', 'quarterstaff', 'spear'].includes(polearmKind(used));
    })
  );
}
export function polearmEntry(
  center: { x: number; y: number },
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    fx = from.x - center.x,
    fy = from.y - center.y;
  if (Math.hypot(fx, fy) <= radius + 0.01) return null;
  const a = dx * dx + dy * dy,
    b = 2 * (fx * dx + fy * dy),
    c = fx * fx + fy * fy - radius * radius,
    d = b * b - 4 * a * c;
  if (!a || d < 0) return null;
  const t = (-b - Math.sqrt(d)) / (2 * a);
  return t >= 0 && t <= 1 ? { x: from.x + dx * t, y: from.y + dy * t } : null;
}
