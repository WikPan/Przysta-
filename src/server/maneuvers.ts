import { domainPower } from '../shared/domain-powers.js';
import { abilityScore } from '../shared/character-extras.js';
import type { Campaign, ChatEntry } from '../shared/model.js';
import { modifier, proficiency, type Character } from '../shared/characters.js';
import { classLevel } from '../shared/rule-packs.js';
import { addCheck, combatLog, resolveCheck } from './combat-rules.js';
import { RuleError } from './errors.js';
import { attackManeuvers } from '../shared/martial.js';

export function maneuverDie(c: Character, name: string, die: (s: number) => number) {
  const pool = c.resources.find((r) => r.id === 'superiority'),
    level = domainPower(c, 'superiorityDice')?.rank ?? classLevel(c, 'fighter');
  if (!pool?.remaining || !pool.selections.includes(name))
    throw new RuleError('Manewr nie jest wybrany lub brakuje Superiority Dice.');
  pool.remaining--;
  c.revision++;
  return {
    sides: level >= 18 ? ('12' as const) : level >= 10 ? ('10' as const) : ('8' as const),
    roll: () => die(level >= 18 ? 12 : level >= 10 ? 10 : 8),
  };
}
export function maneuverRider(
  state: Campaign,
  action: NonNullable<ChatEntry['action']>,
  target: Character,
  d20: () => number,
) {
  const c = state.characters.find((c) => c.id === action.characterId),
    name = action.maneuver;
  if (
    !c ||
    !name ||
    !attackManeuvers.includes(name as (typeof attackManeuvers)[number]) ||
    name === 'Precision Attack' ||
    !target.hp.current
  )
    return;
  if (
    ['Lunging Attack', 'Feinting Attack', 'Maneuvering Attack', 'Distracting Strike'].includes(name)
  )
    return;
  const dc =
    8 +
    proficiency(c) +
    Math.max(modifier(abilityScore(c, 'str')), modifier(abilityScore(c, 'dex')));
  const large = ['tiny', 'small', 'medium', 'large'].includes(target.size);
  if (['Trip Attack', 'Pushing Attack'].includes(name) && !large) {
    combatLog(state, `${name}: cel jest za duży na dodatkowy efekt.`, [c.id, target.id]);
    return;
  }
  const check = addCheck(state, {
    actorId: target.id,
    kind: 'save',
    ability: ['Goading Attack', 'Menacing Attack'].includes(name) ? 'wis' : 'str',
    dc,
    label: name,
    entryId: null,
    effectId: null,
    concentrationId: null,
    maneuverSourceId: c.id,
  });
  resolveCheck(
    state,
    { id: c.ownerId, role: 'dm', name: 'System', credential: '' },
    check.id,
    'normal',
    'roll',
    d20,
  );
}
