import { bonusTotal } from './character-extras.js';
import type { Character } from './characters.js';
import type { Combat } from './combat.js';
export const hasEffect = (combat: Combat, id: string, condition: string) =>
  combat.effects.some((e) => e.actorId === id && e.condition === condition);
export function effectiveSpeed(c: Character, combat: Combat) {
  return hasEffect(combat, c.id, 'lethargy')
    ? 0
    : Math.max(
        0,
        (c.flight.active && hasEffect(combat, c.id, 'flying')
          ? 60
          : c.flight.active
            ? c.speed
            : Math.max(c.speed + bonusTotal(c, 'speed'), bonusTotal(c, 'minSpeed'))) -
          (hasEffect(combat, c.id, 'slowed') ? 10 : 0),
      ) * (hasEffect(combat, c.id, 'haste') ? 2 : 1);
}
export function movementBudget(c: Character, combat: Combat) {
  return effectiveSpeed(c, combat) + (combat.actors.find((a) => a.id === c.id)?.extraMovement ?? 0);
}
