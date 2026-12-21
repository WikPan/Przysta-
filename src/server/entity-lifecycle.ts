import { finishOpportunityMovement } from './opportunity.js';
import type { Campaign } from '../shared/model.js';
import { beginTurn } from './combat-actions.js';
export function removeSummon(state: Campaign, id: string) {
  const index = state.combat.actors.findIndex((a) => a.id === id),
    wasCurrent = state.combat.currentId === id;
  state.characters = state.characters.filter((c) => c.id !== id);
  state.scene.tokens = state.scene.tokens.filter((t) => t.id !== id);
  state.combat.actors = state.combat.actors.filter((a) => a.id !== id);
  state.combat.effects = state.combat.effects.filter((e) => e.actorId !== id);
  state.combat.checks = state.combat.checks.filter((e) => e.actorId !== id);
  state.combat.concentrations = state.combat.concentrations.filter((e) => e.actorId !== id);
  state.combat.zones = state.combat.zones.filter((e) => e.actorId !== id);
  state.replacements = state.replacements.filter((r) => r.targetId !== id && r.sourceId !== id);
  for (const entry of state.chat) {
    for (const target of entry.action?.targets ?? []) if (target.id === id) target.applied = true;
    if (entry.roll?.review?.actorId === id) entry.roll.review.status = 'accepted';
  }
  state.combat.opportunities = state.combat.opportunities?.filter(
    (o) => o.actorId !== id && o.targetId !== id,
  );
  state.combat.help = state.combat.help?.filter((h) => h.helperId !== id && h.targetId !== id);
  if (state.combat.pendingMovement?.actorId === id) state.combat.pendingMovement = null;
  finishOpportunityMovement(state);
  if (wasCurrent) {
    if (state.combat.actors.length) {
      if (index >= state.combat.actors.length) state.combat.round++;
      beginTurn(state, state.combat.actors[index % state.combat.actors.length].id);
    } else {
      state.combat.active = false;
      state.combat.currentId = null;
    }
  }
  state.combat.revision++;
}

export function advanceItemSummons(state: Campaign, rounds: number) {
  for (const pet of [...state.characters]) {
    const summon = pet.summon;
    if (!summon?.itemSource || summon.remainingRounds === undefined) continue;
    summon.remainingRounds = Math.max(0, summon.remainingRounds - rounds);
    if (summon.remainingRounds) continue;
    if (state.combat.currentId === pet.id) state.combat.currentId = null;
    removeSummon(state, pet.id);
  }
}
