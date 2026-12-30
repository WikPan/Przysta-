import { solidHit } from '../shared/breaches.js';
import { forwardArea } from '../shared/combat.js';
import { bindingEntry, finishSteps, pulseSteps } from './spell-steps.js';
import { route } from '../shared/route.js';
import { breakIndifference } from './attitudes.js';
import { characterTags } from '../shared/character-extras.js';
import { creatureMove } from './creature-actions.js';
import { breakProjection, projectionTick } from './projections.js';
import { endRage, push } from './martial-rules.js';
import { aura, pure, tagged, pulseOaths } from './oath-rules.js';
import { trigger as autoPower } from './origin-rules.js';
import { wildVulnerability } from './origin-rules.js';
import { resistOrigin, luckBonus, rollMode } from './origin-rules.js';
import { absorbWard } from './domain-powers.js';
import { domainPower, illusionOrigin } from '../shared/domain-powers.js';
import { invocationAura } from '../shared/attack-conditions.js';
import { wards, heldWard, defensiveAura } from '../shared/ward-rules.js';
import { wardPool } from './ward.js';
import { endLift } from './travel.js';
import { airGear, modes, hasTravel } from '../shared/travel-rules.js';
import { magicAura } from './strikes.js';
import { greaseCheck } from './doses.js';
import { crossesWall, inPassage, protectedTypes } from '../shared/utility-powers.js';
import { interruptRegrowth } from '../shared/regeneration.js';
import { conditionSuppressed } from '../shared/character-extras.js';
import { abilityScore } from '../shared/character-extras.js';
import { offerOpportunity } from './opportunity.js';
import { revertShape } from './wild-shape.js';
import { randomUUID, randomInt } from 'node:crypto';
import {
  areaContains,
  disabledConditions,
  feetDistance,
  targetCount,
  type Area,
  type CombatCheck,
  type Condition,
} from '../shared/combat.js';
import { skillBonus, saveBonus, type Character, type Spell } from '../shared/characters.js';
import { bonusTotal, advantageReason, immunityReason } from '../shared/character-extras.js';
import { magicalSaveAdvantage } from '../shared/character-extras.js';
import { damageKey } from '../shared/progression-schema.js';
import { drawD20, rollReview, damageAdjustment } from './rules-runtime.js';
import { removeSummon } from './entity-lifecycle.js';
import type { Campaign, Identity, RollMode } from '../shared/model.js';
import { RuleError } from './errors.js';
import { hasEffect, movementBudget } from '../shared/effects.js';
import { movementTrace } from '../shared/movement.js';
import { playerSees } from './vision.js';

export function combatLog(
  state: Campaign,
  text: string,
  actorIds: string[] = [],
  roll?: Campaign['chat'][number]['roll'],
) {
  const hidden = actorIds.some((id) => state.scene.tokens.some((t) => t.id === id && !t.visible));
  state.chat = [
    ...state.chat,
    {
      id: randomUUID(),
      author:
        roll && actorIds.length === 1
          ? (state.characters.find((c) => c.id === actorIds[0])?.name ?? 'Walka')
          : 'Walka',
      at: new Date().toISOString(),
      kind: roll ? ('roll' as const) : ('system' as const),
      text,
      actors: actorIds,
      visibility: hidden ? ('dm' as const) : ('public' as const),
      ...(roll ? { roll } : {}),
    },
  ].slice(-150);
}
export function characterAccess(state: Campaign, person: Identity, id: string) {
  const c = state.characters.find((c) => c.id === id);
  if (!c || (person.role !== 'dm' && c.ownerId !== person.id))
    throw new RuleError('Nie masz dostępu do tej jednostki.');
  return c;
}
export function isIncapacitated(state: Campaign, id: string) {
  return state.combat.effects.some(
    (e) =>
      e.actorId === id &&
      disabledConditions.includes(e.condition) &&
      !conditionSuppressed(
        state.characters.find((c) => c.id === id),
        e,
      ),
  );
}
export function endConcentration(state: Campaign, id: string, reason = 'zakończona') {
  const c = state.characters.find((c) => c.id === id);
  if (!c) return;
  const previous = c.concentration;
  if (
    c.wildShape?.itemSource &&
    state.combat.concentrations.some(
      (x) => x.actorId === id && x.tags?.includes('bond:' + c.wildShape?.itemSource),
    )
  )
    revertShape(c, state);
  endLift(state, c);
  const dm = state.identities.find((p) => p.role === 'dm');
  if (dm)
    for (const pet of state.characters) {
      if (
        !pet.summon ||
        !state.combat.concentrations.some(
          (k) => k.actorId === id && pet.summon?.itemSource === 'elemental:' + k.id,
        )
      )
        continue;
      pet.summon.controllerId = pet.ownerId = dm.id;
      const token = state.scene.tokens.find((t) => t.id === pet.id);
      if (token) token.ownerId = dm.id;
      pet.summon.itemSource = 'unbound';
      pet.revision++;
      combatLog(state, pet.name + ' · utrata kontroli, steruje MG', [pet.id, id]);
    }
  const concentrationIds = state.combat.concentrations
    .filter((e) => e.actorId === id)
    .map((e) => e.id);
  for (const e of state.combat.effects)
    e.tags = e.tags.filter(
      (t) => !t.startsWith('calmed:') || !concentrationIds.includes(t.slice(7)),
    );
  for (const e of [...state.combat.effects])
    if (
      e.condition === 'haste' &&
      e.concentrationId &&
      concentrationIds.includes(e.concentrationId) &&
      state.characters.some((c) => c.id === e.actorId && c.hp.current > 0 && c.lifeState !== 'dead')
    )
      addCondition(
        state,
        e.actorId,
        'lethargy',
        'Osłabienie po Haste',
        e.actorId,
        null,
        0,
        null,
        10,
        'end',
        ['lethargy-await-turn'],
      );
  state.combat.effects = state.combat.effects.filter(
    (e) => !e.concentrationId || !concentrationIds.includes(e.concentrationId),
  );
  state.combat.concentrations = state.combat.concentrations.filter((e) => e.actorId !== id);
  state.combat.zoneTravel = state.combat.zoneTravel?.filter(
    (e) => !concentrationIds.includes(e.zoneId),
  );
  state.combat.checks = state.combat.checks.filter(
    (e) =>
      e.success !== null ||
      (e.kind === 'condition'
        ? !concentrationIds.includes(e.concentrationId ?? '')
        : e.kind !== 'concentration' || e.actorId !== id),
  );
  c.concentration = null;
  for (const pet of [...state.characters].filter(
    (p) => p.summon?.parentId === id && p.summon.expiresOn === 'concentration',
  ))
    removeSummon(state, pet.id);
  c.revision++;
  finishSteps(state);
  if (previous) combatLog(state, `${c.name}: koncentracja na ${previous} ${reason}.`, [id]);
}
export function addCheck(
  state: Campaign,
  value: Omit<CombatCheck, 'id' | 'result' | 'success' | 'condition' | 'spell'> & {
    condition?: Condition | null;
    spell?: boolean;
  },
) {
  if (state.combat.checks.filter((c) => c.success === null).length >= 100)
    throw new RuleError('Najpierw rozlicz oczekujące rzuty obronne.');
  const check = {
    ...value,
    condition: value.condition ?? null,
    spell: value.spell ?? false,
    id: randomUUID(),
    result: null,
    success: null,
  };
  state.combat.checks = [
    ...state.combat.checks
      .filter((c) => c.success === null || state.chat.some((e) => e.id === c.entryId))
      .slice(-200),
    check,
  ];
  return check;
}
export function resolveCheck(
  state: Campaign,
  person: Identity,
  id: string,
  mode: RollMode,
  choice: 'roll' | 'fail' | 'pass',
  d20: () => number,
) {
  const check = state.combat.checks.find((c) => c.id === id);
  if (!check || check.success !== null) throw new RuleError('Ten rzut został już rozliczony.');
  const c = characterAccess(state, person, check.actorId);
  if (choice === 'pass' && person.role !== 'dm')
    throw new RuleError('Tylko DM może ręcznie zatwierdzić sukces.');
  const source = state.chat.find((e) => e.id === check.entryId)?.action;
  const magicAdv = magicalSaveAdvantage(
    c,
    check.ability,
    check.spell || !!check.magical,
    (source?.parts ?? []).map((p) => damageKey(p.type)),
  );
  const advantage =
      (['str', 'dex', 'con'].includes(check.ability) &&
      c.modifiers.some((m) => m.id === 'effect:gas')
        ? 'Postać gazowa'
        : null) ??
      advantageReason(c, check.condition) ??
      (check.ability === 'dex' && hasEffect(state.combat, c.id, 'haste', c) ? 'Haste' : null) ??
      (magicAdv
        ? magicAdv
        : check.kind === 'concentration' && c.progression?.feats.includes('war-caster')
          ? 'War Caster'
          : null),
    immunity = immunityReason(
      c,
      check.condition,
      check.spell || check.magical ? ['spell-effect'] : [],
    );
  if (
    immunity &&
    (check.kind === 'condition' || (source && source.parts.every((p) => !p.count && !p.bonus)))
  ) {
    check.success = true;
    check.result = null;
    state.combat.effects = state.combat.effects.filter((e) => e.id !== check.effectId);
    combatLog(state, `${c.name}: efekt zablokowany — ${immunity}.`, [c.id]);
    state.combat.revision++;
    return;
  }
  if (check.forcedSuccess) {
    check.success = true;
    check.result = null;
    combatLog(
      state,
      `${c.name}: ${source?.sculpted?.includes(c.id) ? 'Sculpt Spells' : 'Careful Spell'} — automatyczny sukces pierwszego save.`,
      [c.id],
    );
    applyCheckOutcome(state, check, c);
    state.combat.revision++;
    return;
  }
  const hasAdv =
    (check.condition === 'frightened' && !!domainPower(c, 'steelWill')) ||
    (!!check.spell &&
      !!tagged(state, c, 'nimbus') &&
      ['undead', 'fiend'].includes(source?.sourceCreature ?? '')) ||
    (!!domainPower(c, 'strideLand') &&
      ['entangle', 'grasping-vine', 'plant-growth', 'ensnaring-strike'].includes(
        source?.sourceId ?? '',
      )) ||
    invocationAura(state, c.id) ||
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('roll-edge')) ||
    !!check.advantage ||
    mode === 'advantage' ||
    (hasTravel(c, 'gas') &&
      (source?.effectTags?.some((t) => ['gas', 'inhaled', 'vapor'].includes(t)) ||
        ['cloudkill', 'stinking-cloud'].includes(source?.sourceId ?? ''))) ||
    (check.spell && (heldWard(c, 'spellAdv') || !!domainPower(c, 'spellWard'))) ||
    (source?.singleTargetCast && heldWard(c, 'single')) ||
    (heldWard(c, 'dragon') &&
      state.characters.some((x) => x.id === source?.characterId && x.creatureType === 'dragon') &&
      (/breath|oddech|frightful|przeraż/i.test(check.label) ||
        source?.effectTags?.some((t) => ['breath', 'frightful-presence'].includes(t)))) ||
    ((check.magical || check.spell) && magicAura(state, c)) ||
    !!advantage ||
    (check.ability === 'str' && hasEffect(state.combat, c.id, 'enlarged', c)) ||
    (check.ability === 'dex' &&
      hasEffect(state.combat, c.id, 'dodging', c) &&
      !isIncapacitated(state, c.id));
  const hasDis =
    Number(c.domainTargets.fatigue) >= 3 ||
    mode === 'disadvantage' ||
    !!check.disadvantage ||
    (['str', 'con'].includes(check.ability) &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('strike-weak'))) ||
    (check.ability === 'str' && hasEffect(state.combat, c.id, 'reduced', c)) ||
    (check.ability === 'dex' && hasEffect(state.combat, c.id, 'restrained', c));
  mode = hasAdv === hasDis ? 'normal' : hasAdv ? 'advantage' : 'disadvantage';
  if (
    ['str', 'dex'].includes(check.ability) &&
    state.combat.effects.some(
      (e) =>
        e.actorId === c.id &&
        !conditionSuppressed(c, e) &&
        ['paralyzed', 'stunned', 'unconscious', 'petrified'].includes(e.condition),
    )
  ) {
    check.success = false;
    check.result = null;
    combatLog(state, `${c.name}: ${check.label} — automatyczna porażka STR/DEX przez stan.`, [
      c.id,
    ]);
    applyCheckOutcome(state, check, c);
    state.combat.revision++;
    return;
  }
  const boost =
    choice === 'roll' &&
    state.combat.effects.find((e) => e.actorId === c.id && e.tags.includes('boost-save'));
  const extra =
    (boost ? randomInt(1, 5) : 0) -
    (state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('bane-roll'))
      ? randomInt(1, 5)
      : 0);
  if (boost) {
    state.combat.effects = state.combat.effects.filter((e) => e !== boost);
    if (
      boost.sourceId &&
      boost.concentrationId &&
      !state.combat.effects.some((e) => e.concentrationId === boost.concentrationId)
    )
      endConcentration(state, boost.sourceId);
  }
  const bless = hasEffect(state.combat, c.id, 'blessed', c) ? randomInt(1, 5) : 0;
  const cover =
    check.ability === 'dex' &&
    source?.sourceId !== 'sacred-flame' &&
    !source?.effectTags?.includes('ignore-save-cover')
      ? (state.chat.find((e) => e.id === check.entryId)?.action?.coverBonus ?? 0)
      : 0;
  if (choice === 'roll') mode = rollMode(state, c, mode);
  const bonus =
    saveBonus(c, check.ability) +
    defensiveAura(state, c) +
    bless +
    extra +
    cover +
    (choice === 'roll' ? luckBonus(state, c, false, (n) => randomInt(1, n + 1)) : 0);
  const drawn =
    choice === 'roll' ? drawD20(state, c, 'save', d20, mode === 'normal' ? 1 : 2, mode) : null;
  const dice = drawn?.dice ?? [];
  const result = dice.length
    ? (mode === 'disadvantage' ? Math.min(...dice) : Math.max(...dice)) + bonus
    : 0;
  if (
    source?.singleTargetCast &&
    !source.reflected &&
    source.sourceType === 'spell' &&
    source.characterId !== c.id &&
    drawn?.natural === 20 &&
    wards(c, 'turn').some((i) => i.ward!.level >= (source.slotLevel ?? 0))
  ) {
    const t = source.targets?.find((t) => t.checkId === check.id);
    if (t) {
      source.reflected = true;
      check.result = result;
      check.success = true;
      const reflected = {
        ...check,
        id: randomUUID(),
        actorId: source.characterId,
        result: null,
        success: null,
      };
      state.combat.checks.push(reflected);
      t.id = source.characterId;
      t.checkId = reflected.id;
      const con = state.combat.concentrations.find((e) => e.id === source.concentrationId);
      if (con) con.targetIds = [source.characterId];
      combatLog(state, c.name + ' · naturalne 20, odbicie ' + source.label, [
        c.id,
        source.characterId,
      ]);
      state.combat.revision++;
      return;
    }
  }
  check.result = choice === 'roll' ? result : null;
  check.success = choice === 'roll' ? result >= check.dc : choice === 'pass';
  combatLog(
    state,
    `${c.name}: ${check.label} — ${check.success ? 'sukces' : 'porażka'}${choice === 'roll' ? '' : ' (decyzja)'}.`,
    [c.id],
    choice === 'roll'
      ? {
          label: `${check.label} · ${check.success ? 'sukces' : 'porażka'}`,
          dice,
          bonus,
          result,
          mode,
          detail: `${check.ability.toUpperCase()} · DC ${check.dc}${advantage ? ` · ${advantage}` : ''}`,
          formula: `${dice.length}d20 + ${bonus}`,
          groups: [{ label: check.label, sides: 20, dice, bonus, sign: 1 }],
          review: rollReview(state, c, 'save', drawn!.natural, dice, drawn?.replacement, check.id),
        }
      : undefined,
  );
  if (state.chat.at(-1)?.roll?.review?.status === 'pending') {
    state.combat.revision++;
    return;
  }
  applyCheckOutcome(state, check, c);
  state.combat.revision++;
}
export function applyCheckOutcome(state: Campaign, check: CombatCheck, c: Character) {
  if (check.impact && !check.success && c.hp.current) {
    const { condition, ability, repeat, dc, rounds } = check.impact;
    if (
      addCondition(
        state,
        c.id,
        condition,
        check.label,
        check.impactSource,
        null,
        rounds,
        repeat && ability !== 'none' ? ability : null,
        dc,
        'end',
        condition === 'burning' ? ['item-fire'] : [],
      )
    )
      combatLog(state, c.name + ' · ' + check.label, [c.id]);
  }
  if (check.maneuverSourceId && !check.success) {
    const condition =
      check.label === 'Trip Attack'
        ? 'prone'
        : check.label === 'Menacing Attack'
          ? 'frightened'
          : null;
    if (check.label === 'Goading Attack')
      addCondition(
        state,
        c.id,
        'domain',
        check.label,
        check.maneuverSourceId,
        null,
        1,
        null,
        10,
        'end',
        ['goaded'],
      );
    else if (check.label === 'Pushing Attack') {
      const a = state.characters.find((v) => v.id === check.maneuverSourceId);
      if (a) push(state, a, c, 15);
    } else if (condition)
      addCondition(
        state,
        c.id,
        condition,
        check.label,
        check.maneuverSourceId,
        null,
        check.label === 'Menacing Attack' ? 1 : 0,
      );
    else
      combatLog(state, `${check.label}: save nieudany. MG wybiera upuszczany przedmiot.`, [
        check.maneuverSourceId,
        c.id,
      ]);
  }
  if (!check.success && check.kind === 'concentration') {
    const current = state.combat.concentrations.find((e) => e.actorId === c.id);
    if (check.concentrationId === null || current?.id === check.concentrationId)
      endConcentration(state, c.id, 'utracona');
  }
  if (check.success && check.kind === 'condition') {
    const effect = state.combat.effects.find((e) => e.id === check.effectId);
    state.combat.effects = state.combat.effects.filter((e) => e.id !== check.effectId);
    state.combat.checks = state.combat.checks.filter(
      (q) => q.effectId !== check.effectId || q.success !== null,
    );
    if (
      effect?.sourceId &&
      effect.concentrationId &&
      effect.tags.includes('release-save') &&
      !state.combat.effects.some(
        (e) => e.concentrationId === effect.concentrationId && e.saveAbility,
      )
    )
      endConcentration(state, effect.sourceId, 'udana obrona');
  }
  finishSteps(state);
}
export function spendDeathWard(s: Campaign, c: Character) {
  const ward = s.combat.effects.find((e) => e.actorId === c.id && e.tags.includes('ward-death'));
  if (!ward) return false;
  s.combat.effects = s.combat.effects.filter((e) => e !== ward);
  combatLog(s, c.name + ' · zużyto ochronę przed śmiercią', [c.id]);
  return true;
}
export function receiveDamage(
  state: Campaign,
  c: Character,
  amount: number,
  d20 = () => randomInt(1, 21),
  type = '',
  critical = false,
  magical = false,
  wardChecked = false,
  spellDamage = false,
) {
  if (!wardChecked) amount = absorbWard(state, c, amount);
  const adjusted = type
    ? damageAdjustment(
        c,
        amount,
        type,
        magical,
        false,
        resistOrigin(state, c, type),
        wildVulnerability(state, c, type),
      )
    : { amount, reason: '' };
  if (adjusted.reason)
    combatLog(state, `${c.name}: ${amount} → ${adjusted.amount} obrażeń · ${adjusted.reason}.`, [
      c.id,
    ]);
  if (adjusted.amount > 0) for (const i of wards(c, 'displace')) wardPool(i).hit = true;
  if (adjusted.amount > 0)
    state.combat.effects = state.combat.effects.filter(
      (e) =>
        e.actorId !== c.id ||
        (!e.tags.includes('domain-gaze') &&
          !e.tags.includes('domain-charm') &&
          !e.tags.includes('suggestion') &&
          !e.tags.includes('power-awaken') &&
          !e.tags.includes('dose-animal-friend')),
    );
  const damage = Math.max(0, Math.floor(adjusted.amount)),
    absorbed = Math.min(c.hp.temp, damage);
  if (damage) breakIndifference(state, c, spellDamage);
  if (
    damage > 0 &&
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('magical-sleep'))
  ) {
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || !e.tags.includes('magical-sleep'),
    );
    combatLog(state, `${c.name}: magiczny sen przerwany przez obrażenia.`, [c.id]);
  }
  if (damage)
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || !e.tags.includes('break-damage'),
    );
  if (damage && damageKey(type) === 'cold' && domainPower(c, 'freezeBody'))
    c.turnUses.frozen = state.combat.currentId === c.id ? 'current' : 'next';
  if (damage && domainPower(c, 'mistEscape'))
    c.arcana.escape = state.combat.round + ':' + state.combat.currentId;
  if (damage)
    for (const e of state.combat.effects.filter(
      (e) => e.actorId === c.id && e.tags.includes('domain-delirium'),
    ))
      if (e.sourceId) endConcentration(state, e.sourceId);
  const formAbsorbed = c.wildShape ? Math.min(c.wildShape.hp, damage - absorbed) : 0;
  if (c.wildShape) {
    const endure =
      c.wildShape.formId === 'giant-boar' &&
      formAbsorbed === c.wildShape.hp &&
      damage - absorbed <= 10 &&
      !c.turnUses.boarEndure;
    c.wildShape.hp -= formAbsorbed;
    if (endure) {
      c.wildShape.hp = 1;
      c.turnUses.boarEndure = 'used';
      combatLog(state, 'Wytrwałość · forma zachowuje 1 PŻ', [c.id]);
    }
    if (c.wildShape.hp <= 0) {
      const source = c.wildShape.itemSource;
      revertShape(c, state);
      if (
        source &&
        state.combat.concentrations.some(
          (x) => x.actorId === c.id && x.tags?.includes('bond:' + source),
        )
      )
        endConcentration(state, c.id);
    }
  }
  const atZero = c.hp.current === 0,
    effective = c.wildShape ? 0 : damage - absorbed - formAbsorbed;
  if (atZero && damage > 0 && c.lifeState !== 'dead' && !c.familiar) {
    c.deathSaves.stable = false;
    c.deathSaves.failures = Math.min(3, c.deathSaves.failures + (critical ? 2 : 1));
  }
  const massive = effective - c.hp.current >= c.hp.max;
  c.hp.temp -= absorbed;
  const survives =
    !atZero &&
    effective >= c.hp.current &&
    (spendDeathWard(state, c) || (!massive && autoPower(state, c, 'sentinelLife')));
  c.hp.current = survives ? 1 : Math.max(0, c.hp.current - effective);
  c.revision++;
  if (!c.hp.current)
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || !e.tags.includes('domain-vow'),
    );
  if (damage > 0) c.rage.damaged = true;
  if (c.hp.current === 0) {
    if (c.summon?.wildGuest || domainPower(c, 'disintegrateBody')) {
      combatLog(
        state,
        c.name + ' · ' + (domainPower(c, 'disintegrateBody') ? 'rozpad' : 'koniec przywołania'),
        [c.id],
      );
      if (c.summon) {
        removeSummon(state, c.id);
        return;
      }
      c.lifeState = 'dead';
      c.weapons = [];
      c.inventory = [];
    }
    if (c.summon?.projection) {
      breakProjection(state, c);
      return;
    }
    projectionTick(state, c, true);
    if (c.summon?.itemSource) {
      const link = c.summon;
      const owner = state.characters.find((x) => x.id === link.parentId);
      if (
        owner?.inventory.some((i) => i.id === link.itemSource && i.calling?.bond) ||
        link.itemSource?.startsWith('elemental:') ||
        link.itemSource === 'unbound'
      ) {
        if (link.expiresOn === 'concentration' || link.itemSource?.startsWith('elemental:'))
          endConcentration(state, link.parentId);
        if (state.characters.includes(c)) removeSummon(state, c.id);
        return;
      }
    }
    interruptRegrowth(c);
    endRage(c);
    endConcentration(state, c.id, 'utracona przy 0 HP');
    const token = state.scene.tokens.find((t) => t.id === c.id);
    c.lifeState =
      (token?.kind === 'creature' && !c.summon) || massive || c.deathSaves.failures >= 3
        ? 'dead'
        : 'unconscious';
    if (c.familiar) {
      c.lifeState = 'unconscious';
      c.familiar.dismissed = true;
      if (token) token.visible = false;
    }
    if (c.lifeState === 'dead')
      state.combat.effects = state.combat.effects.filter((e) => e.actorId !== c.id);
    else if (!state.combat.effects.some((e) => e.actorId === c.id && e.label === '0 HP'))
      addCondition(state, c.id, 'unconscious', '0 HP');
    return;
  }
  if (damage > 0)
    for (const e of state.combat.effects.filter(
      (e) =>
        e.actorId === c.id &&
        e.saveAbility &&
        (e.tags.includes('hurt-save') || e.tags.includes('hurt-adv')),
    )) {
      const adv = e.tags.includes('hurt-adv');
      addCheck(state, {
        actorId: c.id,
        kind: 'condition',
        ability: e.saveAbility!,
        dc: e.dc,
        label: e.label + ' · po obrażeniach' + (adv ? ' · ułatwienie' : ''),
        entryId: null,
        effectId: e.id,
        concentrationId: e.concentrationId,
        condition: e.condition,
        spell: true,
        advantage: adv,
      });
      combatLog(
        state,
        c.name +
          ' · dodatkowa obrona ' +
          e.saveAbility!.toUpperCase() +
          ' ST ' +
          e.dc +
          (adv ? ' z ułatwieniem' : ''),
        [c.id],
      );
    }
  if (damage > 0 && c.concentration) {
    const concentration = state.combat.concentrations.find((e) => e.actorId === c.id);
    if (concentration?.tags?.includes('focused-conjuration') && domainPower(c, 'focused')) return;
    const check = addCheck(state, {
      actorId: c.id,
      kind: 'concentration',
      ability: 'con',
      dc: Math.max(state.combat.settings.concentrationMinDC, Math.floor(damage / 2)),
      label: `Koncentracja: ${c.concentration} · po ${damage} obrażeniach`,
      entryId: null,
      effectId: null,
      concentrationId: concentration?.id ?? null,
    });
    combatLog(
      state,
      `${c.name}: wymagany test koncentracji CON, DC ${check.dc} po ${damage} obrażeń.`,
      [c.id],
    );
    if (state.combat.settings.concentrationAuto)
      resolveCheck(
        state,
        { id: c.ownerId, role: 'dm', name: 'System', credential: '' },
        check.id,
        'normal',
        'roll',
        d20,
      );
  }
  finishSteps(state);
  state.combat.revision++;
}
export function receiveHealing(state: Campaign, c: Character, amount: number, elapsedRounds = 0) {
  const combat = elapsedRounds
    ? {
        ...state.combat,
        effects: state.combat.effects.filter(
          (e) => e.expiresRound === null || e.expiresRound > state.combat.round + elapsedRounds,
        ),
      }
    : state.combat;
  if (hasEffect(combat, c.id, 'healingBlocked', c)) {
    combatLog(state, `${c.name}: Chill Touch blokuje odzyskanie HP.`, [c.id]);
    return;
  }
  if (c.lifeState === 'dead')
    throw new RuleError('Zmarłą postać trzeba najpierw wskrzesić decyzją DM-a.');
  if (c.wildShape) {
    c.wildShape.hp = Math.min(c.wildShape.maxHP, c.wildShape.hp + Math.max(0, amount));
    c.revision++;
    return;
  }
  c.hp.current = Math.max(
    c.hp.current,
    Math.min(c.hp.max - (c.hp.restOnly ?? 0), c.hp.current + Math.max(0, amount)),
  );
  c.revision++;
  if (c.hp.current > 0) {
    c.lifeState = 'alive';
    c.deathSaves = { successes: 0, failures: 0, stable: false, lastTurn: '' };
  }
  if (c.hp.current > 0)
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || e.label !== '0 HP',
    );
}
export function consumeAction(
  state: Campaign,
  c: Character,
  cost: 'flurry' | 'weapon' | 'action' | 'bonus' | 'reaction' | 'free',
  spell?: Spell,
  attackCount?: number,
) {
  if (state.combat.legendaryPause) throw new RuleError('Trwa okno akcji legendarnych.');
  if (c.plane) throw new RuleError('Postać jest na innym planie.');
  if (
    cost === 'reaction' &&
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('turn-away'))
  )
    throw new RuleError('Odpędzona istota nie może reagować.');
  if (
    cost === 'reaction' &&
    state.combat.effects.some(
      (e) => e.actorId === c.id && e.tags.some((t) => t.startsWith('confusion-')),
    )
  )
    throw new RuleError('Confusion blokuje reakcje.');
  if (cost === 'reaction' && hasEffect(state.combat, c.id, 'shocked', c))
    throw new RuleError('Shocking Grasp blokuje reakcje do początku następnej tury rzucającego.');
  if (c.familiar?.dismissed) throw new RuleError('Schowany familiar nie może wykonywać akcji.');
  if (!state.combat.active) return;
  if (state.combat.phase === 'initiative')
    throw new RuleError('Najpierw zatwierdź rzuty inicjatywy.');
  const actor = state.combat.actors.find((a) => a.id === c.id);
  if (!actor) throw new RuleError('Ta jednostka nie uczestniczy w walce.');
  if (
    c.hp.current === 0 ||
    c.lifeState === 'dead' ||
    isIncapacitated(state, c.id) ||
    hasEffect(state.combat, c.id, 'lethargy', c)
  )
    throw new RuleError('Jednostka jest niezdolna do działania.');
  if (cost !== 'reaction' && cost !== 'free' && state.combat.pendingMovement)
    throw new RuleError('Najpierw rozlicz reakcje na ruch.');
  if (cost !== 'reaction' && cost !== 'free' && state.combat.currentId !== c.id)
    throw new RuleError('Poczekaj na swoją turę.');
  if (
    cost !== 'reaction' &&
    cost !== 'free' &&
    state.chat.some(
      (e) =>
        e.action?.automatic &&
        e.action.waitingReactions &&
        e.action.targets?.some((t) => !t.applied),
    )
  )
    throw new RuleError('Najpierw rozlicz otwarte okno reakcji.');
  if (
    c.turnUses.extraAction &&
    state.combat.currentId === c.id &&
    (cost === 'action' || (cost === 'weapon' && !actor.attacks))
  ) {
    delete c.turnUses.extraAction;
    actor.action = true;
    actor.attackAction = false;
    actor.attacks = c.attacksPerAction;
  }
  if (spell && state.combat.currentId === c.id) {
    if (cost === 'bonus' && actor.incompatibleSpell)
      throw new RuleError(
        'W tej turze rzucono już zaklęcie niezgodne z bonusowym czarem (zasady 2014).',
      );
    if (actor.bonusSpell && !(spell.level === 0 && cost === 'action'))
      throw new RuleError(
        'Po bonusowym czarze w tej turze możesz rzucić tylko cantrip za akcję (2014).',
      );
  }
  if (spell && c.rage.active) throw new RuleError('W czasie Rage nie można rzucać zaklęć.');
  if (cost === 'flurry') {
    if (!actor.flurryRemaining) throw new RuleError('Brak ciosów Flurry of Blows.');
    actor.flurryRemaining--;
  } else if (cost === 'weapon') {
    if (
      attackCount !== undefined &&
      attackCount < c.attacksPerAction &&
      actor.attackAction &&
      actor.attacks >= attackCount
    )
      throw new RuleError('Dodatkowy atak Thirsting Blade wymaga broni paktu.');
    if (
      ((!actor.action && !actor.attackAction) || (actor.attackAction && actor.attacks <= 0)) &&
      actor.hasteAction
    ) {
      actor.hasteAction = false;
      state.combat.revision++;
      return;
    }
    if (!actor.attackAction) {
      if (!actor.action) throw new RuleError('Akcja została już zużyta.');
      actor.action = false;
      actor.attackAction = true;
      actor.attacks = attackCount ?? c.attacksPerAction;
    }
    if (actor.attacks <= 0) throw new RuleError('Wykorzystano wszystkie ataki tej akcji.');
    actor.attacks--;
  } else if (cost !== 'free') {
    if (!actor[cost])
      throw new RuleError(
        `${cost === 'action' ? 'Akcja' : cost === 'bonus' ? 'Bonus akcja' : 'Reakcja'} została już zużyta.`,
      );
    actor[cost] = false;
    if (cost === 'action') {
      actor.attacks = 0;
      actor.attackAction = false;
    }
  }
  if (spell && state.combat.currentId === c.id) {
    if (cost === 'bonus') actor.bonusSpell = true;
    else if (spell.level > 0 || cost !== 'action') actor.incompatibleSpell = true;
  }
  state.combat.revision++;
}
export function movementAllowed(state: Campaign, id: string) {
  if (!state.combat.active) return;
  if (state.combat.effects.some((e) => e.actorId === id && e.tags.includes('confused-still')))
    throw new RuleError('Confusion blokuje ruch.');
  if (state.combat.pendingMovement) throw new RuleError('Najpierw rozlicz ataki okazyjne na ruch.');
  if (state.combat.phase === 'initiative') throw new RuleError('Najpierw zatwierdź inicjatywę.');
  if (state.combat.currentId !== id)
    throw new RuleError('Ruch jest dostępny w turze tej jednostki.');
  if (
    state.chat.some(
      (e) =>
        e.action?.automatic &&
        e.action.waitingReactions &&
        e.action.targets?.some((t) => !t.applied),
    )
  )
    throw new RuleError('Najpierw rozlicz otwarte okno reakcji.');
  const c = state.characters.find((c) => c.id === id);
  if (
    !c ||
    c.plane ||
    c.hp.current === 0 ||
    isIncapacitated(state, id) ||
    state.combat.effects.some(
      (e) =>
        e.actorId === id &&
        ['grappled', 'restrained', 'lethargy'].includes(e.condition) &&
        !conditionSuppressed(c, e),
    )
  )
    throw new RuleError('Stan jednostki uniemożliwia ruch.');
}
export function checkIce(state: Campaign, c: Character, dc: number, d20 = () => randomInt(1, 21)) {
  if (!dc || !c.hp.current || hasTravel(c, 'snow') || hasEffect(state.combat, c.id, 'prone'))
    return;
  const rolls = Number(c.domainTargets.fatigue) > 0 ? [d20(), d20()] : [d20()],
    bonus = skillBonus(c, 'acrobatics'),
    result = Math.min(...rolls) + bonus;
  const fell = result < dc && addCondition(state, c.id, 'prone', 'Poślizg na lodzie');
  combatLog(
    state,
    c.name + ' · Lód · Akrobatyka ' + result + ' / ST ' + dc + (fell ? ' · upadek' : ''),
    [c.id],
    {
      label: 'Lód',
      mode: rolls.length > 1 ? 'disadvantage' : 'normal',
      bonus,
      dice: rolls,
      result,
    },
  );
}
export function spendMovement(
  state: Campaign,
  id: string,
  from: { x: number; y: number; altitude?: number },
  to: { x: number; y: number; altitude?: number },
) {
  const c = state.characters.find((c) => c.id === id),
    actor = state.combat.actors.find((a) => a.id === id);
  if (c && state.combat.active && state.combat.currentId === id) {
    const entry = bindingEntry(state, c, from, to);
    if (entry) Object.assign(to, entry);
  }
  if (state.combat.legendaryPause) throw new RuleError('Trwa okno akcji legendarnych.');
  if (c?.plane) throw new RuleError('Postać znajduje się na innym planie.');
  if (
    crossesWall(
      state,
      from,
      to,
      !!c && !!domainPower(c, 'stoneGlide'),
      !!c && !!domainPower(c, 'fluidBody'),
    )
  )
    throw new RuleError('Ściana lub przeszkoda blokuje przejście.');
  for (const obj of state.characters) {
    if (
      state.combat.effects.some(
        (e) => e.actorId === id && ['gas', 'ethereal'].includes(e.dose?.kind ?? ''),
      ) ||
      obj.id === id ||
      obj.creatureType !== 'object' ||
      (obj.objectOpen !== false &&
        !state.scene.tokens.some((t) => t.id === obj.id && t.cuts?.length)) ||
      obj.remains === 'dust' ||
      (c && domainPower(c, 'fluidBody') && characterTags(obj).includes('gap-1-inch')) ||
      (c &&
        domainPower(c, 'stoneGlide') &&
        characterTags(obj).some((t) => ['natural-earth', 'natural-stone'].includes(t)))
    )
      continue;
    const t = state.scene.tokens.find((t) => t.id === obj.id);
    if (!t || inPassage(state, t)) continue;
    if (t.cuts?.length || obj.size === 'huge' || obj.size === 'gargantuan') {
      if (
        solidHit(
          t,
          obj.size === 'gargantuan' ? 4 : 3,
          t.cuts ?? [],
          state.scene.grid.size,
          from,
          to,
          Math.max(0, (state.scene.tokens.find((x) => x.id === id)?.footprint ?? 1) / 2 - 0.00001),
        )
      )
        throw new RuleError('Obiekt blokuje przejście.');
      continue;
    }
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const f = Math.min(1, ((t.x - from.x) * dx + (t.y - from.y) * dy) / (dx * dx + dy * dy));
    if (
      f > 0 &&
      Math.hypot(t.x - from.x - f * dx, t.y - from.y - f * dy) < state.scene.grid.size / 2
    )
      throw new RuleError('Obiekt blokuje przejście.');
  }
  if (c) {
    const g = c.terrain?.surface,
      f = airGear(c);
    if (c.terrain?.descending) throw new RuleError('Trwa opadanie.');
    if (f?.flags.includes('levitate') && (from.x !== to.x || from.y !== to.y) && g !== 'climb')
      throw new RuleError(
        'Lewitacja pozwala tylko na ruch pionowy. Wybierz wspinaczkę przy ścianie.',
      );
    if (
      !c.flight.active &&
      !c.jumpMode &&
      !state.scene.tokens.find((t) => t.id === id)?.naturalFlight
    ) {
      if (
        (g === 'wall' || g === 'slick') &&
        !modes(c).some(
          (p) => p.flags.includes('walls') && (g !== 'slick' || !p.flags.includes('dry')),
        )
      )
        throw new RuleError('Brak przyczepności na tej powierzchni.');
      if (g === 'liquid' && !hasTravel(c, 'water')) throw new RuleError('Brak chodu po cieczy.');
    }
  }
  if (c?.jumpMode) {
    const runup = !c.jumpMode.standing;
    if (runup && state.combat.active && (actor?.walked ?? 0) < 10)
      throw new RuleError('Skok z rozbiegu wymaga 10 stóp wcześniejszego ruchu.');
    const maximum =
      abilityScore(c, 'str') *
      (runup ? 1 : 0.5) *
      (actor?.windStep ? 2 : 1) *
      Math.max(hasEffect(state.combat, c.id, 'jumpSpell') ? 3 : 1, bonusTotal(c, 'jumpMultiplier'));
    if (feetDistance(from, to, state.scene.grid.size) > maximum + 0.01)
      throw new RuleError(`Skok w dal: maksymalnie ${maximum} stóp.`);
  }
  if (!state.combat.active) {
    if (c) pulseSteps(state, c, 'enter', undefined, { from, to });
    if (c)
      checkIce(
        state,
        c,
        movementTrace(
          state.scene,
          state.combat,
          from,
          to,
          c.flight.active ||
            !!c.jumpMode ||
            !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight,
        ).slipDC,
      );
    if (c)
      creatureMove(
        state,
        c,
        from,
        to,
        (n) => randomInt(1, n + 1),
        c.flight.active ||
          !!c.jumpMode ||
          !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight,
      );
    return;
  }
  movementAllowed(state, id);
  if (!c || !actor) throw new RuleError('Brak jednostki.');
  for (const e of state.combat.effects.filter(
    (e) => e.actorId === id && e.tags.includes('turn-away'),
  )) {
    const src = state.scene.tokens.find((t) => t.id === e.sourceId);
    if (
      src &&
      feetDistance(src, to, state.scene.grid.size) <
        feetDistance(src, from, state.scene.grid.size) - 0.01
    )
      throw new RuleError('Odpędzenie · nie możesz podejść do źródła.');
  }
  const airborne =
    c.flight.active || !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight || !!c.jumpMode;
  const trace = route(state.scene, state.combat, c, from, to, airborne);
  if (state.combat.active && c)
    pulseOaths(
      state,
      c,
      () => randomInt(1, 21),
      (n) => randomInt(1, n + 1),
      { from, to },
    );
  if (actor.moved + trace.cost > movementBudget(c, state.combat) + 0.01)
    throw new RuleError('Za mało ruchu w tej turze (uwzględniono trudny teren).');
  actor.moved += trace.cost;
  const walkedAfter = airborne ? 0 : (actor.walked ?? 0) + trace.distance;
  const pending = offerOpportunity(state, id, from, to, trace.cost, airborne);
  if (pending && state.combat.pendingMovement)
    state.combat.pendingMovement.walkedAfter = walkedAfter;
  if (!pending) {
    actor.walked = walkedAfter;
    applyMovementZones(state, id, from, to, airborne);
  }
  state.combat.revision++;
  return pending;
}
export function applyMovementZones(
  state: Campaign,
  id: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  airborne?: boolean,
) {
  const c = state.characters.find((c) => c.id === id)!;
  if (c) creatureMove(state, c, from, to, (n) => randomInt(1, n + 1), airborne);
  if (
    !airborne &&
    state.combat.zones.some(
      (z) => z.spellId === 'dose-grease' && !areaContains(z.area, from, state.scene.grid.size),
    )
  )
    greaseCheck(state, c, to);
  const trace = movementTrace(
    state.scene,
    state.combat,
    from,
    to,
    airborne ?? (c.flight.active || !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight),
  );
  if (c) pulseSteps(state, c, 'enter', undefined, { from, to });
  if (c) checkIce(state, c, trace.slipDC);
  state.combat.zoneTravel ??= [];
  for (const zone of trace.zones) {
    let travel = state.combat.zoneTravel.find((t) => t.actorId === id && t.zoneId === zone.id);
    if (!travel) {
      travel = { actorId: id, zoneId: zone.id, remainder: 0 };
      state.combat.zoneTravel.push(travel);
    }
    const total = travel.remainder + zone.distance,
      steps = Math.floor((total + 1e-7) / 5);
    travel.remainder = Math.max(0, total - steps * 5);
    if (steps) {
      const dice = Array.from({ length: steps * 2 }, () => randomInt(1, 5)),
        raw = dice.reduce((a, b) => a + b, 0),
        adjusted = damageAdjustment(c, raw, 'piercing', true, false, aura(state, c, 'wardAura'));
      combatLog(
        state,
        `${c.name}: Spike Growth, ${steps * 5} stóp przez kolce; ${adjusted.amount} kłutych.`,
        [id],
        {
          mode: 'normal',
          dice,
          result: raw,
          bonus: 0,
          label: 'Spike Growth · ruch',
          formula: `${steps * 2}d4`,
          groups: [{ label: 'Magiczne kłute', sides: 4, dice, bonus: 0, sign: 1 }],
        },
      );
      receiveDamage(state, c, adjusted.amount);
    }
  }
}

export function spellTargets(
  state: Campaign,
  person: Identity,
  c: Character,
  spell: Spell,
  slot: number,
  ids: string[],
  point: { x: number; y: number } | undefined,
  angle: number,
  deliveryId?: string,
) {
  const origin =
    illusionOrigin(state, c.id, deliveryId ?? '') ??
    state.scene.tokens.find((t) => t.id === (deliveryId || c.id));
  if (!origin) throw new RuleError('Brak tokena rzucającego.');
  const t = spell.targeting;
  let area: Area | null = null;
  if (t.kind === 'self') {
    if (ids.length !== 1 || ids[0] !== c.id)
      throw new RuleError('To zaklęcie działa na rzucającego.');
  }
  if (t.kind === 'area') {
    const center = t.origin === 'caster' ? origin : point && { x: point.x, y: point.y };
    if (
      !center ||
      center.x < 0 ||
      center.y < 0 ||
      center.x > state.scene.width ||
      center.y > state.scene.height
    )
      throw new RuleError('Wybierz punkt obszaru na mapie.');
    if (
      feetDistance(origin, center, state.scene.grid.size) > t.rangeFeet + 0.01 &&
      t.origin !== 'caster'
    )
      throw new RuleError('Środek obszaru jest poza zasięgiem.');
    area = {
      altitude: t.origin === 'caster' ? origin.altitude : 0,
      x: center.x,
      y: center.y,
      angle,
      shape: t.shape,
      sizeFeet: Math.min(1000, t.sizeFeet + Math.max(0, slot - spell.level) * t.extraSizePerSlot),
      widthFeet: t.widthFeet,
      heightFeet: t.heightFeet,
      ring: t.ring,
    };
    area = forwardArea(area, t, state.scene.grid.size);
  } else if (ids.length < 1 || ids.length > targetCount(t, spell.level, slot, c.level))
    throw new RuleError('Nieprawidłowa liczba celów dla tego poziomu zaklęcia.');
  if (!spell.separateAttacks && new Set(ids).size !== ids.length)
    throw new RuleError('Wybierz każdy cel tylko raz.');
  for (const id of ids) {
    const target = state.scene.tokens.find(
      (e) => e.id === id && (person.role === 'dm' || e.visible),
    );
    if (
      !target ||
      !state.characters.some((e) => e.id === id) ||
      (person.role !== 'dm' &&
        target.ownerId !== person.id &&
        !playerSees(state, person.id, target))
    )
      throw new RuleError('Cel nie ma karty jednostki lub nie jest widoczny.');
    if (
      area
        ? !areaContains(area, target, state.scene.grid.size)
        : t.kind !== 'self' &&
          feetDistance(origin, target, state.scene.grid.size) > t.rangeFeet + 0.01
    )
      throw new RuleError('Cel jest poza zasięgiem lub obszarem.');
  }
  if (t.clusterFeet && ids.length > 1) {
    const tokens = state.scene.tokens.filter((x) => ids.includes(x.id));
    if (
      tokens.some((a) =>
        tokens.some((b) => feetDistance(a, b, state.scene.grid.size) > t.clusterFeet! + 0.01),
      )
    )
      throw new RuleError('Cele muszą być w odległości do ' + t.clusterFeet + ' stóp od siebie.');
  }
  return area;
}
export function addCondition(
  state: Campaign,
  id: string,
  condition: Condition,
  label: string,
  sourceId: string | null = null,
  concentrationId: string | null = null,
  duration = 0,
  saveAbility: Character['spellAbility'] | null = null,
  dc = 10,
  timing: 'start' | 'end' = 'end',
  tags: string[] = [],
) {
  if (
    condition === 'invisible' &&
    state.combat.effects.some((e) => e.actorId === id && e.tags.includes('branded'))
  )
    return false;
  if (
    ['charmed', 'frightened'].includes(condition) &&
    protectedTypes.includes(state.characters.find((c) => c.id === sourceId)?.creatureType ?? '') &&
    state.combat.effects.some(
      (e) => e.actorId === id && e.tags.includes('power-protection-from-evil-and-good'),
    )
  )
    return false;
  const guarded = state.characters.find((v) => v.id === id);
  if (
    guarded &&
    ((condition === 'charmed' && aura(state, guarded, 'devotionAura')) ||
      (['charmed', 'frightened'].includes(condition) &&
        pure(
          guarded,
          state.characters.find((a) => a.id === sourceId),
        )))
  )
    return false;
  if (state.combat.effects.length >= 150) throw new RuleError('Limit 150 aktywnych stanów.');
  const c = state.characters.find((c) => c.id === id),
    immunity = c
      ? immunityReason(c, condition, [...tags, ...(concentrationId ? ['spell-effect'] : [])])
      : null;
  if (
    c &&
    condition === 'restrained' &&
    hasTravel(c, 'web') &&
    (tags.includes('web') ||
      state.combat.concentrations.some((k) => k.id === concentrationId && k.spellId === 'web'))
  )
    return false;
  if (
    c &&
    condition === 'charmed' &&
    domainPower(c, 'natureWard') &&
    state.characters.some((a) => a.id === sourceId && ['fey', 'elemental'].includes(a.creatureType))
  )
    return false;
  if (c?.summon?.projection) return false;
  if (immunity) {
    combatLog(state, `${c!.name}: nie można nałożyć stanu — ${immunity}.`, [id]);
    return false;
  }
  state.combat.effects.push({
    id: randomUUID(),
    actorId: id,
    condition,
    label,
    sourceId,
    concentrationId,
    saveAbility,
    dc,
    timing,
    tags,
    expiresRound: duration ? state.combat.round + duration : null,
  });
  if (
    c &&
    isIncapacitated(state, c.id) &&
    state.characters.some((e) => e.summon?.projection && e.summon.parentId === id)
  )
    projectionTick(state, c, true);
  if (condition === 'charmed' && tags.includes('disable-charm'))
    addCondition(
      state,
      id,
      'incapacitated',
      label,
      sourceId,
      concentrationId,
      duration,
      null,
      dc,
      timing,
      ['spell-effect', ...(tags.includes('break-damage') ? ['break-damage'] : [])],
    );
  if (condition === 'prone' && c && domainPower(c, 'overturn'))
    addCondition(state, id, 'incapacitated', 'Odwrócony na grzbiet', id, null, 0, null, 10, 'end', [
      'overturned',
    ]);
  if (condition === 'unconscious' && c?.wildShape) revertShape(c, state);
  if (disabledConditions.includes(condition)) endConcentration(state, id, 'utracona przez stan');
  return true;
}
