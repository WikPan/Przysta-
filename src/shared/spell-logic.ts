import type { SpellStep } from './combat.js';
export type Logic = NonNullable<SpellStep['logic']>;
export type Term = Logic['groups'][number]['terms'][number];
export type Scale = NonNullable<SpellStep['scale']>;
export function evaluateLogic(tree: Logic, test: (t: Term) => boolean) {
  function combine<T>(node: Pick<Logic, 'op' | 'not'>, items: T[], check: (v: T) => boolean) {
    return node.not !== (node.op === 'AND' ? items.every(check) : items.some(check));
  }
  return combine(tree, tree.groups, (g) => combine(g, g.terms, (t) => t.not !== test(t)));
}
export function lockScale(r: SpellStep, base: number, slot: number, level: number): SpellStep {
  const sc = r.scale;
  if (!sc) return r;
  const units =
    sc.mode === 'tier'
      ? [5, 11, 17].filter((n) => level >= n).length
      : Math.floor(Math.max(0, sc.mode === 'slot' ? slot - base : level - 1) / sc.every);
  return { ...r, scale: { ...sc, units } };
}
export function scaledStep(r: SpellStep): SpellStep {
  const sc = r.scale;
  if (!sc?.units) return r;
  return r.kind === 'condition'
    ? { ...r, rounds: Math.min(600, r.rounds + sc.units * sc.rounds) }
    : {
        ...r,
        count: r.count + sc.units * sc.dice,
        bonus: Math.min(r.when === 'combined' ? 100 : Infinity, r.bonus + sc.units * sc.bonus),
      };
}
