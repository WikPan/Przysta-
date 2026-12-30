import { clearSightLine } from './vision.js';
import { indifferent } from './attitudes.js';
import { conditionSuppressed } from '../shared/character-extras.js';
import { polearmKind, polearmEntry } from '../shared/polearm.js';
import { applyMovementZones } from './combat-rules.js';
import { randomUUID } from 'node:crypto';
import type { Campaign } from '../shared/model.js';
import { disabledConditions, feetDistance } from '../shared/combat.js';
export function offerOpportunity(
  state: Campaign,
  id: string,
  from: { x: number; y: number; altitude?: number },
  to: { x: number; y: number; altitude?: number },
  cost: number,
  airborne = false,
  exempt?: string,
) {
  const mover = state.scene.tokens.find((t) => t.id === id);
  const team = (id: string) => {
    const summon = state.characters.find((c) => c.id === id)?.summon;
    const parent = summon?.wildGuest ? undefined : summon?.parentId;
    return state.scene.tokens.find((t) => t.id === (parent ?? id))?.kind;
  };
  if (state.characters.some((c) => c.id === id && c.familiar?.form === 'owl' && c.flight.active))
    return false;
  if (
    !mover ||
    state.combat.effects.some(
      (e) => e.actorId === id && ['disengaged', 'invisible', 'hidden'].includes(e.condition),
    )
  )
    return false;
  const windows = state.combat.actors.flatMap((actor) => {
    const c = state.characters.find((c) => c.id === actor.id),
      t = state.scene.tokens.find((t) => t.id === actor.id);
    if (
      !c ||
      !t ||
      indifferent(state, actor.id, id) ||
      actor.id === exempt ||
      !actor.reaction ||
      state.combat.effects.some(
        (e) => e.actorId === actor.id && e.tags.some((t) => t.startsWith('confusion-')),
      ) ||
      !c.hp.current ||
      c.familiar ||
      t.id === id ||
      team(t.id) === team(id) ||
      !t.visible ||
      !mover.visible ||
      state.combat.effects.some(
        (e) =>
          e.actorId === c.id && [...disabledConditions, 'blinded', 'shocked'].includes(e.condition),
      )
    )
      return [];
    const echo = state.scene.tokens.find(
      (e) =>
        state.characters.some(
          (p) =>
            p.id === e.id && p.summon?.projection && p.summon.parentId === c.id && p.hp.current,
        ) &&
        feetDistance(e, from, state.scene.grid.size) <= 5.01 &&
        feetDistance(e, to, state.scene.grid.size) > 5.01,
    );
    const options = c.weapons
      .filter(
        (w) =>
          w.equipped && !w.ammunition && !w.ranged && Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10,
      )
      .map((w) => {
        const range = Number(w.range.match(/\d+/)?.[0] ?? 5);
        if (
          clearSightLine(state, t, from) &&
          feetDistance(t, from, state.scene.grid.size) <= range + 0.01 &&
          feetDistance(t, to, state.scene.grid.size) > range + 0.01
        )
          return { w, point: from };
        if (echo && clearSightLine(state, echo, from))
          return { w, point: from, projectionId: echo.id };
        if (
          c.progression?.feats.includes('polearm-master') &&
          ['glaive', 'halberd', 'pike', 'quarterstaff', 'spear'].includes(polearmKind(w))
        ) {
          const vertical = Math.abs((t.altitude ?? 0) - (from.altitude ?? 0));
          if (vertical > range || from.altitude !== to.altitude) return null;
          const point = polearmEntry(
            t,
            from,
            to,
            (Math.sqrt(range * range - vertical * vertical) / 5) * state.scene.grid.size,
          );
          if (point && clearSightLine(state, t, point)) return { w, point };
        }
        return null;
      })
      .filter((v): v is NonNullable<typeof v> => !!v);
    const choice = options[0];
    return choice
      ? [
          {
            id: randomUUID(),
            actorId: c.id,
            targetId: id,
            projectionId: choice.projectionId,
            weaponId: choice.w.id,
            from: { x: choice.point.x, y: choice.point.y, altitude: from.altitude },
          },
        ]
      : [];
  });
  if (!windows.length) return false;
  state.combat.opportunities = windows;
  state.combat.pendingMovement = {
    actorId: id,
    from: { x: from.x, y: from.y, altitude: from.altitude },
    to,
    cost,
    airborne,
  };
  return true;
}
export function finishOpportunityMovement(state: Campaign) {
  const move = state.combat.pendingMovement;
  if (
    !move ||
    state.combat.opportunities?.length ||
    state.proposals.some((p) => p.input.opportunityId) ||
    state.chat.some((e) => e.action?.targets?.some((t) => t.id === move.actorId && !t.applied))
  )
    return;
  const c = state.characters.find((c) => c.id === move.actorId),
    t = state.scene.tokens.find((t) => t.id === move.actorId),
    actor = state.combat.actors.find((a) => a.id === move.actorId);
  if (
    t &&
    c?.hp.current &&
    !state.combat.effects.some(
      (e) =>
        e.actorId === c.id &&
        !conditionSuppressed(c, e) &&
        ['grappled', 'restrained', 'unconscious', 'paralyzed', 'stunned'].includes(e.condition),
    )
  ) {
    applyMovementZones(state, c.id, move.from, move.to, move.airborne);
    Object.assign(t, move.to, { revision: t.revision + 1 });
    if (actor) actor.walked = move.walkedAfter ?? actor.walked;
  } else if (actor) actor.moved = Math.max(0, actor.moved - move.cost);
  state.combat.pendingMovement = null;
}
