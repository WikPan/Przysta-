import type { Character } from './characters.js';
import type { Campaign, Snapshot } from './model.js';

export const genieKinds = ['dao', 'djinni', 'efreeti', 'marid'] as const;
export const genieDamage = {
  dao: 'bludgeoning',
  djinni: 'thunder',
  efreeti: 'fire',
  marid: 'cold',
} as const;
export const crusherDirections = ['none', 'north', 'east', 'south', 'west'] as const;
export type CrusherDirection = (typeof crusherDirections)[number];
export function genieKind(c: Character) {
  if (
    !c.progression?.classes.some(
      (cl) => cl.classId === 'warlock' && cl.subclassId === 'genie' && cl.level >= 1,
    )
  )
    return null;
  const kind = c.progression.choices.genieKind?.[0];
  return genieKinds.includes(kind as never) ? (kind as (typeof genieKinds)[number]) : null;
}
export function riderTurn(state: Pick<Campaign | Snapshot, 'combat'>) {
  return `${state.combat.round}:${state.combat.currentId}`;
}
export function wrathAvailable(state: Pick<Campaign | Snapshot, 'combat'>, c: Character) {
  return (
    !!genieKind(c) &&
    state.combat.active &&
    state.combat.phase === 'active' &&
    state.combat.currentId === c.id &&
    c.turnUses.genieWrath !== riderTurn(state)
  );
}
