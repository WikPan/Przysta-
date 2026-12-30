import { travelSpeed, airGear } from './travel-rules.js';
import { effectiveFeatures, conditionSuppressed } from './character-extras.js';
import { bonusTotal } from './character-extras.js';
import type { Character } from './characters.js';
import type { Combat } from './combat.js';
export const hasEffect = (combat: Combat, id: string, condition: string, c?: Character) =>
  combat.effects.some(
    (e) => e.actorId === id && e.condition === condition && !conditionSuppressed(c, e),
  );
export function effectiveSpeed(c: Character, combat: Combat) {
  return combat.effects.some(
    (e) =>
      e.actorId === c.id &&
      (e.tags.includes('wild-levitate') ||
        e.tags.includes('confused-still') ||
        e.tags.includes('domain-gaze') ||
        e.tags.includes('abjure-stop')),
  ) ||
    c.terrain?.descending ||
    hasEffect(combat, c.id, 'lethargy')
    ? 0
    : Math.max(
        0,
        (c.modifiers.some((m) => m.id === 'effect:wind-walk')
          ? 300
          : c.modifiers.some((m) => m.id === 'effect:gas')
            ? 10
            : combat.effects.some((e) => e.actorId === c.id && e.dose?.kind === 'flying')
              ? Math.max(c.speed + bonusTotal(c, 'speed'), bonusTotal(c, 'minSpeed'))
              : c.flight.active && hasEffect(combat, c.id, 'flying')
                ? 60
                : c.flight.active && !airGear(c)
                  ? c.speed
                  : travelSpeed(
                      c,
                      Math.max(c.speed + bonusTotal(c, 'speed'), bonusTotal(c, 'minSpeed')),
                    )) +
          -(c.turnUses.frozen ? 20 : 0) +
          (c.arcana.stone === 'speed' ? 10 : 0) -
          (combat.effects.some(
            (e) =>
              e.actorId === c.id &&
              e.condition === 'slowed' &&
              !(
                e.tags.some((t) => ['spell-effect', 'magical'].includes(t)) &&
                effectiveFeatures(c).some((f) => f.freeAction)
              ),
          )
            ? 10
            : 0),
      ) *
        (combat.effects.some((e) => e.actorId === c.id && e.tags.includes('abjure-half'))
          ? 0.5
          : 1) *
        (Number(c.domainTargets.fatigue) >= 5
          ? 0
          : Number(c.domainTargets.fatigue) >= 2
            ? 0.5
            : 1) *
        (hasEffect(combat, c.id, 'haste') ? 2 : 1);
}
export function movementBudget(c: Character, combat: Combat) {
  return effectiveSpeed(c, combat) + (combat.actors.find((a) => a.id === c.id)?.extraMovement ?? 0);
}
