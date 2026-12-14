import { z } from 'zod';
export const rollGroupSchema = z.object({
  label: z.string().max(100),
  sides: z.number().int().min(2).max(100),
  dice: z.array(z.number().int()),
  bonus: z.number(),
  sign: z.union([z.literal(1), z.literal(-1)]),
});
export type RollGroup = z.infer<typeof rollGroupSchema>;
export function parseDiceExpression(input: string) {
  const expression = input.toLowerCase().replace(/\s+/g, '');
  if (
    !expression ||
    expression.length > 100 ||
    !/^[+-]?(?:\d*d\d+|\d+)(?:[+-](?:\d*d\d+|\d+))*$/.test(expression)
  )
    throw new Error('Użyj np. 3d6, 1d100 lub 2d8 + 1d4 - 2.');
  const terms = [...expression.matchAll(/([+-]?)(\d*d\d+|\d+)/g)];
  if (terms.length > 12) throw new Error('Limit to 12 części rzutu.');
  let totalDice = 0,
    bonus = 0;
  const groups: { count: number; sides: number; sign: 1 | -1 }[] = [];
  for (const [, signText, term] of terms) {
    const sign = signText === '-' ? -1 : 1;
    if (term.includes('d')) {
      const [countText, sidesText] = term.split('d'),
        count = Number(countText || 1),
        sides = Number(sidesText);
      if (
        ![2, 3, 4, 6, 8, 10, 12, 20, 100].includes(sides) ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 100
      )
        throw new Error('Kości: d2, d3, d4, d6, d8, d10, d12, d20, d100; 1–100 sztuk.');
      totalDice += count;
      groups.push({ count, sides, sign });
    } else bonus += sign * Number(term);
  }
  if (totalDice > 100 || !Number.isSafeInteger(bonus) || Math.abs(bonus) > 10000)
    throw new Error('Limit: 100 kości i stały bonus do 10000.');
  if (!totalDice) throw new Error('Podaj przynajmniej jedną kość.');
  return { expression, groups, bonus };
}
export function rollExpression(expression: string, die: (sides: number) => number) {
  const parsed = parseDiceExpression(expression);
  const groups: RollGroup[] = parsed.groups.map((g) => ({
    label: `${g.count}d${g.sides}`,
    sides: g.sides,
    dice: Array.from({ length: g.count }, () => die(g.sides)),
    bonus: 0,
    sign: g.sign,
  }));
  return {
    groups,
    bonus: parsed.bonus,
    dice: groups.flatMap((g) => g.dice),
    result: groups.reduce(
      (sum, g) => sum + g.sign * g.dice.reduce((a, b) => a + b, 0),
      parsed.bonus,
    ),
    formula: parsed.expression,
  };
}
