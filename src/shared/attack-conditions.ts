import { weatherRules, sheltered } from './weather.js';
import { obscuredPath } from './movement.js';
import { domainPower } from './domain-powers.js';
import { domainDistance } from './domain-powers.js';
import { feetDistance as copyDistance } from './combat.js';
import { activeBenefitItems } from './character-extras.js';
import { itemLit, lightRule } from './item-light.js';
import type { Character } from './characters.js';
export function invocationAura(state: Campaign | Snapshot, id: string) {
  const t = state.scene.tokens.find((x) => x.id === id),
    c = state.characters.find((x) => x.id === id);
  if (!t || !c || c.plane) return false;
  return state.characters.some((owner) => {
    const origin = state.scene.tokens.find((x) => x.id === owner.id);
    return (
      origin &&
      !owner.plane &&
      owner.inventory.some((i) => {
        if (!itemLit(owner, i)) return false;
        const l = lightRule(owner, i);
        return (
          !!l?.alignment &&
          (l.alignment === 'all' || l.alignment === c.alignment) &&
          feetDistance(t, origin, state.scene.grid.size) <= l.bright + l.dim + 0.01
        );
      })
    );
  });
}
export function commandsElement(c?: Character, target?: Character) {
  return (
    !!c &&
    target?.creatureType === 'elemental' &&
    !!target.ancestry &&
    activeBenefitItems(c).some((i) =>
      i.customTags?.includes('command-' + target.ancestry.toLowerCase()),
    )
  );
}
import { wards } from './ward-rules.js';
import { protectedTypes } from './utility-powers.js';
import { conditionSuppressed } from './character-extras.js';
import { flankingAlly } from './combat-awareness.js';
import type { Campaign, Snapshot, RollMode } from './model.js';
import { feetDistance, type Condition } from './combat.js';
export function attackConditions(
  state: Campaign | Snapshot,
  attacker: string,
  target: string | undefined,
  requested: RollMode,
  melee = false,
  rangeDisadvantage = false,
  effectAdvantage = false,
  originId?: string,
) {
  const has = (id: string | undefined, conditions: Condition[]) =>
    state.combat.effects.some(
      (e) =>
        e.actorId === id &&
        conditions.includes(e.condition) &&
        !conditionSuppressed(
          state.characters.find((c) => c.id === id),
          e,
        ),
    );
  const a = state.scene.tokens.find((t) => t.id === (originId || attacker)),
    b = state.scene.tokens.find((t) => t.id === target);
  const close = a && b && feetDistance(a, b, state.scene.grid.size) <= 5.01;
  const help = state.combat.help?.some(
    (h) =>
      h.targetId === target &&
      h.helperId !== attacker &&
      (state.scene.tokens.find((t) => t.id === h.helperId)?.kind === a?.kind ||
        state.characters.some(
          (v) => v.id === h.helperId && v.summon?.beastBond && v.summon.parentId === attacker,
        )),
  );
  const sees = (id: string | undefined) =>
    (a &&
      b &&
      state.characters.some(
        (v) =>
          v.id === id &&
          (domainPower(v, 'trueVision')?.range ?? -1) >= feetDistance(a, b, state.scene.grid.size),
      )) ||
    (a &&
      b &&
      feetDistance(a, b, state.scene.grid.size) <= 10.01 &&
      state.characters.find((c) => c.id === id)?.arcana.eye === 'see') ||
    state.combat.effects.some((e) => e.actorId === id && e.tags.includes('see-invisibility'));
  const locate = (id: string | undefined) =>
    !!(
      a &&
      b &&
      !a.flying &&
      !b.flying &&
      !a.altitude &&
      !b.altitude &&
      state.characters.some(
        (v) =>
          v.id === id &&
          (domainPower(v, 'tremorsense')?.range ?? -1) >= feetDistance(a, b, state.scene.grid.size),
      )
    );
  const unseen =
    (has(attacker, ['hidden']) && !locate(target)) ||
    (has(attacker, ['invisible']) &&
      !state.combat.effects.some((e) => e.actorId === attacker && e.tags.includes('outlined')) &&
      !sees(target));
  const user = state.characters.find((c) => c.id === attacker),
    enemy = state.characters.find((c) => c.id === target);
  const obscured = !!a && !!b && obscuredPath(state.combat, state.scene.grid.size, a, b);
  const tagged = (id: string | undefined, tag: string) =>
    state.combat.effects.some((e) => e.actorId === id && e.tags.includes(tag));
  const advantage =
    tagged(attacker, 'roll-edge') ||
    (tagged(target, 'outlined') && !has(attacker, ['blinded'])) ||
    obscured ||
    (!!target &&
      domainDistance(state, originId || attacker, target) <= 5.01 &&
      !has(target, ['blinded']) &&
      state.combat.effects.some(
        (e) =>
          e.actorId === attacker &&
          e.tags.includes('domain-copy') &&
          e.position &&
          b &&
          copyDistance(b, e.position, state.scene.grid.size) <= 5.01,
      )) ||
    invocationAura(state, attacker) ||
    commandsElement(user, enemy) ||
    effectAdvantage ||
    !!help ||
    requested === 'advantage' ||
    !!(melee && target && flankingAlly(state, attacker, target)) ||
    unseen ||
    has(target, [
      'blinded',
      'restrained',
      'paralyzed',
      'stunned',
      'unconscious',
      'guided',
      'crusherExposed',
    ]) ||
    (!!close && has(target, ['prone']));
  const victim = state.characters.find((c) => c.id === target);
  const disadvantage =
    tagged(target, 'incoming-dis') ||
    tagged(attacker, 'next-miss') ||
    (tagged(target, 'blurred') &&
      !user?.features.some((f) => f.enabled && f.tags?.includes('blindsight')) &&
      !(user && domainPower(user, 'trueVision'))) ||
    (!melee &&
      weatherRules(state.combat.currentWeather).wind &&
      !(a && b && sheltered(state.combat, state.scene.grid.size, a, b))) ||
    obscured ||
    commandsElement(enemy, user) ||
    (!!victim &&
      wards(victim, 'displace').some((i) => !i.protection?.hit) &&
      !has(target, [
        'incapacitated',
        'paralyzed',
        'stunned',
        'petrified',
        'unconscious',
        'restrained',
        'grappled',
        'lethargy',
      ])) ||
    (protectedTypes.includes(state.characters.find((c) => c.id === attacker)?.creatureType ?? '') &&
      state.combat.effects.some(
        (e) =>
          e.actorId === target &&
          (e.tags.includes('power-protection-from-evil-and-good') ||
            (e.tags.includes('dispel-ward') &&
              state.characters.find((v) => v.id === attacker)?.creatureType !== 'aberration')),
      )) ||
    (state.characters.find((c) => c.id === attacker)?.creatureType === 'undead' &&
      state.combat.effects.some(
        (e) => e.actorId === attacker && e.condition === 'healingBlocked' && e.sourceId === target,
      )) ||
    rangeDisadvantage ||
    requested === 'disadvantage' ||
    has(attacker, ['blinded', 'poisoned', 'prone', 'restrained', 'frightened']) ||
    (has(target, ['invisible']) && !tagged(target, 'outlined') && !sees(attacker)) ||
    (!close && has(target, ['prone'])) ||
    (has(target, ['dodging']) &&
      !has(target, [
        'incapacitated',
        'paralyzed',
        'stunned',
        'unconscious',
        'restrained',
        'grappled',
      ]) &&
      !unseen);
  return {
    mode:
      advantage === disadvantage
        ? ('normal' as const)
        : advantage
          ? ('advantage' as const)
          : ('disadvantage' as const),
    critical: !!close && has(target, ['paralyzed', 'unconscious']),
  };
}
