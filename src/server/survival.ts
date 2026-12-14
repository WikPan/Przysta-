import { randomInt } from 'node:crypto';
import { bonusTotal } from '../shared/character-extras.js';
import { classLevel } from '../shared/rule-packs.js';
import { proficiency } from '../shared/characters.js';
import { drawD20, rollReview } from './rules-runtime.js';
import type { Campaign } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { combatLog, receiveHealing, endConcentration } from './combat-rules.js';
export function deathSave(state: Campaign, c: Character, die: () => number, manual = false) {
  if (c.hp.current || c.lifeState === 'dead' || c.deathSaves.stable || c.familiar) return;
  const key = `${state.combat.round}:${state.combat.currentId}`;
  if (!manual && c.deathSaves.lastTurn === key) return;
  c.deathSaves.lastTurn = key;
  const drawn = drawD20(state, c, 'save', die),
    roll = drawn.natural;
  const bonus =
    bonusTotal(c, 'saves') +
    (classLevel(c, 'monk') >= 14 ? proficiency(c) : 0) +
    (state.combat.effects.some((e) => e.actorId === c.id && e.condition === 'blessed')
      ? randomInt(1, 5)
      : 0);
  const review = {
    ...rollReview(state, c, 'save', roll, drawn.dice, drawn.replacement)!,
    deathSave: true,
  };
  if (
    roll !== 20 &&
    (roll === 1 || roll + bonus < 10) &&
    c.resources.some((r) => r.id === 'indomitable' && r.remaining)
  )
    review.status = 'pending';
  combatLog(state, `${c.name}: death save ${roll}${bonus ? ` + ${bonus}` : ''}.`, [c.id], {
    label: 'Death save',
    mode: 'normal',
    dice: drawn.dice,
    bonus,
    result: roll + bonus,
    review,
  });
  if (review.status === 'pending') {
    c.revision++;
    return;
  }
  applyDeathSaveOutcome(state, c, roll, roll + bonus);
}
export function applyDeathSaveOutcome(state: Campaign, c: Character, roll: number, result: number) {
  if (c.hp.current || c.lifeState === 'dead' || c.deathSaves.stable) return;
  const key = c.deathSaves.lastTurn;
  if (roll === 20) {
    receiveHealing(state, c, 1);
    combatLog(state, `${c.name}: death save 20 → 1 HP.`, [c.id]);
    return;
  }
  if (result >= 10 && roll !== 1) c.deathSaves.successes++;
  else c.deathSaves.failures = Math.min(3, c.deathSaves.failures + (roll === 1 ? 2 : 1));
  if (c.deathSaves.failures >= 3) {
    c.lifeState = 'dead';
    endConcentration(state, c.id);
    state.combat.effects = state.combat.effects.filter((e) => e.actorId !== c.id);
  }
  if (c.deathSaves.successes >= 3) {
    c.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: key };
  }
  c.revision++;
  combatLog(
    state,
    `${c.name}: death save ${roll} · ${c.deathSaves.successes} sukcesów / ${c.deathSaves.failures} porażek${c.lifeState === 'dead' ? ' · śmierć' : c.deathSaves.stable ? ' · stabilny' : ''}.`,
    [c.id],
  );
}
