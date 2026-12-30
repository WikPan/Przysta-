import { randomInt } from 'node:crypto';
import { advanceRegeneration } from './regeneration.js';
import { finishOpportunityMovement } from './opportunity.js';
import type { Campaign } from '../shared/model.js';
import { beginTurn } from './combat-actions.js';
export function removeSummon(state: Campaign, id: string) {
  const pet = state.characters.find((x) => x.id === id),
    link = pet?.summon;
  if (link?.itemSource) {
    const owner = state.characters.find((x) => x.id === link.parentId),
      i = owner?.inventory.find((x) => x.id === link.itemSource),
      p = i?.calling,
      b = p?.bond;
    if (owner && i && p && b) {
      if (!pet?.hp.current && b.breaks) {
        i.quantity = 0;
        i.attuned = i.equipped = false;
        p.remaining = 0;
        b.wait = 0;
      } else if (b.refillReturn) p.remaining = p.max;
      if (link.expiresOn === 'concentration' && b.days) b.wait = b.days * 14400;
      owner.revision++;
    }
  }
  const index = state.combat.actors.findIndex((a) => a.id === id),
    wasCurrent = state.combat.currentId === id;
  state.characters = state.characters.filter((c) => c.id !== id);
  state.scene.tokens = state.scene.tokens.filter((t) => t.id !== id);
  state.combat.actors = state.combat.actors.filter((a) => a.id !== id);
  state.combat.effects = state.combat.effects.filter(
    (e) => e.sourceId !== id || !e.tags.includes('shimmer'),
  );
  const held = new Set(
    state.combat.concentrations.filter((e) => e.actorId === id).map((e) => e.id),
  );
  for (const e of state.combat.effects)
    e.tags = e.tags.filter((t) => !t.startsWith('calmed:') || !held.has(t.slice(7)));
  state.combat.effects = state.combat.effects.filter(
    (e) => !e.concentrationId || !held.has(e.concentrationId),
  );
  state.combat.effects = state.combat.effects.filter(
    (e) =>
      e.actorId !== id &&
      !(e.tags.includes('avatar-sight') && e.tags.includes(id)) &&
      !(e.sourceId === id && e.tags.includes('whelm')),
  );
  state.combat.checks = state.combat.checks.filter((e) => e.actorId !== id);
  state.combat.concentrations = state.combat.concentrations.filter((e) => e.actorId !== id);
  state.combat.zones = state.combat.zones.filter(
    (e) => e.actorId !== id || e.spellId?.startsWith('terrain-') || e.spellId === 'small-fire',
  );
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
      if (index >= state.combat.actors.length) {
        state.combat.round++;
        for (const c of state.characters)
          advanceRegeneration(state, c, 1, (sides) => randomInt(1, sides + 1));
      }
      beginTurn(state, state.combat.actors[index % state.combat.actors.length].id);
    } else {
      state.combat.active = false;
      state.combat.currentId = null;
    }
  }
  state.combat.revision++;
}

export function advanceItemSummons(state: Campaign, rounds: number) {
  for (const c of state.characters)
    for (const i of c.inventory) {
      if (i.lit && i.quantity) {
        const light = i.features.find((f) => f.enabled && f.light)?.light;
        if (light?.minutes) {
          i.burnLeft = Math.max(0, (i.burnLeft ?? light.minutes * 10) - rounds);
          if (!i.burnLeft) {
            i.quantity--;
            i.lit = false;
            delete i.burnLeft;
            if (!i.quantity) i.attuned = i.equipped = false;
          }
          c.revision++;
        }
      }
      for (const power of [i.calling, i.transformation]) {
        const b = power?.bond;
        if (!b || !power) continue;
        if (b.building) {
          b.building = Math.max(0, b.building - rounds);
          c.revision++;
        }
        if (b.wait) {
          b.wait = Math.max(0, b.wait - rounds);
          if (!b.wait && i.quantity) power.remaining = power.max;
          c.revision++;
        }
      }
    }
  for (const pet of [...state.characters]) {
    const summon = pet.summon;
    if (
      !summon ||
      (!summon.itemSource && !summon.wildGuest) ||
      summon.remainingRounds === undefined
    )
      continue;
    summon.remainingRounds = Math.max(0, summon.remainingRounds - rounds);
    if (summon.remainingRounds) continue;
    if (state.combat.currentId === pet.id) state.combat.currentId = null;
    removeSummon(state, pet.id);
  }
}
