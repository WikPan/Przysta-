import { applyMovementZones } from './combat-rules.js';
import { randomUUID } from 'node:crypto';
import type { Campaign } from '../shared/model.js';
import { disabledConditions, feetDistance } from '../shared/combat.js';
export function offerOpportunity(
  state: Campaign,
  id: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  cost: number,
  airborne = false,
) {
  const mover = state.scene.tokens.find((t) => t.id === id);
  const team = (id: string) => {
    const parent = state.characters.find((c) => c.id === id)?.summon?.parentId;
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
      !actor.reaction ||
      !c.hp.current ||
      c.familiar ||
      t.id === id ||
      team(t.id) === team(id) ||
      !t.visible ||
      !mover.visible ||
      state.combat.effects.some(
        (e) => e.actorId === c.id && [...disabledConditions, 'blinded'].includes(e.condition),
      )
    )
      return [];
    const w = c.weapons.find(
      (w) =>
        w.equipped &&
        !w.ammunition &&
        Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10 &&
        feetDistance(t, from, state.scene.grid.size) <=
          Number(w.range.match(/\d+/)?.[0] ?? 5) + 0.01 &&
        feetDistance(t, to, state.scene.grid.size) > Number(w.range.match(/\d+/)?.[0] ?? 5) + 0.01,
    );
    return w
      ? [
          {
            id: randomUUID(),
            actorId: c.id,
            targetId: id,
            weaponId: w.id,
            from: { x: from.x, y: from.y },
          },
        ]
      : [];
  });
  if (!windows.length) return false;
  state.combat.opportunities = windows;
  state.combat.pendingMovement = {
    actorId: id,
    from: { x: from.x, y: from.y },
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
        ['grappled', 'restrained', 'unconscious', 'paralyzed', 'stunned'].includes(e.condition),
    )
  ) {
    applyMovementZones(state, c.id, move.from, move.to, move.airborne);
    Object.assign(t, move.to, { revision: t.revision + 1 });
    if (actor) actor.walked = move.walkedAfter ?? actor.walked;
  } else if (actor) actor.moved = Math.max(0, actor.moved - move.cost);
  state.combat.pendingMovement = null;
}
