import { conditionSuppressed } from './character-extras.js';
import { flankingAlly } from './combat-awareness.js';
import type { Campaign, Snapshot, RollMode } from './model.js';
import { feetDistance, type Condition } from './combat.js';
export function attackConditions(
  state: Campaign | Snapshot,
  attacker: string,
  target: string | undefined,
  requested: RollMode,
  melee = false,
  rangeDisadvantage = false,
  effectAdvantage = false,
) {
  const has = (id: string | undefined, conditions: Condition[]) =>
    state.combat.effects.some(
      (e) =>
        e.actorId === id &&
        conditions.includes(e.condition) &&
        !conditionSuppressed(
          state.characters.find((c) => c.id === id),
          e,
        ),
    );
  const a = state.scene.tokens.find((t) => t.id === attacker),
    b = state.scene.tokens.find((t) => t.id === target);
  const close = a && b && feetDistance(a, b, state.scene.grid.size) <= 5.01;
  const help = state.combat.help?.some(
    (h) =>
      h.targetId === target &&
      h.helperId !== attacker &&
      state.scene.tokens.find((t) => t.id === h.helperId)?.kind === a?.kind,
  );
  const advantage =
    effectAdvantage ||
    !!help ||
    requested === 'advantage' ||
    !!(melee && target && flankingAlly(state, attacker, target)) ||
    has(attacker, ['invisible', 'hidden']) ||
    has(target, [
      'blinded',
      'restrained',
      'paralyzed',
      'stunned',
      'unconscious',
      'guided',
      'crusherExposed',
    ]) ||
    (!!close && has(target, ['prone']));
  const disadvantage =
    (state.characters.find((c) => c.id === attacker)?.creatureType === 'undead' &&
      state.combat.effects.some(
        (e) => e.actorId === attacker && e.condition === 'healingBlocked' && e.sourceId === target,
      )) ||
    rangeDisadvantage ||
    requested === 'disadvantage' ||
    has(attacker, ['blinded', 'poisoned', 'prone', 'restrained', 'frightened']) ||
    has(target, ['invisible']) ||
    (!close && has(target, ['prone'])) ||
    (has(target, ['dodging']) &&
      !has(target, [
        'incapacitated',
        'paralyzed',
        'stunned',
        'unconscious',
        'restrained',
        'grappled',
      ]) &&
      !has(attacker, ['invisible', 'hidden']));
  return {
    mode:
      advantage === disadvantage
        ? ('normal' as const)
        : advantage
          ? ('advantage' as const)
          : ('disadvantage' as const),
    critical: !!close && has(target, ['paralyzed', 'unconscious']),
  };
}
