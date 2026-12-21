import { effectiveFeatures, conditionSuppressed } from '../shared/character-extras.js';
import { abilityScore } from '../shared/character-extras.js';
import { offerOpportunity } from './opportunity.js';
import { revertShape } from './wild-shape.js';
import { randomUUID, randomInt } from 'node:crypto';
import { z } from 'zod';
import {
  areaContains,
  disabledConditions,
  feetDistance,
  targetCount,
  type Area,
  type CombatCheck,
  type Condition,
} from '../shared/combat.js';
import { saveBonus, type Character, type Spell } from '../shared/characters.js';
import { bonusTotal, advantageReason, immunityReason } from '../shared/character-extras.js';
import { magicalSaveAdvantage } from '../shared/character-extras.js';
import { damageKey } from '../shared/progression-schema.js';
import { drawD20, rollReview, damageAdjustment } from './rules-runtime.js';
import { removeSummon } from './entity-lifecycle.js';
import type { Campaign, Identity, RollMode } from '../shared/model.js';
import { RuleError } from './errors.js';
import { hasEffect, movementBudget } from '../shared/effects.js';
import { movementTrace } from '../shared/movement.js';
import { fogReveals } from '../shared/encounter-schema.js';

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
  const concentrationIds = state.combat.concentrations
    .filter((e) => e.actorId === id)
    .map((e) => e.id);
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
    (e) => e.kind !== 'concentration' || e.actorId !== id || e.success !== null,
  );
  c.concentration = null;
  for (const pet of [...state.characters].filter(
    (p) => p.summon?.parentId === id && p.summon.expiresOn === 'concentration',
  ))
    removeSummon(state, pet.id);
  c.revision++;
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
    combatLog(state, `${c.name}: Careful Spell — automatyczny sukces pierwszego save.`, [c.id]);
    applyCheckOutcome(state, check, c);
    state.combat.revision++;
    return;
  }
  const hasAdv =
    mode === 'advantage' ||
    !!advantage ||
    (check.ability === 'str' && hasEffect(state.combat, c.id, 'enlarged', c)) ||
    (check.ability === 'dex' &&
      hasEffect(state.combat, c.id, 'dodging', c) &&
      !isIncapacitated(state, c.id));
  const hasDis =
    mode === 'disadvantage' ||
    !!check.disadvantage ||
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
  const bless = hasEffect(state.combat, c.id, 'blessed', c) ? randomInt(1, 5) : 0;
  const cover =
    check.ability === 'dex' && source?.sourceId !== 'sacred-flame'
      ? (state.chat.find((e) => e.id === check.entryId)?.action?.coverBonus ?? 0)
      : 0;
  const bonus = saveBonus(c, check.ability) + bless + cover;
  const drawn =
    choice === 'roll' ? drawD20(state, c, 'save', d20, mode === 'normal' ? 1 : 2, mode) : null;
  const dice = drawn?.dice ?? [];
  const result = dice.length
    ? (mode === 'disadvantage' ? Math.min(...dice) : Math.max(...dice)) + bonus
    : 0;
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
    if (condition)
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
      combatLog(
        state,
        `${check.label}: save nieudany. DM wybiera upuszczany przedmiot / odepchnięcie do 15 stóp (bez ataków okazyjnych).`,
        [check.maneuverSourceId, c.id],
      );
  }
  if (!check.success && check.kind === 'concentration') {
    const current = state.combat.concentrations.find((e) => e.actorId === c.id);
    if (check.concentrationId === null || current?.id === check.concentrationId)
      endConcentration(state, c.id, 'utracona');
  }
  if (check.success && check.kind === 'condition')
    state.combat.effects = state.combat.effects.filter((e) => e.id !== check.effectId);
}
export function receiveDamage(
  state: Campaign,
  c: Character,
  amount: number,
  d20 = () => randomInt(1, 21),
  type = '',
  critical = false,
) {
  const adjusted = type ? damageAdjustment(c, amount, type) : { amount, reason: '' };
  if (adjusted.reason)
    combatLog(state, `${c.name}: ${amount} → ${adjusted.amount} obrażeń · ${adjusted.reason}.`, [
      c.id,
    ]);
  const damage = Math.max(0, Math.floor(adjusted.amount)),
    absorbed = Math.min(c.hp.temp, damage);
  if (
    damage > 0 &&
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('magical-sleep'))
  ) {
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || !e.tags.includes('magical-sleep'),
    );
    combatLog(state, `${c.name}: magiczny sen przerwany przez obrażenia.`, [c.id]);
  }
  const formAbsorbed = c.wildShape ? Math.min(c.wildShape.hp, damage - absorbed) : 0;
  if (c.wildShape) {
    c.wildShape.hp -= formAbsorbed;
    if (c.wildShape.hp <= 0) revertShape(c);
  }
  const atZero = c.hp.current === 0,
    effective = damage - absorbed - formAbsorbed;
  if (atZero && damage > 0 && c.lifeState !== 'dead' && !c.familiar) {
    c.deathSaves.stable = false;
    c.deathSaves.failures = Math.min(3, c.deathSaves.failures + (critical ? 2 : 1));
  }
  const massive = effective - c.hp.current >= c.hp.max;
  c.hp.temp -= absorbed;
  c.hp.current = Math.max(0, c.hp.current - (damage - absorbed - formAbsorbed));
  c.revision++;
  if (damage > 0) c.rage.damaged = true;
  if (c.hp.current === 0) {
    c.rage.active = false;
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
  if (damage > 0 && c.concentration) {
    const concentration = state.combat.concentrations.find((e) => e.actorId === c.id);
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
  state.combat.revision++;
}
export function receiveHealing(state: Campaign, c: Character, amount: number) {
  if (hasEffect(state.combat, c.id, 'healingBlocked', c)) {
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
  c.hp.current = Math.min(c.hp.max, c.hp.current + Math.max(0, amount));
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
export function spendMovement(
  state: Campaign,
  id: string,
  from: { x: number; y: number; altitude?: number },
  to: { x: number; y: number; altitude?: number },
) {
  const c = state.characters.find((c) => c.id === id),
    actor = state.combat.actors.find((a) => a.id === id);
  if (c?.jumpMode) {
    const runup = !c.jumpMode.standing;
    if (runup && state.combat.active && (actor?.walked ?? 0) < 10)
      throw new RuleError('Skok z rozbiegu wymaga 10 stóp wcześniejszego ruchu.');
    const maximum =
      abilityScore(c, 'str') *
      (runup ? 1 : 0.5) *
      (actor?.windStep ? 2 : 1) *
      Math.max(1, bonusTotal(c, 'jumpMultiplier'));
    if (feetDistance(from, to, state.scene.grid.size) > maximum + 0.01)
      throw new RuleError(`Skok w dal: maksymalnie ${maximum} stóp.`);
  }
  if (!state.combat.active) return;
  movementAllowed(state, id);
  if (!c || !actor) throw new RuleError('Brak jednostki.');
  const airborne =
    c.flight.active || !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight || !!c.jumpMode;
  const trace = movementTrace(
    state.scene,
    state.combat,
    from,
    to,
    airborne,
    effectiveFeatures(c).some((f) => f.freeAction),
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
  const trace = movementTrace(
    state.scene,
    state.combat,
    from,
    to,
    airborne ?? (c.flight.active || !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight),
  );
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
        adjusted = damageAdjustment(c, raw, 'piercing', true);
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
  const origin = state.scene.tokens.find((t) => t.id === (deliveryId || c.id));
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
    };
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
      (person.role !== 'dm' && target.ownerId !== person.id && !fogReveals(state.scene, target))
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
  if (state.combat.effects.length >= 150) throw new RuleError('Limit 150 aktywnych stanów.');
  const c = state.characters.find((c) => c.id === id),
    immunity = c
      ? immunityReason(c, condition, [...tags, ...(concentrationId ? ['spell-effect'] : [])])
      : null;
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
  if (condition === 'unconscious' && c?.wildShape) revertShape(c);
  if (disabledConditions.includes(condition)) endConcentration(state, id, 'utracona przez stan');
  return true;
}
export const castExtrasSchema = z.object({
  targetIds: z.array(z.string().max(80)).max(40).default([]),
  point: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
  angle: z
    .number()
    .min(-Math.PI * 2)
    .max(Math.PI * 2)
    .default(0),
  combatRevision: z.number().int().optional(),
});
