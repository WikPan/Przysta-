import type { ChatEntry } from './model.js';
import { damageKey, damageTypes } from './progression-schema.js';

export function rollFaces(entry: ChatEntry) {
  const roll = entry.roll;
  if (!roll) return [];
  const groups = roll.groups?.length
    ? roll.groups
    : [{ label: 'd20', sides: 20, dice: roll.dice, bonus: 0, sign: 1 }];
  const natural =
    roll.review?.natural ??
    (roll.mode === 'disadvantage' ? Math.min(...roll.dice) : Math.max(...roll.dice));
  let selected = false;
  return groups.flatMap((group) =>
    group.dice.map((value) => {
      const type = damageKey(group.label);
      const choice = roll.mode !== 'normal' && group.sides === 20;
      const kept = !choice || (!selected && value === natural);
      if (choice && kept) selected = true;
      return {
        value,
        sides: group.sides,
        kept,
        negative: group.sign === -1,
        type: damageTypes.includes(type as never) ? type : undefined,
      };
    }),
  );
}

export function rollArithmetic(entry: ChatEntry) {
  const roll = entry.roll;
  if (!roll) return '';
  const faces = rollFaces(entry);
  if (faces.length && (roll.review || (!roll.groups?.length && roll.mode !== 'normal'))) {
    const natural =
      roll.review?.natural ??
      (roll.mode === 'advantage' ? Math.max(...roll.dice) : Math.min(...roll.dice));
    const bonus = roll.bonus ?? 0;
    return `${natural}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = ${roll.result}`;
  }
  return roll.formula
    ? `${roll.formula} = ${roll.result}`
    : `${roll.review?.natural ?? roll.dice[0] ?? 0}${roll.bonus ? ` ${roll.bonus > 0 ? '+' : '−'} ${Math.abs(roll.bonus)}` : ''} = ${roll.result}`;
}
