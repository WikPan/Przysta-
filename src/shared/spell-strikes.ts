import { diceSpecSchema } from './creature-template.js';
import { damageTypes } from './progression-schema.js';

export function strikeBonus(tags: string[]) {
  for (const tag of tags) {
    const [prefix, mode, count, sides, type] = tag.split('-');
    if (prefix !== 'onhit' || (mode !== 'bearer' && mode !== 'marked') || !type) continue;
    if (type !== 'weapon' && !damageTypes.some((d) => d === type)) continue;
    const dice = diceSpecSchema.safeParse({ count: Number(count), sides, bonus: 0, type });
    if (dice.success && dice.data.count >= 1 && dice.data.count <= 8)
      return { mode, dice: dice.data };
  }
  return null;
}
