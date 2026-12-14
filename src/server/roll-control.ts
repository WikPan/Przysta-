import { applyDeathSaveOutcome } from './survival.js';
import { z } from 'zod';
import type { Campaign, Identity } from '../shared/model.js';
import { characterAccess, applyCheckOutcome } from './combat-rules.js';
import { finishInitiative } from './combat-actions.js';
import { audit } from './rules-runtime.js';
import { RuleError } from './errors.js';
export const reviewCommandSchema = z.object({
  requestId: z.string().uuid(),
  entryId: z.string().max(100),
  kind: z.enum(['lucky', 'choose', 'accept', 'indomitable']),
  index: z.number().int().min(0).max(5).default(0),
});
export function controlRoll(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof reviewCommandSchema>,
  d20: () => number,
) {
  const entry = state.chat.find((e) => e.id === input.entryId),
    roll = entry?.roll,
    review = roll?.review;
  if (!roll || !review || review.status !== 'pending')
    throw new RuleError('Ten rzut jest już zatwierdzony.');
  const c = characterAccess(state, person, review.actorId);
  if (input.kind === 'indomitable') {
    const pool = c.resources.find((r) => r.id === 'indomitable'),
      check = state.combat.checks.find((ch) => ch.id === review.checkId);
    if (
      !pool?.remaining ||
      (!review.deathSave && (!check || check.success !== false)) ||
      (review.deathSave &&
        (review.natural === 20 || (review.natural !== 1 && roll.result >= 10))) ||
      review.indomitableUsed ||
      review.luckyUsed ||
      review.replacement
    )
      throw new RuleError('Indomitable wymaga nieudanego save i niewykorzystanego przerzutu.');
    const dice = Array.from({ length: roll.mode === 'normal' ? 1 : 2 }, d20),
      natural = roll.mode === 'disadvantage' ? Math.min(...dice) : Math.max(...dice);
    pool.remaining--;
    c.revision++;
    review.indomitableUsed = true;
    review.natural = natural;
    review.candidates = dice;
    roll.dice = dice;
    roll.result = natural + (roll.bonus ?? 0);
    roll.groups = [{ label: 'Indomitable', sides: 20, dice, bonus: roll.bonus ?? 0, sign: 1 }];
  } else if (input.kind === 'lucky') {
    const resource = c.resources.find((r) => r.id === 'lucky');
    if (!resource?.remaining || review.luckyUsed || review.indomitableUsed || review.replacement)
      throw new RuleError('Lucky nie jest dostępne dla tego rzutu.');
    const extra = d20();
    review.candidates.push(extra);
    roll.dice = [...roll.dice, extra];
    roll.groups?.push({ label: 'Lucky', sides: 20, dice: [extra], bonus: 0, sign: 1 });
    review.luckyUsed = true;
    resource.remaining--;
    c.revision++;
    audit(state, `${c.name}: wykorzystano Lucky, wybierz kość do zachowania.`, [c.id], {
      label: 'Lucky',
      mode: 'normal',
      dice: [extra],
      bonus: 0,
      result: extra,
      formula: '1d20',
      groups: [{ label: 'Lucky', sides: 20, dice: [extra], bonus: 0, sign: 1 }],
    });
  } else if (input.kind === 'choose') {
    if (!review.luckyUsed || review.candidates[input.index] === undefined)
      throw new RuleError('Wybór kości wymaga Lucky.');
    review.natural = review.candidates[input.index];
    roll.result = review.natural + (roll.bonus ?? 0);
  } else {
    review.status = 'accepted';
    if (review.kind === 'initiative') {
      const actor = state.combat.actors.find((a) => a.id === c.id);
      if (actor) actor.initiative = roll.result;
      finishInitiative(state);
    }
    if (review.deathSave) applyDeathSaveOutcome(state, c, review.natural, roll.result);
    if (review.kind === 'attack' && entry?.action)
      entry.action.critical =
        review.natural >= (entry.action.criticalThreshold ?? 20) ||
        !!entry.action.automaticCritical;
    if (entry?.action?.reactionTo && entry.action.counterDC !== undefined)
      entry.action.counterSuccess = roll.result >= entry.action.counterDC;
    if (review.checkId) {
      const check = state.combat.checks.find((ch) => ch.id === review.checkId);
      if (check) {
        check.result = roll.result;
        check.success = roll.result >= check.dc;
        applyCheckOutcome(state, check, c);
        roll.label = `${check.label} · ${check.success ? 'sukces' : 'porażka'}`;
      }
    }
    audit(state, `${c.name}: zatwierdzono ${roll.label ?? entry?.text} = ${roll.result}.`, [c.id]);
  }
  state.combat.revision++;
}
