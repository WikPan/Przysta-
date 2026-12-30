import { abilityScore } from '../shared/character-extras.js';
import { randomUUID, randomInt } from 'node:crypto';
import {
  blankCharacter,
  modifier,
  proficiency,
  type Character as C,
} from '../shared/characters.js';
import { snapPosition, type Campaign as S } from '../shared/model.js';
import { feetDistance } from '../shared/combat.js';
import { domainPower, domainDistance, type Power } from '../shared/domain-powers.js';
import { movementBudget, hasEffect } from '../shared/effects.js';
import { crossesWall } from '../shared/utility-powers.js';
import { consumeAction, isIncapacitated, combatLog, addCondition } from './combat-rules.js';
import { removeSummon } from './entity-lifecycle.js';
import { RuleError } from './errors.js';
type Point = { x: number; y: number };
const echoes = (s: S, c: C) =>
  s.characters.filter((e) => e.summon?.projection && e.summon.parentId === c.id && e.hp.current);
const token = (s: S, c: C) => s.scene.tokens.find((t) => t.id === c.id);
function vacant(s: S, p: Point, except?: string) {
  return !s.scene.tokens.some(
    (t) => t.id !== except && Math.hypot(t.x - p.x, t.y - p.y) < s.scene.grid.size * 0.7,
  );
}
export function useProjection(s: S, c: C, x: Power, choice: string, points: Point[]) {
  const src = token(s, c)!,
    list = echoes(s, c),
    actor = s.combat.actors.find((a) => a.id === c.id);
  if (
    s.combat.pendingMovement ||
    !c.hp.current ||
    isIncapacitated(s, c.id) ||
    (s.combat.active && s.combat.currentId !== c.id)
  )
    throw new RuleError('Echo wymaga własnej tury i przytomności.');
  const [op, ref] = choice.split(':'),
    pet = list.find((e) => e.id === ref) ?? (!ref ? list[0] : undefined),
    b = pet && token(s, pet);
  if (x.id === 'projectionSight') {
    const old = s.combat.effects.find((e) => e.actorId === c.id && e.tags.includes('avatar-sight'));
    if (old) {
      s.combat.effects = s.combat.effects.filter(
        (e) => e.actorId !== c.id || !e.tags.includes('avatar-sight'),
      );
      return;
    }
    if (!pet) throw new RuleError('Brak echa.');
    consumeAction(s, c, 'action');
    addCondition(s, c.id, 'blinded', x.name, c.id, null, x.rounds ?? 100, null, 10, 'end', [
      'avatar-sight',
      pet.id,
    ]);
    addCondition(s, c.id, 'deafened', x.name, c.id, null, x.rounds ?? 100, null, 10, 'end', [
      'avatar-sight',
      pet.id,
    ]);
    return;
  }
  if (op === 'dismiss' && pet) {
    consumeAction(s, c, 'bonus');
    removeSummon(s, pet.id);
    clearSight(s, pet.id);
    return;
  }
  if (op === 'swap' && b) {
    if (
      actor &&
      (actor.moved + 15 > movementBudget(c, s.combat) ||
        hasEffect(s.combat, c.id, 'restrained', c) ||
        hasEffect(s.combat, c.id, 'grappled', c))
    )
      throw new RuleError('Potrzeba 15 stóp ruchu.');
    consumeAction(s, c, 'bonus');
    if (actor) actor.moved += 15;
    const { x, y } = src;
    src.x = b.x;
    src.y = b.y;
    b.x = x;
    b.y = y;
    b.revision++;
    src.revision++;
    return;
  }
  if (!points.length) throw new RuleError('Wskaż pole.');
  const p = snapPosition(points[0], s.scene);
  if (op === 'move' && pet && b) {
    const cost = feetDistance(b, p, s.scene.grid.size) + Number(pet.turnUses.travel ?? 0);
    if ((s.combat.active && cost > 30.01) || !vacant(s, p, b.id) || crossesWall(s, b, p))
      throw new RuleError('Ruch echa do 30 stóp na wolne pole.');
    Object.assign(b, p);
    b.revision++;
    pet.turnUses.travel = String(cost);
    pet.revision++;
    return;
  }
  if (op && op !== 'create') throw new RuleError('Nieprawidłowa komenda echa.');
  const max = domainPower(c, 'dualProjection') ? 2 : 1;
  if (points.length > max || s.characters.length + points.length > 50)
    throw new RuleError('Limit jednostek lub ech.');
  const dest = points.map((v) => snapPosition(v, s.scene));
  if (
    new Set(dest.map((p) => p.x + ',' + p.y)).size !== dest.length ||
    dest.some(
      (p) =>
        !vacant(s, p) ||
        crossesWall(s, src, p) ||
        feetDistance(src, p, s.scene.grid.size) > x.range + 0.01,
    )
  )
    throw new RuleError('Echo wymaga wolnego pola w zasięgu.');
  consumeAction(s, c, 'bonus');
  for (const e of list.slice(0, Math.max(0, list.length + dest.length - max))) {
    removeSummon(s, e.id);
    clearSight(s, e.id);
  }
  for (const pos of dest) {
    const name = ('Echo · ' + c.name).slice(0, 40),
      e = blankCharacter(randomUUID(), c.ownerId, name);
    e.hp = { current: 1, max: 1, temp: 0 };
    e.size = c.size;
    e.creatureType = 'object';
    e.className = 'Echo';
    e.speed = 0;
    e.armor = {
      base: 14 + proficiency(c),
      addDex: false,
      dexCap: null,
      shield: 0,
      bonus: 0,
      label: x.name,
    };
    e.summon = {
      projection: true,
      parentId: c.id,
      controllerId: c.ownerId,
      initiativeMode: 'after-owner',
      expiresOn: 'dismiss',
    };
    e.weapons = [];
    e.spells = [];
    e.pinned = [];
    s.characters.push(e);
    s.scene.tokens.push({
      id: e.id,
      ownerId: c.ownerId,
      name,
      subtitle: x.name,
      initials: 'E',
      kind: src.kind,
      visible: src.visible,
      color: '#9988ee',
      revision: 0,
      ...pos,
    });
    combatLog(s, x.name + ' · ' + name, [c.id, e.id]);
  }
}
function clearSight(s: S, id: string) {
  s.combat.effects = s.combat.effects.filter(
    (e) => !e.tags.includes('avatar-sight') || !e.tags.includes(id),
  );
}
export function projectionTick(s: S, c: C, end = false) {
  for (const e of echoes(s, c)) {
    const sight = s.combat.effects.some(
      (a) => a.actorId === c.id && a.tags.includes('avatar-sight') && a.tags.includes(e.id),
    );
    if (
      isIncapacitated(s, c.id) ||
      !c.hp.current ||
      (end &&
        domainDistance(s, c.id, e.id) >
          (sight ? (domainPower(c, 'projectionSight')?.range ?? 30) : 30) + 0.01)
    ) {
      removeSummon(s, e.id);
      clearSight(s, e.id);
    } else if (!end) delete e.turnUses.travel;
  }
  if (!end) delete c.turnUses.incarnation;
}
export function breakProjection(s: S, e: C, die = (n: number) => randomInt(1, n + 1)) {
  const c = s.characters.find((v) => v.id === e.summon?.parentId);
  clearSight(s, e.id);
  removeSummon(s, e.id);
  const feature = c && domainPower(c, 'projectionLife');
  if (!c || c.hp.temp || c.autoTraits.projectionLife !== 'on' || !feature) return;
  const pool = c.resources.find((r) => r.id === 'projectionLife');
  if (!pool?.remaining) return;
  pool.remaining--;
  c.hp.temp = Math.max(
    0,
    Array.from({ length: feature.count ?? 2 }, () => die(feature.sides ?? 6)).reduce(
      (n, v) => n + v,
      0,
    ) + modifier(abilityScore(c, 'con')),
  );
  c.revision++;
  combatLog(s, 'Reclaim Potential · ' + c.hp.temp + ' tymcz. PŻ', [c.id]);
}
export function guardProjection(s: S, target: string) {
  const victim = s.scene.tokens.find((v) => v.id === target);
  if (!victim) return;
  for (const c of s.characters) {
    if (
      hasEffect(s.combat, c.id, 'blinded', c) ||
      hasEffect(s.combat, target, 'invisible') ||
      !token(s, c) ||
      crossesWall(s, token(s, c)!, victim) ||
      c.id === target ||
      c.autoTraits.projectionGuard !== 'on' ||
      c.domainTargets.projectionGuard !== target ||
      !domainPower(c, 'projectionGuard') ||
      isIncapacitated(s, c.id)
    )
      continue;
    const pool = c.resources.find((r) => r.id === 'projectionGuard'),
      e = echoes(s, c)[0],
      b = e && token(s, e);
    if (!pool?.remaining || !b || !s.combat.actors.some((a) => a.id === c.id && a.reaction))
      continue;
    const g = s.scene.grid.size;
    const pos = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([i, j]) => snapPosition({ x: victim.x + i * g, y: victim.y + j * g }, s.scene))
      .find((p) => vacant(s, p, b.id) && feetDistance(victim, p, g) <= 5.01);
    if (!pos) continue;
    try {
      consumeAction(s, c, 'reaction');
    } catch {
      continue;
    }
    pool.remaining--;
    c.revision++;
    Object.assign(b, pos);
    b.revision++;
    combatLog(s, 'Shadow Martyr · ' + e.name, [c.id, target, e.id]);
    return e.id;
  }
}
