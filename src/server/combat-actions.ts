import {
  abilityScore,
  effectiveFeatures,
  conditionSuppressed,
} from '../shared/character-extras.js';
import { syncEquipment } from '../shared/equipment.js';
import { advanceItemSummons } from './entity-lifecycle.js';
import { itemPools } from '../shared/magic-items.js';
import { applyItemRules } from './item-rules.js';
import { addGenieWrath, applyCrusher } from './attack-riders.js';
import { damageKey } from '../shared/progression-schema.js';
import { maneuverRider } from './maneuvers.js';
import { finishOpportunityMovement } from './opportunity.js';
import { randomInt } from 'node:crypto';
import { revertShape, advanceShapeTime } from './wild-shape.js';
import { advanceUndeadTime } from './undead.js';
import { deathSave } from './survival.js';
import { z } from 'zod';
import { feetDistance, conditionIds, conditionNames, type Condition } from '../shared/combat.js';
import { blankCharacter, modifier, abilityBonus } from '../shared/characters.js';
import { bonusTotal, immunityReason, itemActive } from '../shared/character-extras.js';
import type { Campaign, Identity } from '../shared/model.js';
import { snapPosition } from '../shared/model.js';
import {
  applyMovementZones,
  addCheck,
  addCondition,
  characterAccess,
  combatLog,
  consumeAction,
  endConcentration,
  receiveDamage,
  receiveHealing,
  resolveCheck,
} from './combat-rules.js';
import { RuleError } from './errors.js';
import { drawD20, rollReview, damageAdjustment } from './rules-runtime.js';
import { classLevel } from '../shared/rule-packs.js';
import { hasEffect } from '../shared/effects.js';

export const combatCommandSchema = z.object({
  requestId: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  kind: z.enum([
    'opportunityPass',
    'deathSave',
    'stabilize',
    'start',
    'end',
    'next',
    'initiative',
    'budget',
    'effect',
    'removeEffect',
    'check',
    'apply',
    'settings',
    'concentrationEnd',
    'removeZone',
    'undoMovement',
    'lifeState',
  ]),
  actorId: z.string().max(80).default(''),
  tokenIds: z.array(z.string().max(80)).max(50).default([]),
  value: z.number().int().min(-1000).max(1000).default(0),
  id: z.string().max(100).default(''),
  targetId: z.string().max(80).default(''),
  resource: z.enum(['action', 'bonus', 'reaction', 'attacks', 'movement']).default('action'),
  condition: z.enum(conditionIds).default('prone'),
  saveAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).nullable().default(null),
  dc: z.number().int().min(0).max(1000).default(10),
  timing: z.enum(['start', 'end']).default('end'),
  rounds: z.number().int().min(0).max(10000).default(0),
  mode: z.enum(['normal', 'advantage', 'disadvantage']).default('normal'),
  choice: z.enum(['roll', 'fail', 'pass']).default('roll'),
  accept: z.boolean().default(true),
  auto: z.boolean().default(false),
  magical: z.boolean().default(false),
});
const dmOnly = (person: Identity) => {
  if (person.role !== 'dm') throw new RuleError('To działanie jest dostępne tylko dla DM-a.');
};
function turnChecks(state: Campaign, id: string, timing: 'start' | 'end') {
  const key = `turn:${state.combat.round}:${id}:${timing}`;
  for (const effect of state.combat.effects.filter(
    (e) => e.actorId === id && e.saveAbility && e.timing === timing,
  )) {
    if (state.combat.checks.some((c) => c.entryId === key && c.effectId === effect.id)) continue;
    addCheck(state, {
      actorId: id,
      kind: 'condition',
      ability: effect.saveAbility!,
      dc: effect.dc,
      label: `${effect.label} · ${timing === 'start' ? 'początek' : 'koniec'} tury`,
      entryId: key,
      effectId: effect.id,
      concentrationId: null,
      condition: effect.condition,
      spell: effect.tags.includes('spell-effect') || !!effect.concentrationId,
      magical: effect.tags.includes('magical'),
    });
  }
}
export function beginTurn(state: Campaign, id: string, d20 = () => randomInt(1, 21)) {
  for (const a of state.combat.actors) delete a.usedItemRules;
  const actor = state.combat.actors.find((a) => a.id === id)!,
    c = state.characters.find((c) => c.id === id)!;
  Object.assign(actor, {
    action: true,
    bonus: true,
    reaction: true,
    attacks: c.attacksPerAction,
    attackAction: false,
    attackWeapons: [],
    moved: 0,
    walked: 0,
    bonusSpell: false,
    incompatibleSpell: false,
    hasteAction: hasEffect(state.combat, id, 'haste'),
    extraMovement: 0,
    flurryRemaining: 0,
    windStep: false,
    turnNaturalFlight: !!state.scene.tokens.find((t) => t.id === id)?.naturalFlight,
    turnStart: (() => {
      const t = state.scene.tokens.find((t) => t.id === id);
      return t ? { x: t.x, y: t.y, altitude: t.altitude } : null;
    })(),
  });
  state.combat.effects = state.combat.effects.filter(
    (e) => !(e.sourceId === id && e.tags.includes('crusher-critical')),
  );
  delete c.turnUses.hadar;
  delete c.turnUses.genieWrath;
  const hadShield = c.modifiers.some((m) => m.id === 'reaction-shield');
  c.modifiers = c.modifiers.filter((m) => m.id !== 'reaction-shield');
  if (hadShield) c.revision++;
  if (c.flight.expiresRound !== null && state.combat.round >= c.flight.expiresRound)
    c.flight.active = false;
  state.combat.help = state.combat.help?.filter((h) => h.helperId !== id);
  state.combat.currentId = id;
  for (const concentration of [...state.combat.concentrations])
    if (
      concentration.actorId === id &&
      concentration.expiresRound !== null &&
      state.combat.round >= concentration.expiresRound
    )
      endConcentration(state, id, 'zakończona po upływie czasu');
  state.combat.effects = state.combat.effects.filter(
    (e) =>
      !(
        !e.tags.includes('guiding-bolt') &&
        e.condition !== 'healingBlocked' &&
        e.expiresRound !== null &&
        state.combat.round >= e.expiresRound &&
        (e.sourceId ?? e.actorId) === id
      ),
  );
  if (
    c.hp.current &&
    state.combat.effects.some(
      (e) => e.actorId === id && e.condition === 'burning' && e.tags.includes('item-fire'),
    )
  ) {
    const amount = damageAdjustment(c, randomInt(1, 5), 'fire', true).amount;
    if (amount) receiveDamage(state, c, amount, d20);
    combatLog(state, c.name + ' · podpalenie · ' + amount + ' ognia', [id]);
  }
  turnChecks(state, id, 'start');
  for (const effect of state.combat.effects)
    if (effect.actorId === id && effect.condition === 'lethargy')
      effect.tags = ['lethargy-active-turn'];
  state.combat.zones = state.combat.zones.filter(
    (z) => !(z.actorId === id && z.expiresRound !== null && state.combat.round >= z.expiresRound),
  );
  if (
    c.hp.current === 0 &&
    c.lifeState !== 'dead' &&
    !c.deathSaves.stable &&
    effectiveFeatures(c).some((f) => f.stabilizeDying)
  ) {
    c.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: '' };
    c.revision++;
    combatLog(state, c.name + ': automatyczna stabilizacja dzięki wyposażeniu.', [c.id]);
  }
  deathSave(state, c, d20);
  combatLog(state, `Runda ${state.combat.round} · tura: ${c.name}.`, [id]);
}
export function combatCommand(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof combatCommandSchema>,
  d20: () => number,
  die: (sides: number) => number = (sides) => randomInt(1, sides + 1),
) {
  const combat = state.combat;
  if (
    !['check', 'apply', 'removeEffect', 'concentrationEnd'].includes(input.kind) &&
    input.revision !== combat.revision
  )
    throw new RuleError('Stan walki zmienił się. Spróbuj ponownie.');
  if (input.kind === 'opportunityPass') {
    const o = combat.opportunities?.find((o) => o.id === input.id);
    if (!o) throw new RuleError('Okno reakcji już zamknięte.');
    characterAccess(state, person, o.actorId);
    combat.opportunities = combat.opportunities?.filter((w) => w.id !== o.id);
    finishOpportunityMovement(state);
    combat.revision++;
    return;
  }
  if (input.kind === 'deathSave') {
    const c = characterAccess(state, person, input.actorId);
    if (state.combat.active)
      throw new RuleError('Death save wykonuje się automatycznie na początku tury.');
    deathSave(state, c, d20, true);
    combat.revision++;
    return;
  }
  if (input.kind === 'stabilize') {
    dmOnly(person);
    const healer = characterAccess(state, person, input.actorId),
      target = state.characters.find((c) => c.id === input.targetId);
    if (!target || target.hp.current || target.lifeState === 'dead')
      throw new RuleError('Wybierz żywą postać z 0 HP.');
    const a = state.scene.tokens.find((t) => t.id === healer.id),
      b = state.scene.tokens.find((t) => t.id === target.id);
    if (!a || !b || feetDistance(a, b, state.scene.grid.size) > 5.01)
      throw new RuleError('Stabilizacja wymaga dotyku.');
    consumeAction(state, healer, 'action');
    const roll =
      d20() +
      modifier(abilityScore(healer, 'wis')) +
      (healer.skillRanks.medicine ?? 0) * (2 + Math.floor((healer.level - 1) / 4));
    if (roll >= 10) {
      target.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: '' };
      target.revision++;
    }
    combatLog(
      state,
      `${healer.name}: Medycyna ${roll} / DC 10 → ${target.name}${roll >= 10 ? ' stabilny' : ''}.`,
      [healer.id, target.id],
    );
    combat.revision++;
    return;
  }
  if (input.kind === 'start') {
    dmOnly(person);
    if (combat.active) throw new RuleError('Walka już trwa.');
    for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    if (!input.tokenIds.length || new Set(input.tokenIds).size !== input.tokenIds.length)
      throw new RuleError('Wybierz uczestników walki.');
    combat.actors = [];
    combat.checks = combat.checks.filter((c) => c.success === null);
    for (const id of input.tokenIds) {
      const token = state.scene.tokens.find((t) => t.id === id);
      if (!token) throw new RuleError('Nie ma takiego tokena.');
      let c = state.characters.find((c) => c.id === id);
      if (!c) {
        if (state.characters.length >= 50) throw new RuleError('Limit 50 kart jednostek.');
        c = blankCharacter(id, token.ownerId ?? person.id, token.name);
        c.className = 'NPC · ustaw statystyki';
        c.weapons = [
          {
            id: 'basic',
            name: 'Podstawowy atak',
            ability: 'str',
            proficient: true,
            equipped: true,
            attackBonus: 0,
            damage: { count: 1, sides: '6', bonus: 0, type: 'Fizyczne' },
            range: '5 stóp',
          },
        ];
        c.pinned = ['weapon:basic'];
        state.characters.push(c);
      }
      const follower =
        !!c.summon &&
        c.summon.initiativeMode === 'after-owner' &&
        input.tokenIds.includes(c.summon.parentId);
      const drawn = follower
          ? { natural: 0, dice: [], replacement: undefined }
          : drawD20(state, c, 'initiative', d20),
        natural = drawn.natural,
        initiative =
          natural + abilityBonus(c, 'dex') + c.initiativeBonus + bonusTotal(c, 'initiative');
      combat.actors.push({
        id,
        initiative,
        action: true,
        bonus: true,
        reaction: true,
        attacks: c.attacksPerAction,
        attackAction: false,
        moved: 0,
        bonusSpell: false,
        incompatibleSpell: false,
        turnStart: null,
      });
      if (!follower)
        combatLog(state, `${c.name}: inicjatywa ${initiative}.`, [id], {
          label: 'Inicjatywa',
          dice: [natural],
          bonus: initiative - natural,
          result: initiative,
          mode: 'normal',
          formula: `1d20 + ${initiative - natural}`,
          groups: [
            {
              label: 'Inicjatywa',
              sides: 20,
              dice: drawn.dice,
              bonus: initiative - natural,
              sign: 1,
            },
          ],
          review: rollReview(state, c, 'initiative', natural, drawn.dice, drawn.replacement),
        });
    }
    sortCombatOrder(state);
    for (const c of state.characters) {
      delete c.turnUses.hadar;
      delete c.turnUses.genieWrath;
      delete c.turnUses.crusherMove;
    }
    combat.active = true;
    combat.round = 1;
    combat.phase = state.chat.some(
      (e) => e.roll?.review?.kind === 'initiative' && e.roll.review.status === 'pending',
    )
      ? 'initiative'
      : 'active';
    if (combat.phase === 'active') beginTurn(state, combat.actors[0].id, d20);
    else combat.currentId = null;
  } else if (input.kind === 'lifeState') {
    dmOnly(person);
    const c = characterAccess(state, person, input.actorId);
    c.lifeState = input.value === 1 ? 'dead' : input.value === 2 ? 'unconscious' : 'alive';
    if (c.lifeState === 'dead') {
      revertShape(c);
      c.hp.current = 0;
      c.hp.temp = 0;
      endConcentration(state, c.id, 'zakończona przez śmierć');
      combat.effects = combat.effects.filter((e) => e.actorId !== c.id);
      state.proposals = state.proposals.filter((p) => p.actorId !== c.id);
    } else if (c.lifeState === 'alive' && !c.hp.current) c.hp.current = 1;
    c.revision++;
    combatLog(
      state,
      `${c.name}: ${c.lifeState === 'dead' ? 'oznaczono śmierć' : c.lifeState === 'alive' ? 'przywrócono do życia' : 'nieprzytomność'}.`,
      [c.id],
    );
  } else if (input.kind === 'end') {
    dmOnly(person);
    for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    for (const e of state.chat)
      if (e.roll?.review?.kind === 'initiative') e.roll.review.status = 'accepted';
    combat.opportunities = [];
    finishOpportunityMovement(state);
    combat.pendingMovement = null;
    combat.active = false;
    combat.currentId = null;
    combat.actors = [];
    combatLog(state, 'DM zakończył walkę. Koncentracja i pozostałe efekty zachowują swój stan.');
  } else if (input.kind === 'next') {
    if (!combat.active || !combat.currentId) throw new RuleError('Walka nie trwa.');
    if (combat.pendingMovement) throw new RuleError('Najpierw rozlicz ataki okazyjne.');
    const c = characterAccess(state, person, combat.currentId);
    if (state.proposals.some((p) => p.actorId === c.id))
      throw new RuleError('Najpierw rozstrzygnij zgłoszone działanie tej postaci.');
    if (state.chat.some((e) => e.action?.automatic && e.action.targets?.some((t) => !t.applied)))
      throw new RuleError('Najpierw rozlicz oczekujące działanie i reakcje.');
    if (
      state.chat.some((e) => e.roll?.review?.actorId === c.id && e.roll.review.status === 'pending')
    )
      throw new RuleError('Najpierw zatwierdź oczekujące rzuty postaci.');
    if (c.id !== combat.currentId) throw new RuleError('To nie Twoja tura.');
    turnChecks(state, c.id, 'end');
    combat.effects = combat.effects.filter(
      (e) =>
        !(
          (e.tags.includes('guiding-bolt') || e.condition === 'healingBlocked') &&
          e.sourceId === c.id &&
          e.expiresRound !== null &&
          combat.round >= e.expiresRound
        ),
    );
    if (combat.checks.some((check) => check.actorId === c.id && check.success === null)) {
      combatLog(state, `${c.name}: rozlicz oczekujące rzuty przed zakończeniem tury.`, [c.id]);
      combat.revision++;
      return;
    }
    if (c.rage.active) {
      const persistent = classLevel(c, 'barbarian') >= 15,
        expired = combat.round >= c.rage.startedRound + 10;
      if (expired || (!persistent && !c.rage.attacked && !c.rage.damaged)) {
        c.rage.active = false;
        const r = c.resources.find((r) => r.id === 'rage');
        if (r) r.active = false;
        combatLog(
          state,
          `${c.name}: Rage zakończony (${expired ? 'upłynął czas' : 'brak ataku na wroga i otrzymanych obrażeń'}).`,
          [c.id],
        );
      }
      c.rage.attacked = false;
      c.rage.damaged = false;
    }
    combat.effects = combat.effects.filter(
      (e) =>
        !(
          e.actorId === c.id &&
          e.condition === 'lethargy' &&
          e.tags.includes('lethargy-active-turn')
        ),
    );
    const roundBefore = combat.round;
    const index = combat.actors.findIndex((a) => a.id === combat.currentId);
    let next = (index + 1) % combat.actors.length,
      skipped = 0;
    while (
      skipped < combat.actors.length &&
      state.characters.some(
        (c) => c.id === combat.actors[next].id && (c.lifeState === 'dead' || c.familiar?.dismissed),
      )
    ) {
      if (next === 0) {
        combat.round++;
        advanceUndeadTime(state, 0.1);
        advanceShapeTime(state, 0.1);
      }
      next = (next + 1) % combat.actors.length;
      skipped++;
    }
    if (skipped === combat.actors.length) {
      combat.opportunities = [];
      finishOpportunityMovement(state);
      combat.pendingMovement = null;
      combat.active = false;
      combat.currentId = null;
      combat.actors = [];
      combatLog(state, 'Walka zakończona: brak aktywnych uczestników.');
      return;
    }
    for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    if (next === 0) {
      combat.round++;
      advanceUndeadTime(state, 0.1);
      advanceShapeTime(state, 0.1);
    }
    if (combat.round !== roundBefore) {
      const order = [...combat.actors.slice(next), ...combat.actors.slice(0, next)];
      advanceItemSummons(state, combat.round - roundBefore);
      const surviving = order.find(
        (a) =>
          combat.actors.includes(a) &&
          state.characters.some(
            (c) => c.id === a.id && c.lifeState !== 'dead' && !c.familiar?.dismissed,
          ),
      );
      if (!surviving) {
        combat.active = false;
        combat.currentId = null;
        combat.actors = [];
        return;
      }
      next = combat.actors.indexOf(surviving);
    }
    beginTurn(state, combat.actors[next].id, d20);
  } else if (input.kind === 'undoMovement') {
    if (!combat.active || combat.currentId !== input.actorId)
      throw new RuleError('Cofnięcie ruchu dotyczy aktywnej tury.');
    const c = characterAccess(state, person, input.actorId),
      actor = combat.actors.find((a) => a.id === c.id)!,
      token = state.scene.tokens.find((t) => t.id === c.id)!;
    if (!actor.turnStart) throw new RuleError('Ta tura nie ma zapisanego punktu startowego.');
    Object.assign(token, actor.turnStart, { altitude: actor.turnStart.altitude ?? 0 });
    token.naturalFlight = actor.turnNaturalFlight ?? token.naturalFlight;
    if (!token.naturalFlight && !c.flight.active) token.altitude = undefined;
    actor.walked = 0;
    token.revision++;
    actor.moved = 0;
    combatLog(state, `${c.name}: cofnięto ruch do początku tury.`, [c.id]);
  } else if (input.kind === 'initiative') {
    dmOnly(person);
    const actor = combat.actors.find((a) => a.id === input.actorId);
    if (!actor) throw new RuleError('Brak uczestnika.');
    actor.initiative = input.value;
    const card = state.characters.find((c) => c.id === actor.id);
    if (card?.summon) {
      card.summon.initiativeMode = 'own';
      card.revision++;
    }
    sortCombatOrder(state);
    combatLog(state, 'DM skorygował kolejność inicjatywy.');
  } else if (input.kind === 'budget') {
    const c = characterAccess(state, person, input.actorId),
      actor = combat.actors.find((a) => a.id === c.id);
    if (!actor || !combat.active) throw new RuleError('Brak aktywnej walki.');
    if (person.role === 'dm') {
      if (input.resource === 'attacks') actor.attacks = Math.max(0, Math.min(20, input.value));
      else if (input.resource === 'movement') actor.moved = Math.max(0, input.value);
      else {
        actor[input.resource] = Boolean(input.value);
        if (input.resource === 'action') {
          actor.attackAction = false;
          actor.attacks = input.value ? c.attacksPerAction : 0;
        }
      }
      combatLog(state, `DM skorygował zasób: ${c.name} · ${input.resource}.`, [c.id]);
    } else {
      if (!['action', 'bonus', 'reaction'].includes(input.resource))
        throw new RuleError('Tylko DM może korygować liczniki.');
      consumeAction(state, c, input.resource as 'action' | 'bonus' | 'reaction');
      combatLog(state, `${c.name}: wykorzystano ${input.resource}.`, [c.id]);
    }
  } else if (input.kind === 'effect') {
    dmOnly(person);
    const c = characterAccess(state, person, input.actorId);
    const applied = addCondition(
      state,
      c.id,
      input.condition,
      conditionNames[input.condition],
      null,
      null,
      input.rounds,
      input.saveAbility,
      input.dc,
      input.timing,
      input.magical ? ['magical'] : [],
    );
    if (applied)
      combatLog(state, `${c.name}: nałożono stan ${conditionNames[input.condition]}.`, [c.id]);
  } else if (input.kind === 'removeEffect') {
    dmOnly(person);
    const effect = combat.effects.find((e) => e.id === input.id);
    if (!effect) throw new RuleError('Stan już usunięto.');
    combat.effects = combat.effects.filter((e) => e.id !== input.id);
    if (
      effect.condition === 'haste' &&
      state.characters.some((c) => c.id === effect.actorId && c.hp.current > 0)
    )
      addCondition(
        state,
        effect.actorId,
        'lethargy',
        'Osłabienie po Haste',
        effect.actorId,
        null,
        0,
        null,
        10,
        'end',
        ['lethargy-await-turn'],
      );
    combatLog(state, `Usunięto stan ${effect.label}.`, [effect.actorId]);
  } else if (input.kind === 'removeZone') {
    const zone = combat.zones.find((z) => z.id === input.id);
    if (!zone) throw new RuleError('Obszar już usunięto.');
    characterAccess(state, person, zone.actorId);
    combat.zones = combat.zones.filter((z) => z.id !== input.id);
    combatLog(state, `Usunięto obszar ${zone.label}.`, [zone.actorId]);
  } else if (input.kind === 'concentrationEnd') {
    characterAccess(state, person, input.actorId);
    endConcentration(state, input.actorId);
  } else if (input.kind === 'check') {
    resolveCheck(state, person, input.id, input.mode, input.choice, d20);
    return;
  } else if (input.kind === 'settings') {
    dmOnly(person);
    combat.settings = {
      concentrationAuto: input.auto,
      concentrationMinDC: Math.max(1, Math.min(50, input.dc)),
    };
    combatLog(state, 'DM zmienił ustawienia testów koncentracji.');
  } else if (input.kind === 'apply') {
    dmOnly(person);
    const entry = state.chat.find((e) => e.id === input.id),
      action = entry?.action,
      target = action?.targets?.find((t) => t.id === input.targetId);
    if (!action || !target || target.applied)
      throw new RuleError('Ten skutek już rozliczono lub wygasł.');
    const c = state.characters.find((c) => c.id === target.id)!;
    if (!c) throw new RuleError('Brak karty celu.');
    if (!input.accept) {
      target.applied = true;
      if (target.checkId) {
        const check = combat.checks.find((c) => c.id === target.checkId);
        if (check?.success === null) check.success = false;
      }
      combatLog(state, `DM pominął skutek ${action.label} na ${c.name}.`, [
        action.characterId,
        c.id,
      ]);
    } else {
      if (
        entry?.roll?.review?.status === 'pending' ||
        state.chat.some(
          (e) => e.roll?.review?.checkId === target.checkId && e.roll.review.status === 'pending',
        )
      )
        throw new RuleError('Najpierw zatwierdź wynik rzutu.');
      if (action.cancelled) throw new RuleError('Zaklęcie zostało przerwane.');
      if (
        state.chat.some(
          (e) =>
            (e.action?.reactionTo === entry!.id ||
              (!!action.castId &&
                state.chat.find((parent) => parent.id === e.action?.reactionTo)?.action?.castId ===
                  action.castId)) &&
            !e.action?.cancelled &&
            e.action?.targets?.some((t) => !t.applied),
        )
      )
        throw new RuleError('Najpierw rozlicz oczekujący Counterspell.');
      if (
        action.sourceId === 'magic-missile' &&
        state.characters.find((c) => c.id === target.id) &&
        (c.modifiers.some((m) => m.id === 'reaction-shield') ||
          effectiveFeatures(c).some((f) => f.magicMissileImmunity))
      ) {
        target.applied = true;
        target.blockedReason =
          effectiveFeatures(c).find((f) => f.magicMissileImmunity)?.name ?? 'Shield';
        combatLog(state, target.blockedReason + ' blokuje Magic Missile.', [target.id]);
        return;
      }
      const check = target.checkId ? combat.checks.find((e) => e.id === target.checkId) : null;
      if (target.checkId && (!check || check.success === null))
        throw new RuleError('Najpierw rozlicz rzut obronny celu.');
      if (!action.resolved || action.damageTotal === undefined)
        throw new RuleError('Najpierw wykonaj rzut obrażeń.');
      if (
        action.concentrationId &&
        !combat.concentrations.some((e) => e.id === action.concentrationId)
      )
        throw new RuleError('Koncentracja tego zaklęcia już się zakończyła.');
      applyItemRules(state, action, c, die);
      addGenieWrath(state, entry!, c);
      let amount = action.damageTotal!,
        bludgeoningDealt = 0;
      if (action.reactionTo && action.counterSuccess) {
        const original = state.chat.find((e) => e.id === action.reactionTo);
        const interruptedEntries = original
          ? state.chat.filter(
              (e) =>
                e.id === original.id ||
                (!!original.action?.castId && e.action?.castId === original.action.castId),
            )
          : [];
        for (const interruptedEntry of interruptedEntries) {
          const interrupted = interruptedEntry.action;
          if (!interrupted) continue;
          interrupted.cancelled = true;
          interrupted.reactionOpen = false;
          if (interruptedEntry.roll?.review) interruptedEntry.roll.review.status = 'accepted';
          if (interrupted.sourceId === 'shield') {
            const target = state.characters.find((c) => c.id === interrupted.characterId);
            if (target) {
              target.modifiers = target.modifiers.filter((m) => m.id !== 'reaction-shield');
              target.revision++;
            }
          }
          for (const t of interrupted.targets ?? []) {
            t.applied = true;
            if (t.checkId) {
              combat.checks = combat.checks.filter((ch) => ch.id !== t.checkId);
              for (const e of state.chat)
                if (e.roll?.review?.checkId === t.checkId) e.roll.review.status = 'accepted';
            }
          }
          if (
            interrupted.concentrationId &&
            combat.concentrations.some((co) => co.id === interrupted.concentrationId)
          )
            endConcentration(state, interrupted.characterId, 'przerwana przez Counterspell');
        }
        if (original?.action) {
          combat.zones = combat.zones.filter(
            (z) => z.id !== (original.action!.castId ?? original.id),
          );
          combatLog(state, `Counterspell przerwał ${original.action.label}.`, [
            action.characterId,
            original.action.characterId,
          ]);
        }
      }
      if (
        action.sourceType === 'spell' &&
        action.sourceId === 'remove-curse' &&
        action.curseItemId
      ) {
        const gear = c.inventory.find(
          (i) => i.id === action.curseItemId && i.curse && itemActive(i),
        );
        if (gear) {
          if (c.wildShape?.itemSource === gear.id) revertShape(c);
          const before = structuredClone(c);
          gear.attuned = false;
          gear.equipped = false;
          gear.location = 'backpack';
          gear.stowedAt = undefined;
          syncEquipment(c, before);
          c.revision++;
          combatLog(
            state,
            c.name +
              ' · Remove Curse · zerwano więź z ' +
              gear.name +
              '. Przedmiot w plecaku zachował klątwę.',
            [c.id, action.characterId],
          );
        }
      }
      if (action.effect === 'damage') {
        if (action.damageByType?.length) {
          amount = 0;
          const grouped = new Map<string, number>();
          for (const p of action.damageByType)
            grouped.set(damageKey(p.type), (grouped.get(damageKey(p.type)) ?? 0) + p.amount);
          for (const [type, raw] of grouped) {
            const caster = state.characters.find((p) => p.id === action.characterId);
            const level = (id: string) =>
              c.progression?.classes.find((cl) => cl.classId === id)?.level ?? 0;
            const evasion =
              action.saveAbility === 'dex' &&
              action.saveHalf &&
              (level('rogue') >= 7 || level('monk') >= 7) &&
              !combat.effects.some(
                (e) =>
                  e.actorId === c.id &&
                  !conditionSuppressed(c, e) &&
                  ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(
                    e.condition,
                  ),
              );
            const potent =
              caster?.progression?.classes.some(
                (cl) => cl.classId === 'wizard' && cl.subclassId === 'evocation' && cl.level >= 6,
              ) && action.slotLevel === 0;
            const base = evasion
              ? check?.success
                ? 0
                : Math.floor(raw / 2)
              : check?.success
                ? action.saveHalf || potent
                  ? Math.floor(raw / 2)
                  : 0
                : raw;
            const adjusted = damageAdjustment(
              c,
              base,
              type,
              action.magical ?? action.sourceType === 'spell',
            );
            amount += adjusted.amount;
            if (damageKey(type) === 'bludgeoning') bludgeoningDealt += adjusted.amount;
            if (adjusted.reason)
              combatLog(
                state,
                `${c.name}: ${type} ${base} → ${adjusted.amount} · ${adjusted.reason}.`,
                [c.id],
              );
          }
        } else if (check?.success) amount = action.saveHalf ? Math.floor(amount / 2) : 0;
        const aliveBeforeDamage = c.hp.current > 0;
        receiveDamage(
          state,
          c,
          Math.max(0, amount - (action.reductions?.[c.id] ?? 0)),
          d20,
          '',
          action.critical,
        );
        const attacker = state.characters.find((x) => x.id === action.characterId);
        if (
          aliveBeforeDamage &&
          !c.wildShape &&
          attacker &&
          attacker !== c &&
          action.resolution === 'attack' &&
          action.outcome !== 'miss'
        ) {
          const dealt = Math.max(0, amount - (action.reductions?.[c.id] ?? 0));
          for (const gear of c.inventory.filter(itemActive)) {
            if (!gear.reflectPercent || attacker.lifeState === 'dead') continue;
            const reflected = damageAdjustment(
              attacker,
              Math.floor((dealt * gear.reflectPercent) / 100),
              'force',
              true,
            ).amount;
            if (reflected > 0) {
              receiveDamage(state, attacker, reflected, d20);
              combatLog(
                state,
                c.name +
                  ' · ' +
                  gear.name +
                  ' → ' +
                  attacker.name +
                  ' · odbicie ' +
                  reflected +
                  ' obrażeń mocy.',
                [c.id, attacker.id],
              );
            }
          }
        }
        if (
          aliveBeforeDamage &&
          c.lifeState === 'dead' &&
          action.sourceType === 'weapon' &&
          !c.summon &&
          state.scene.tokens.some((t) => t.id === c.id && t.kind === 'creature')
        ) {
          const sourceWeapon = state.characters
            .find((a) => a.id === action.characterId)
            ?.inventory.find((i) => i.id === action.sourceId);
          for (const weapon of sourceWeapon ? itemPools(sourceWeapon) : [])
            if (
              weapon?.forge?.onKill &&
              weapon.charges &&
              weapon.charges.remaining < weapon.charges.max
            ) {
              weapon.charges.remaining = Math.min(
                weapon.charges.max,
                weapon.charges.remaining + weapon.forge.restore,
              );
              combatLog(
                state,
                weapon.name +
                  ' · pokonano ' +
                  c.name +
                  ' · ' +
                  weapon.charges.remaining +
                  '/' +
                  weapon.charges.max +
                  ' ładunków.',
                [action.characterId, c.id],
              );
            }
        }
        applyCrusher(
          state,
          entry!,
          c,
          bludgeoningDealt > 0 && amount - (action.reductions?.[c.id] ?? 0) > 0,
        );
        if (c.hp.current && action.sourceType === 'weapon' && action.outcome !== 'miss')
          for (const impact of action.impacts ?? []) {
            const { condition, ability, dc, rounds } = impact,
              label = action.label + ' · ' + conditionNames[condition];
            if (immunityReason(c, condition, [])) {
              combatLog(state, c.name + ' · odporność na stan · ' + conditionNames[condition], [
                c.id,
              ]);
              continue;
            }
            if (ability === 'none') {
              if (
                addCondition(
                  state,
                  c.id,
                  condition,
                  label,
                  action.characterId,
                  null,
                  rounds,
                  null,
                  dc,
                  'end',
                  condition === 'burning' ? ['item-fire'] : [],
                )
              )
                combatLog(state, c.name + ' · ' + label, [c.id]);
              continue;
            }
            const check = addCheck(state, {
              actorId: c.id,
              kind: 'save',
              condition,
              ability,
              dc,
              label,
              entryId: null,
              effectId: null,
              concentrationId: null,
              impact,
              impactSource: action.characterId,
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
        maneuverRider(state, action, c, d20);
        const hadar = action.sourceId === 'eldritch-blast' && (action.pushFeet ?? 0) < 0;
        const source = state.characters.find((x) => x.id === action.characterId);
        if (
          action.pushFeet &&
          c.hp.current &&
          (!hadar || (source && !source.turnUses.hadar && state.combat.currentId === source.id))
        ) {
          const from = state.scene.tokens.find((t) => t.id === action.characterId),
            to = state.scene.tokens.find((t) => t.id === c.id);
          if (from && to) {
            const dx = to.x - from.x,
              dy = to.y - from.y,
              length = Math.hypot(dx, dy);
            if (length) {
              if (hadar && source) {
                source.turnUses.hadar = 'used';
                source.revision++;
                action.pushFeet = -Math.min(
                  10,
                  Math.max(0, (length * 5) / state.scene.grid.size - 5),
                );
              }
              const p = snapPosition(
                {
                  x: to.x + (((dx / length) * action.pushFeet) / 5) * state.scene.grid.size,
                  y: to.y + (((dy / length) * action.pushFeet) / 5) * state.scene.grid.size,
                },
                state.scene,
                to.footprint,
              );
              applyMovementZones(state, c.id, to, p);
              Object.assign(to, p, { revision: to.revision + 1 });
              combatLog(
                state,
                `${c.name}: ${action.pushFeet < 0 ? (hadar ? 'Grasp of Hadar · przyciągnięcie' : 'Thorn Whip · przyciągnięcie') : 'Repelling Blast · odepchnięcie'} do ${Math.abs(action.pushFeet)} stóp.`,
                [c.id, action.characterId],
              );
            }
          }
        }
        if (c.hp.current && action.sourceId === 'guiding-bolt')
          addCondition(
            state,
            c.id,
            'guided',
            'Guiding Bolt',
            action.characterId,
            null,
            1,
            null,
            10,
            'end',
            ['guiding-bolt'],
          );
        if (c.hp.current && action.sourceId === 'ray-of-frost')
          addCondition(
            state,
            c.id,
            'slowed',
            'Ray of Frost · −10 ruchu',
            action.characterId,
            null,
            1,
            null,
            10,
            'end',
            ['spell-effect'],
          );
      } else if (action.effect === 'healing') {
        receiveHealing(state, c, amount);
      }
      const blocked = immunityReason(c, action.condition as Condition | null, [
        ...(action.effectTags ?? []),
        ...(action.sourceType === 'spell' || action.magical ? ['magical'] : []),
      ]);
      if (blocked)
        combatLog(state, `${c.name}: stan / efekt ${action.label} zablokowany — ${blocked}.`, [
          action.characterId,
          c.id,
        ]);
      if (action.condition && !blocked && (!check || !check.success)) {
        const alreadyHasted = combat.effects.some(
          (e) => e.actorId === c.id && e.condition === 'haste',
        );
        if (action.effect === 'pool') {
          const lowest = Math.min(
            ...(action.targets ?? [])
              .filter((t) => !t.applied)
              .map((t) =>
                ((target) => (target ? (target.wildShape?.hp ?? target.hp.current) : Infinity))(
                  state.characters.find((c) => c.id === t.id),
                ),
              )
              .filter((hp) => hp > 0),
          );
          const current = c.wildShape?.hp ?? c.hp.current;
          if (current > lowest)
            throw new RuleError('Sleep: najpierw wybierz cel z najniższym aktualnym HP.');
          if (current === 0 || current > amount)
            throw new RuleError('Cel ma za dużo HP dla pozostałej puli.');
          action.damageTotal -= current;
        }
        addCondition(
          state,
          c.id,
          action.condition as Condition,
          action.label,
          action.characterId,
          action.concentrationId ?? null,
          action.durationRounds ?? 0,
          action.repeatSave ? (action.saveAbility ?? null) : null,
          action.dc ?? 10,
          'end',
          [
            ...(action.effectTags ?? []),
            ...(action.sourceType === 'spell' ? ['spell-effect'] : []),
          ],
        );
        if (action.condition === 'haste' && !alreadyHasted) {
          const a = combat.actors.find((a) => a.id === c.id);
          if (a) a.hasteAction = true;
        }
      }
      target.applied = true;
      combatLog(
        state,
        `DM zatwierdził ${action.label} → ${c.name}${['damage', 'healing'].includes(action.effect ?? '') ? `: ${amount} ${action.effect === 'healing' ? 'leczenia' : 'obrażeń'}` : ''}.`,
        [action.characterId, c.id],
      );
    }
  }
  for (const e of state.chat)
    if (e.action?.targets?.length && e.action.targets.every((t) => t.applied))
      e.action.resolved = true;
  finishOpportunityMovement(state);
  combat.revision++;
}
export function finishInitiative(state: Campaign) {
  if (state.combat.phase !== 'initiative') return;
  if (
    state.chat.some(
      (e) =>
        e.roll?.review?.kind === 'initiative' &&
        e.roll.review.status === 'pending' &&
        state.combat.actors.some((a) => a.id === e.roll!.review!.actorId),
    )
  )
    return;
  sortCombatOrder(state);
  state.combat.phase = 'active';
  if (state.combat.actors.length) beginTurn(state, state.combat.actors[0].id);
}
function sortCombatOrder(state: Campaign) {
  const actors = [...state.combat.actors];
  const parentOf = (id: string) => {
    const c = state.characters.find((c) => c.id === id);
    return c?.summon?.initiativeMode === 'after-owner' &&
      actors.some((a) => a.id === c.summon!.parentId)
      ? c.summon.parentId
      : null;
  };
  const result: Campaign['combat']['actors'] = [],
    seen = new Set<string>();
  const append = (actor: (typeof actors)[number]) => {
    if (seen.has(actor.id)) return;
    seen.add(actor.id);
    result.push(actor);
    for (const child of actors.filter((a) => parentOf(a.id) === actor.id)) {
      child.initiative = actor.initiative;
      append(child);
    }
  };
  for (const actor of actors
    .filter((a) => !parentOf(a.id))
    .sort((a, b) => b.initiative - a.initiative))
    append(actor);
  for (const actor of actors) append(actor);
  state.combat.actors = result;
}
