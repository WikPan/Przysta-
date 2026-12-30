import { attackFeature } from './domain-powers.js';
import { conditionSuppressed } from './character-extras.js';
import type { Campaign, Snapshot, Token, RollMode } from './model.js';
import type { Character, Weapon } from './characters.js';
import { disabledConditions } from './combat.js';
type Table = Pick<Campaign, 'scene' | 'characters' | 'combat' | 'settings'> & {
  identities?: Campaign['identities'];
  people?: Snapshot['people'];
};
export function teamFor(s: Table, id: string) {
  const c = s.characters.find((c) => c.id === id),
    t = s.scene.tokens.find((t) => t.id === id),
    parent = c?.summon?.parentId;
  if (parent) return s.scene.tokens.find((t) => t.id === parent)?.kind;
  const people = s.identities ?? s.people;
  return people?.some((p) => p.id === t?.ownerId && p.role === 'player') ? 'hero' : t?.kind;
}
function able(s: Table, t: Token) {
  const c = s.characters.find((c) => c.id === t.id);
  return (
    (c
      ? c.hp.current > 0 && c.lifeState !== 'dead'
      : t.vitals?.state !== 'dead' && t.vitals?.state !== 'unconscious') &&
    !s.combat.effects.some(
      (e) =>
        e.actorId === t.id &&
        disabledConditions.includes(e.condition) &&
        !conditionSuppressed(c, e),
    )
  );
}
export function adjacent(a: Token, b: Token, grid: number) {
  const half = (((a.footprint ?? 1) + (b.footprint ?? 1)) * grid) / 2;
  return a.id !== b.id && Math.abs(a.x - b.x) <= half + 0.01 && Math.abs(a.y - b.y) <= half + 0.01;
}
function opposite(a: Token, b: Token, target: Token, grid: number) {
  const half = ((target.footprint ?? 1) * grid) / 2,
    minX = target.x - half,
    maxX = target.x + half,
    minY = target.y - half,
    maxY = target.y + half,
    dx = b.x - a.x,
    dy = b.y - a.y;
  let lo = 0,
    hi = 1;
  for (const [p, q] of [
    [-dx, a.x - minX],
    [dx, maxX - a.x],
    [-dy, a.y - minY],
    [dy, maxY - a.y],
  ]) {
    if (!p) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return false;
  }
  const entry = { x: a.x + dx * lo, y: a.y + dy * lo },
    exit = { x: a.x + dx * hi, y: a.y + dy * hi },
    eps = 0.01;
  return (
    (Math.abs(entry.x - minX) < eps && Math.abs(exit.x - maxX) < eps) ||
    (Math.abs(entry.x - maxX) < eps && Math.abs(exit.x - minX) < eps) ||
    (Math.abs(entry.y - minY) < eps && Math.abs(exit.y - maxY) < eps) ||
    (Math.abs(entry.y - maxY) < eps && Math.abs(exit.y - minY) < eps)
  );
}
export function nearbyAlly(s: Table, attackerId: string, targetId: string) {
  const target = s.scene.tokens.find((t) => t.id === targetId);
  return target
    ? s.scene.tokens.find(
        (t) =>
          t.id !== attackerId &&
          t.id !== targetId &&
          teamFor(s, t.id) === teamFor(s, attackerId) &&
          able(s, t) &&
          adjacent(t, target, s.scene.grid.size),
      )
    : undefined;
}
export function flankingAlly(s: Table, attackerId: string, targetId: string) {
  if (!s.settings.flanking) return;
  const attacker = s.scene.tokens.find((t) => t.id === attackerId),
    target = s.scene.tokens.find((t) => t.id === targetId);
  if (
    !attacker ||
    !target ||
    !able(s, attacker) ||
    !adjacent(attacker, target, s.scene.grid.size) ||
    teamFor(s, attackerId) === teamFor(s, targetId) ||
    s.combat.effects.some((e) => e.actorId === attackerId && e.condition === 'blinded')
  )
    return;
  return s.scene.tokens.find(
    (t) =>
      t.id !== attackerId &&
      t.id !== targetId &&
      teamFor(s, t.id) === teamFor(s, attackerId) &&
      able(s, t) &&
      !s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'blinded') &&
      adjacent(t, target, s.scene.grid.size) &&
      opposite(attacker, t, target, s.scene.grid.size),
  );
}
export function rogueLevel(c: Character) {
  return c.progression
    ? (attackFeature(c, 'sneakDice')?.rank ?? 0)
    : /^(rogue|łotrzyk)$/i.test(c.className.trim())
      ? c.level
      : 0;
}
export function sneakEligibility(
  s: Table,
  c: Character,
  w: Weapon,
  targetId: string,
  mode: RollMode,
) {
  const rogue = rogueLevel(c),
    turn = `${s.combat.round}:${s.combat.currentId}`,
    ally = nearbyAlly(s, c.id, targetId);
  if (!rogue) return { ok: false, reason: 'Brak Sneak Attack.' };
  if (w.ability !== 'finesse' && !w.ammunition && !w.ranged)
    return { ok: false, reason: 'Wymaga finesse albo broni dystansowej.' };
  if (s.combat.active && c.turnUses.sneak === turn)
    return { ok: false, reason: 'Sneak Attack wykorzystany w tej turze.' };
  if (mode === 'disadvantage') return { ok: false, reason: 'Disadvantage blokuje Sneak Attack.' };
  return {
    ok: mode === 'advantage' || !!ally,
    reason:
      mode === 'advantage'
        ? 'Advantage na ataku.'
        : ally
          ? `Sojusznik przy celu: ${ally.name}.`
          : 'Potrzebujesz advantage albo zdolnego do działania sojusznika przy celu.',
  };
}
