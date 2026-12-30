import { crossesWall } from '../shared/utility-powers.js';
import { supportFor } from '../shared/spell-zones.js';
import { igniteArea, igniteAt, pulseSteps, onApplied, finishSteps } from './spell-steps.js';
import { weatherNames, weatherRules, extinguishExposed } from '../shared/weather.js';
import { randomUUID } from 'node:crypto';
import { areaContains } from '../shared/combat.js';
import { creatureStart, creatureEnd, creatureHit } from './creature-actions.js';
import { projectionTick } from './projections.js';
import { endRage, thiefTurn, martialSave, surprise } from './martial-rules.js';
import { aura, oathTurn, entangleHit } from './oath-rules.js';
import { trigger as autoPower } from './origin-rules.js';
import { music, wildVulnerability } from './origin-rules.js';
import { endConfusion, originTurn, afterDamage, finishHell, resistOrigin } from './origin-rules.js';
import { powerInput } from './power-input.js';
import { domainPower } from '../shared/domain-powers.js';
import { absorbWard } from './domain-powers.js';
import { resolveOrders, usePower, dampen, lightningPush, wrath } from './domain-powers.js';
import { traitChoices } from '../shared/hit-traits.js';
import { wardTime } from './ward.js';
import { heldWard } from '../shared/ward-rules.js';
import { tickTravel } from './travel.js';
import { strikeHit, woundStart } from './strikes.js';
import { doseStart, doseEnd, expiredFlight } from './doses.js';
import { sphereDamage } from './zone-powers.js';
import { applyUtility, brand } from './utility-powers.js';
import { enterForm } from './wild-shape.js';
import { beastForms } from '../shared/beast-forms.js';
import { interruptRegrowth } from '../shared/regeneration.js';
import { advanceRegeneration } from './regeneration.js';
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
import { blockTags } from '../shared/item-blocks.js';
import { advanceUndeadTime, raisePending } from './undead.js';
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
  isIncapacitated,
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
import { classLevel, hasSubclass } from '../shared/rule-packs.js';
import { hasEffect } from '../shared/effects.js';

export const combatCommandSchema = z.object({
  requestId: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  kind: z.enum([
    'domain',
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
    'terrain',
    'undoMovement',
    'lifeState',
  ]),
  terrain: z
    .enum([
      'water',
      'stone',
      'gap',
      'rough',
      'fog',
      'snow',
      'ice',
      'shelter',
      'apply-weather',
      'weather',
    ])
    .optional(),
  slipDC: z.number().int().min(1).max(30).optional(),
  weather: z.enum(weatherNames).optional(),
  offset: z
    .object({ x: z.number().int().min(-500).max(500), y: z.number().int().min(-500).max(500) })
    .optional(),
  power: powerInput.optional(),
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
      concentrationId: effect.concentrationId,
      condition: effect.condition,
      spell: effect.tags.includes('spell-effect') || !!effect.concentrationId,
      magical: effect.tags.includes('magical'),
    });
  }
}
export function beginTurn(
  state: Campaign,
  id: string,
  d20 = () => randomInt(1, 21),
  die = (n: number) => randomInt(1, n + 1),
) {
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
  if (
    domainPower(c, 'survivor') &&
    c.hp.current > 0 &&
    c.hp.current <= c.hp.max / 2 &&
    !c.wildShape
  ) {
    const n = 5 + modifier(abilityScore(c, 'con')),
      before = c.hp.current;
    receiveHealing(state, c, n);
    if (c.hp.current > before)
      combatLog(state, c.name + ' · Survivor +' + (c.hp.current - before) + ' PŻ', [id]);
  }
  for (const person of state.characters) {
    delete person.turnUses.sneak;
    delete person.turnUses.harvest;
    delete person.turnUses.portent;
  }
  for (const t of traitChoices(c)) if (t.own) delete c.turnUses[t.id];
  projectionTick(state, c);
  if (
    c.turnUses.vortex &&
    ((c.wildShape?.formId !== 'element-air' && !domainPower(c, 'elements')?.forged) || die(6) >= 4)
  )
    delete c.turnUses.vortex;
  delete c.turnUses.trample;
  delete c.turnUses.battleMagic;
  delete c.turnUses.hadar;
  delete c.turnUses.genieWrath;
  const hadShield = c.modifiers.some((m) => m.id === 'reaction-shield');
  c.modifiers = c.modifiers.filter((m) => m.id !== 'reaction-shield');
  if (hadShield) c.revision++;
  if (c.flight.expiresRound !== null && state.combat.round >= c.flight.expiresRound)
    c.flight.active = false;
  state.combat.help = state.combat.help?.filter((h) => h.helperId !== id);
  c.turnUses.tookTurn = 'yes';
  state.combat.currentId = id;
  raisePending(state, c);
  for (const e of state.combat.effects.filter(
    (e) => e.actorId === id && (e.expiresRound === null || e.expiresRound > state.combat.round),
  )) {
    const temp = Number(e.tags.find((t) => t.startsWith('hero-temp-'))?.slice(10));
    if (temp > c.hp.temp) {
      c.hp.temp = temp;
      c.hp.tempSource = e.id;
      c.revision++;
    }
  }
  for (const k of state.combat.concentrations) {
    if (
      !k.driftFeet ||
      !k.area ||
      k.actorId !== id ||
      k.driftRound === state.combat.round ||
      (k.expiresRound !== null && k.expiresRound <= state.combat.round)
    )
      continue;
    const src = state.scene.tokens.find((t) => t.id === id);
    if (!src) continue;
    const a = k.area,
      angle = a.x === src.x && a.y === src.y ? a.angle : Math.atan2(a.y - src.y, a.x - src.x),
      n = (k.driftFeet * state.scene.grid.size) / 5;
    const dest = {
      x: Math.min(state.scene.width, Math.max(0, a.x + n * Math.cos(angle))),
      y: Math.min(state.scene.height, Math.max(0, a.y + n * Math.sin(angle))),
    };
    if (!crossesWall(state, a, dest)) Object.assign(a, dest);
    k.driftRound = state.combat.round;
    if (k.tags?.includes('ignites-zone')) igniteArea(state, a);
  }
  for (const k of [...state.combat.concentrations]) {
    if (k.actorId !== id || !k.autoAnchored || !k.area) continue;
    const support = supportFor(state, k.area, 'auto');
    if (support === 'none') endConcentration(state, id, 'utrata podpór');
    if (support === 'surface') {
      k.area.heightFeet = 5;
      k.autoAnchored = false;
      state.combat.effects = state.combat.effects.filter(
        (e) =>
          e.concentrationId !== k.id ||
          !e.tags.includes('zone-bind') ||
          (state.scene.tokens.find((t) => t.id === e.actorId)?.altitude ?? 0) <= 5,
      );
      combatLog(state, k.label + ' · po utracie podpór strefa opadła na podłoże.', [id]);
    }
  }
  for (const concentration of [...state.combat.concentrations])
    if (
      concentration.actorId === id &&
      concentration.expiresRound !== null &&
      state.combat.round >= concentration.expiresRound
    )
      endConcentration(state, id, 'zakończona po upływie czasu');
  const expiring = state.combat.effects.filter(
    (e) =>
      (e.dose || e.tags.includes('wild-flight') || e.tags.includes('wild-levitate')) &&
      e.actorId === id &&
      e.expiresRound !== null &&
      e.expiresRound <= state.combat.round,
  );
  for (const e of expiring) {
    if (
      !e.dose ||
      e.expiresRound == null ||
      e.expiresRound > state.combat.round ||
      e.actorId !== id
    )
      continue;
    if (
      e.condition === 'haste' &&
      !state.combat.effects.some(
        (x) =>
          x !== e &&
          x.actorId === e.actorId &&
          x.condition === 'haste' &&
          (!x.expiresRound || x.expiresRound > state.combat.round),
      )
    )
      addCondition(state, e.actorId, 'lethargy', 'Osłabienie po przyspieszeniu', e.actorId);
  }
  state.combat.effects = state.combat.effects.filter(
    (e) =>
      !(
        !e.tags.includes('strike-end') &&
        !e.tags.includes('guiding-bolt') &&
        e.condition !== 'healingBlocked' &&
        e.expiresRound !== null &&
        state.combat.round >= e.expiresRound &&
        (e.dose ? e.actorId : (e.sourceId ?? e.actorId)) === id
      ),
  );
  oathTurn(state, c, d20, die);
  originTurn(state, c, d20, die);
  creatureStart(state, c, d20, die);
  if (
    c.hp.current &&
    state.combat.effects.some(
      (e) => e.actorId === id && e.condition === 'burning' && e.tags.includes('item-fire'),
    )
  ) {
    const amount = damageAdjustment(
      c,
      die(
        state.combat.effects.some(
          (e) =>
            e.actorId === id &&
            e.condition === 'burning' &&
            (e.tags.includes('element-fire') ||
              state.characters.some(
                (a) => a.id === e.sourceId && a.wildShape?.formId === 'element-fire',
              )),
        )
          ? 10
          : 4,
      ),
      'fire',
      true,
    ).amount;
    if (amount) receiveDamage(state, c, amount, d20);
    combatLog(state, c.name + ' · podpalenie · ' + amount + ' ognia', [id]);
  }
  expiredFlight(state, expiring, die);
  wardTime(c, 1);
  tickTravel(state, c, 1, die);
  const currentToken = state.scene.tokens.find((t) => t.id === id);
  if (actor.turnStart && currentToken) actor.turnStart.altitude = currentToken.altitude;
  woundStart(state, c, die);
  doseStart(state, c, die);
  for (const v of state.characters)
    for (const key of Object.keys(v.turnUses)) if (key.startsWith('zone-')) delete v.turnUses[key];
  finishSteps(state, die);
  pulseSteps(state, c, 'start', die);
  turnChecks(state, id, 'start');
  for (const effect of state.combat.effects)
    if (effect.actorId === id && effect.condition === 'lethargy')
      effect.tags = ['lethargy-active-turn'];
  state.combat.zones = state.combat.zones.filter(
    (z) =>
      !(
        !z.untilEnd &&
        z.actorId === id &&
        z.expiresRound !== null &&
        state.combat.round >= z.expiresRound
      ),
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
  resolveOrders(state, c, d20);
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
  if (combat.legendaryPause && input.kind !== 'end') {
    if (input.kind === 'next') {
      dmOnly(person);
      advanceInitiative(state, d20, die);
      combat.revision++;
      return;
    }
    if (input.kind !== 'domain' || input.power?.key !== 'legendary')
      throw new RuleError('Najpierw rozstrzygnij akcje legendarne.');
  }
  if (input.kind === 'domain') {
    if (!input.power) throw new RuleError('Wybierz moc.');
    usePower(state, person, input.actorId, input.power, d20, die);
    if (
      combat.legendaryPause &&
      !state.characters.some(
        (v) => v.turnUses.legendWindow && v.hp.current && !v.plane && !isIncapacitated(state, v.id),
      )
    )
      advanceInitiative(state, d20, die);
    combat.revision++;
    return;
  }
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
      if (c.summon?.projection) continue;
      if (domainPower(c, 'dualProjection')) {
        const r = c.resources.find((r) => r.id === 'unleash-incarnation');
        if (r && !r.remaining) r.remaining = 1;
      }
      delete c.autoTraits.ambush;
      combat.effects = combat.effects.filter(
        (e) => e.sourceId !== c.id || !e.tags.includes('shimmer'),
      );
      delete c.autoTraits.magicAmbush;
      delete c.turnUses.tookTurn;
      delete c.turnUses.reflexDone;

      if (domainPower(c, 'relentlessDice')) {
        const pool = c.resources.find((r) => r.id === 'superiority');
        if (pool && !pool.remaining) {
          pool.remaining = 1;
          c.revision++;
          combatLog(state, c.name + ' · Relentless +1 kość manewru', [c.id]);
        }
      }
      const follower =
        !!c.summon &&
        c.summon.initiativeMode === 'after-owner' &&
        input.tokenIds.includes(c.summon.parentId);
      const drawn = follower
          ? { natural: 0, dice: [], replacement: undefined }
          : heldWard(c, 'alert')
            ? drawD20(state, c, 'initiative', d20, 2, 'advantage')
            : drawD20(state, c, 'initiative', d20),
        natural = drawn.natural,
        initiative =
          natural +
          (follower ? 0 : music(state, c, 'check', die)) +
          abilityBonus(c, 'dex') +
          c.initiativeBonus +
          bonusTotal(c, 'initiative');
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
          dice: drawn.dice,
          bonus: initiative - natural,
          result: initiative,
          mode: heldWard(c, 'alert') ? 'advantage' : 'normal',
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
    if (!combat.actors.length)
      throw new RuleError('Echo nie ma własnej inicjatywy. Wybierz właściciela.');
    sortCombatOrder(state);
    for (const c of state.characters) {
      if (c.summon?.beastBond) delete c.summon.order;
      for (const t of traitChoices(c)) if (t.own) delete c.turnUses[t.id];
      delete c.turnUses.naturalRecovery;
      delete c.turnUses.battleMagic;
      delete c.turnUses.hadar;
      delete c.turnUses.genieWrath;
      delete c.turnUses.crusherMove;
    }
    for (const e of [...combat.effects, ...combat.zones, ...combat.concentrations])
      if (e.expiresRound !== null) e.expiresRound += 1 - combat.round;
    combat.active = true;
    combat.round = 1;
    combat.phase = state.chat.some(
      (e) => e.roll?.review?.kind === 'initiative' && e.roll.review.status === 'pending',
    )
      ? 'initiative'
      : 'active';
    if (combat.phase === 'active') beginTurn(state, combat.actors[0].id, d20, die);
    else combat.currentId = null;
  } else if (input.kind === 'lifeState') {
    dmOnly(person);
    const c = characterAccess(state, person, input.actorId);
    c.lifeState = input.value === 1 ? 'dead' : input.value === 2 ? 'unconscious' : 'alive';
    if (c.lifeState === 'dead') {
      revertShape(c, state);
      c.hp.current = 0;
      interruptRegrowth(c);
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
    delete combat.legendaryPause;
    for (const v of state.characters) delete v.turnUses.legendWindow;
    for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    for (const e of state.chat)
      if (e.roll?.review?.kind === 'initiative') e.roll.review.status = 'accepted';
    combat.opportunities = [];
    finishOpportunityMovement(state);
    combat.pendingMovement = null;
    for (const v of state.characters)
      if (combat.actors.some((a) => a.id === v.id) && v.rage.active) {
        endRage(v);
        const r = v.resources.find((r) => r.id === 'rage');
        if (r) r.active = false;
      }
    for (const a of combat.actors) finishHell(state, a.id, die, d20, true);
    combat.effects = combat.effects.filter((e) => !e.tags.includes('shimmer'));
    combat.active = false;
    for (const caster of [...state.characters]) raisePending(state, caster);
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
          (e.tags.includes('strike-end') ||
            e.tags.includes('guiding-bolt') ||
            e.condition === 'healingBlocked') &&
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
    pulseSteps(state, c, 'end', die);
    combat.zones = combat.zones.filter(
      (z) =>
        !(
          z.untilEnd &&
          z.actorId === c.id &&
          z.expiresRound !== null &&
          combat.round >= z.expiresRound
        ),
    );
    endConfusion(state, c, d20);
    projectionTick(state, c, true);
    finishHell(state, c.id, die, d20);
    creatureEnd(state, c, d20, die);
    if (combat.currentId !== c.id) return;
    doseEnd(state, c, die);
    sphereDamage(state, c, die);
    if (c.rage.active) {
      const persistent = classLevel(c, 'barbarian') >= 15,
        expired = combat.round >= c.rage.startedRound + 10;
      if (expired || (!persistent && !c.rage.attacked && !c.rage.damaged)) {
        endRage(c);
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
    combat.effects = combat.effects.filter(
      (e) => e.sourceId !== c.id || !e.tags.includes('shimmer'),
    );
    delete c.autoTraits.magicAmbush;
    for (const v of state.characters) {
      delete v.turnUses.legendWindow;
      if (
        v !== c &&
        v.hp.current &&
        !v.plane &&
        combat.actors.some((a) => a.id === v.id) &&
        domainPower(v, 'legendary') &&
        v.resources.some((r) => r.id === 'legendary' && r.remaining) &&
        !isIncapacitated(state, v.id)
      )
        v.turnUses.legendWindow = c.id;
    }
    if (state.characters.some((v) => v.turnUses.legendWindow)) {
      combat.legendaryPause = true;
      combatLog(state, 'Koniec tury · wybierz akcję legendarną lub pomiń.', [c.id]);
    } else advanceInitiative(state, d20, die);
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
  } else if (input.kind === 'terrain') {
    dmOnly(person);
    if (input.terrain === 'weather' && input.weather) combat.weather = input.weather;
    else if (input.terrain === 'apply-weather') {
      combat.currentWeather = combat.weather ?? 'bezchmurnie';
      if (!weatherRules(combat.currentWeather).extremeCold)
        for (const v of state.characters) delete v.domainTargets.coldRounds;
      extinguishExposed(combat, state.scene.grid.size);
    } else {
      const a = state.scene.tokens.find((t) => t.id === input.actorId),
        g = state.scene.grid.size;
      if (
        !a ||
        !input.terrain ||
        input.terrain === 'weather' ||
        input.value < 5 ||
        input.value > 500 ||
        !input.offset
      )
        throw new RuleError('Wybierz teren, pozycję i bok od 5 do 500 stóp.');
      const pos = snapPosition(
        { x: a.x + input.offset.x * g, y: a.y + input.offset.y * g },
        state.scene,
      );
      const area = {
        ...pos,
        shape: 'cube' as const,
        sizeFeet: input.value,
        widthFeet: input.value,
        angle: 0,
      };
      if (
        ['stone', 'gap'].includes(input.terrain) &&
        state.scene.tokens.some((t) => areaContains(area, t, g))
      )
        throw new RuleError('Przeszkodę ustaw na wolnych polach.');
      if (input.terrain === 'water')
        combat.zones = combat.zones.filter(
          (z) => z.spellId !== 'small-fire' || !areaContains(area, z.area, g),
        );
      combat.zones.push({
        actorId: a.id,
        id: randomUUID(),
        spellId: 'terrain-' + input.terrain,
        slipDC: input.terrain === 'ice' ? (input.slipDC ?? 10) : undefined,
        label: {
          water: 'Woda',
          stone: 'Naturalna skała',
          gap: 'Szczelina 1 cal',
          fog: 'Gęsta mgła',
          snow: 'Zaspa',
          shelter: 'Schronienie',
          ice: 'Śliski lód · ST ' + (input.slipDC ?? 10),
          rough: 'Trudny teren',
        }[input.terrain],
        area,
        expiresRound: null,
      });
    }
  } else if (input.kind === 'removeZone') {
    const zone = combat.zones.find((z) => z.id === input.id);
    if (!zone) throw new RuleError('Obszar już usunięto.');
    if (zone.spellId?.startsWith('terrain-')) dmOnly(person);
    else characterAccess(state, person, zone.actorId);
    combat.zones = combat.zones.filter((z) => z.id !== input.id);
    extinguishExposed(combat, state.scene.grid.size);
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
        (state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('wild-shield')) ||
          c.modifiers.some((m) => m.id === 'reaction-shield') ||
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
      if (action.ignition) {
        igniteArea(state, action.ignition);
        delete action.ignition;
      }
      brand(state, action, c, die);
      const strike = strikeHit(
        state,
        action,
        c,
        entry?.roll?.review?.natural ?? entry?.roll?.dice[0] ?? 0,
        die,
      );
      applyItemRules(state, action, c, die, entry?.roll?.review?.natural);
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
        combat.effects = combat.effects.filter(
          (e) => e.actorId !== c.id || !e.tags.includes('domain-thrall'),
        );
        const gear = c.inventory.find(
          (i) => i.id === action.curseItemId && i.curse && itemActive(i),
        );
        if (gear) {
          if (c.wildShape?.itemSource === gear.id) revertShape(c, state);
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
        let lightning = false,
          psychic = 0;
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
              (level('rogue') >= 7 || level('monk') >= 7 || !!domainPower(c, 'evasionHunter')) &&
              !combat.effects.some(
                (e) =>
                  e.actorId === c.id &&
                  !conditionSuppressed(c, e) &&
                  ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(
                    e.condition,
                  ),
              );
            const potent =
              caster &&
              domainPower(caster, 'potentCantrip') &&
              action.sourceType === 'spell' &&
              action.slotLevel === 0;
            const beforeWard = action.sculpted?.includes(c.id)
              ? 0
              : evasion
                ? check?.success
                  ? 0
                  : Math.floor(raw / 2)
                : check?.success
                  ? action.saveHalf || potent
                    ? Math.floor(raw / 2)
                    : 0
                  : raw;
            if (beforeWard > 0 && damageKey(type) === 'fire') {
              const point = state.scene.tokens.find((t) => t.id === c.id);
              if (point) igniteAt(state, point);
            }
            const base = absorbWard(
              state,
              c,
              beforeWard *
                (c.creatureType === 'object' && caster && domainPower(caster, 'siege') ? 2 : 1),
            );
            let adjusted = damageAdjustment(
              c,
              base,
              type,
              action.magical ?? action.sourceType === 'spell',
              strike.bypass.has(damageKey(type)),
              resistOrigin(
                state,
                c,
                type,
                action.sourceType === 'weapon' &&
                  (!!action.magical ||
                    !!action.attackTags?.some((v) =>
                      ['silver', 'silvered', 'magic', 'magical'].includes(v),
                    )),
              ) ||
                (action.sourceType === 'weapon' && !action.melee && heldWard(c, 'missile')) ||
                (action.sourceType === 'spell' &&
                  (!!domainPower(c, 'spellWard') || aura(state, c, 'wardAura'))),
              wildVulnerability(state, c, type),
            );
            if (adjusted.amount && damageKey(type) === 'cold' && domainPower(c, 'freezeBody'))
              c.turnUses.frozen = state.combat.currentId === c.id ? 'current' : 'next';
            if (
              base > 0 &&
              !adjusted.reason &&
              !strike.bypass.has(damageKey(type)) &&
              dampen(state, c, type)
            )
              adjusted = damageAdjustment(
                c,
                base,
                type,
                action.magical ?? action.sourceType === 'spell',
                false,
                true,
                wildVulnerability(state, c, type),
              );
            if (damageKey(type) === 'lightning' && adjusted.amount > 0) lightning = true;
            if (type === 'psychic') psychic += adjusted.amount;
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
        if (
          amount > 0 &&
          action.resolution === 'attack' &&
          !hasEffect(combat, c.id, 'blinded', c) &&
          !hasEffect(combat, action.characterId, 'invisible') &&
          autoPower(state, c, 'uncannyHunter', true)
        )
          amount = Math.floor(amount / 2);
        const sourceActor = state.characters.find((v) => v.id === action.characterId);
        if (amount > 0 && sourceActor && sourceActor !== c) {
          if (
            action.resolution === 'attack' &&
            surprise(state, sourceActor, c) &&
            domainPower(sourceActor, 'deathStrike') &&
            !martialSave(state, sourceActor, c, 'con', 'dex', d20)
          )
            amount *= 2;
          if (domainPower(c, 'retaliate')) c.turnUses.retaliate = sourceActor.id;
        }
        const aliveBeforeDamage = c.hp.current > 0;
        receiveDamage(
          state,
          c,
          Math.max(0, amount - (action.reductions?.[c.id] ?? 0)),
          d20,
          '',
          action.critical,
          false,
          !!action.damageByType?.length,
          action.sourceType === 'spell',
        );
        if (
          action.sourceType === 'spell' &&
          sourceActor &&
          state.characters.includes(c) &&
          !c.hp.current &&
          !c.remains &&
          amount > (action.reductions?.[c.id] ?? 0)
        ) {
          const has = (tag: string) => action.effectTags?.includes(tag);
          if (has('dust-zero') && c.creatureType !== 'object' && !c.wildShape) {
            c.lifeState = 'dead';
            c.remains = 'dust';
            delete c.pendingRise;
            c.weapons = c.weapons.filter((w) => w.magical);
            c.inventory = c.inventory.filter((i) => blockTags(i).includes('magical'));
            state.combat.effects = state.combat.effects.filter((e) => e.actorId !== c.id);
            const token = state.scene.tokens.find((t) => t.id === c.id);
            if (token) {
              token.visible = false;
              token.revision++;
            }
            combatLog(state, c.name + ' · rozpad w pył', [c.id]);
          } else if (
            aliveBeforeDamage &&
            c.lifeState === 'dead' &&
            c.creatureType === 'humanoid' &&
            (has('raise-zombie') || has('raise-skeleton'))
          ) {
            c.pendingRise = {
              casterId: sourceActor.id,
              form: has('raise-skeleton') ? 'skeleton' : 'zombie',
            };
            combatLog(state, c.name + ' · powstanie jako nieumarły', [c.id, sourceActor.id]);
            if (!state.combat.active) raisePending(state, sourceActor);
          }
        }
        if (sourceActor && sourceActor !== c && action.melee && action.outcome !== 'miss')
          creatureHit(state, sourceActor, c, d20, die);
        strike.after();
        const dealer = state.characters.find((v) => v.id === action.characterId);
        if (dealer)
          afterDamage(
            state,
            c,
            dealer,
            Math.max(0, psychic - (action.reductions?.[c.id] ?? 0)),
            action.resolution === 'attack' && action.outcome !== 'miss',
            d20,
          );
        if (
          dealer &&
          action.sourceType === 'weapon' &&
          action.resolution === 'attack' &&
          action.outcome !== 'miss'
        )
          entangleHit(state, dealer, c, d20, die);
        if (dealer && lightning) lightningPush(state, dealer, c);
        if (dealer && action.resolution === 'attack') wrath(state, c, dealer, d20, die);
        const attacker = state.characters.find((x) => x.id === action.characterId);
        if (
          aliveBeforeDamage &&
          !c.hp.current &&
          attacker &&
          attacker !== c &&
          attacker.hp.current > 0
        ) {
          if (
            domainPower(attacker, 'fiendBless') &&
            state.scene.tokens.some((t) => t.id === c.id && t.kind === 'creature') &&
            !c.summon
          ) {
            const n = Math.max(
              1,
              domainPower(attacker, 'fiendBless')!.rank + modifier(abilityScore(attacker, 'cha')),
            );
            if (n > attacker.hp.temp) {
              attacker.hp.temp = n;
              attacker.revision++;
              combatLog(state, attacker.name + ' · Dark One’s Blessing · ' + n + ' tymcz. PŻ', [
                attacker.id,
              ]);
            }
          }
          if (
            c.lifeState === 'dead' &&
            action.sourceType === 'spell' &&
            action.slotLevel &&
            !['construct', 'undead'].includes(c.creatureType) &&
            domainPower(attacker, 'harvest') &&
            !attacker.turnUses.harvest
          ) {
            const n = action.slotLevel * (/necro|nekro/i.test(action.school ?? '') ? 3 : 2);
            receiveHealing(state, attacker, n);
            attacker.turnUses.harvest = 'used';
            combatLog(state, attacker.name + ' · Grim Harvest · leczenie ' + n, [attacker.id]);
          }
        }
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
        if (
          sourceActor &&
          c.hp.current &&
          action.attackTags?.includes('trample') &&
          action.outcome !== 'miss'
        )
          sourceActor.turnUses.trample = c.id;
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
                  condition === 'burning'
                    ? sourceActor && domainPower(sourceActor, 'burnBody')
                      ? ['item-fire', 'element-fire']
                      : ['item-fire']
                    : [],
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
        const hadar =
          (action.sourceId === 'eldritch-blast' ||
            action.effectTags?.includes('blast-invocations')) &&
          (action.pushFeet ?? 0) < 0;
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
                `${c.name}: ${action.pushFeet < 0 ? (hadar ? 'Grasp of Hadar · przyciągnięcie' : 'Thorn Whip · przyciągnięcie') : action.strike?.mode === 'ram' ? 'Taran · odepchnięcie' : 'Repelling Blast · odepchnięcie'} do ${Math.abs(action.pushFeet)} stóp.`,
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
        const healer = state.characters.find((x) => x.id === action.characterId);
        if (
          action.sourceType === 'spell' &&
          action.slotLevel &&
          healer &&
          hasSubclass(healer, 'life')
        ) {
          amount += 2 + action.slotLevel;
          const cast = action.castId ?? entry!.id;
          if (
            healer !== c &&
            healer.lifeState !== 'dead' &&
            classLevel(healer, 'cleric') >= 6 &&
            healer.turnUses.blessedHealer !== cast
          ) {
            receiveHealing(state, healer, 2 + action.slotLevel);
            healer.turnUses.blessedHealer = cast;
          }
        }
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
      let anchor: string | undefined;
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
        const added = addCondition(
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
            ...(action.sourceType === 'spell'
              ? ['spell-effect', 'circle-' + (action.slotLevel ?? 0)]
              : []),
          ],
        );
        if (added)
          anchor = [...combat.effects]
            .reverse()
            .find(
              (e) =>
                e.actorId === c.id &&
                e.condition === action.condition &&
                e.sourceId === action.characterId,
            )?.id;
        if (added && action.sourceId.startsWith('detect-')) {
          const from = state.scene.tokens.find((t) => t.id === c.id);
          if (from)
            for (const x of state.characters) {
              const t = state.scene.tokens.find((t) => t.id === x.id);
              if (!t || x === c || x.plane || feetDistance(from, t, state.scene.grid.size) > 30.01)
                continue;
              const detected =
                action.sourceId === 'detect-magic'
                  ? x.inventory.some((i) => i.quantity && i.magicItemId) ||
                    state.combat.effects.some(
                      (e) => e.actorId === x.id && e.tags.includes('spell-effect'),
                    )
                  : action.sourceId === 'detect-evil-and-good'
                    ? ['aberration', 'celestial', 'elemental', 'fey', 'fiend', 'undead'].includes(
                        x.creatureType,
                      )
                    : action.sourceId === 'detect-poison-and-disease' &&
                      state.combat.effects.some(
                        (e) =>
                          e.actorId === x.id &&
                          (e.condition === 'poisoned' || e.tags.includes('disease')),
                      );
              if (detected)
                combatLog(
                  state,
                  action.label +
                    ' · ' +
                    x.name +
                    ' · ' +
                    Math.round(feetDistance(from, t, state.scene.grid.size)) +
                    ' stóp',
                  [c.id, x.id],
                );
            }
        }
        if (added && action.utility) applyUtility(state, action, c, die);
        if (
          action.sourceId === 'polymorph' &&
          action.concentrationId &&
          !c.wildShape &&
          c.hp.current
        ) {
          const form = beastForms.find((f) => action.effectTags?.includes('form-' + f.id));
          if (form) enterForm(state, c, form, 60, 'poly:' + action.concentrationId);
        }
        if (action.sourceId === 'gust-of-wind') {
          const from = state.scene.tokens.find((t) => t.id === action.characterId),
            to = state.scene.tokens.find((t) => t.id === c.id);
          if (from && to && to.id !== from.id) {
            const dx = to.x - from.x,
              dy = to.y - from.y,
              len = Math.hypot(dx, dy);
            if (len) {
              const end = snapPosition(
                {
                  x: to.x + (dx / len) * state.scene.grid.size * 3,
                  y: to.y + (dy / len) * state.scene.grid.size * 3,
                },
                state.scene,
                to.footprint,
              );
              applyMovementZones(state, c.id, to, end);
              Object.assign(to, end, { revision: to.revision + 1 });
            }
          }
        }
        if (action.condition === 'haste' && !alreadyHasted) {
          const a = combat.actors.find((a) => a.id === c.id);
          if (a) a.hasteAction = true;
        }
      }
      target.applied = true;
      onApplied(state, action, c, check?.success ?? null, anchor, die);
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
  finishSteps(state, die);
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

function advanceInitiative(state: Campaign, d20: () => number, die: (sides: number) => number) {
  const combat = state.combat;
  delete combat.legendaryPause;
  for (const v of state.characters) delete v.turnUses.legendWindow;
  const roundBefore = combat.round;
  const index = combat.actors.findIndex((a) => a.id === combat.currentId);
  const alternate = thiefTurn(state, index);
  if (alternate?.extra) {
    for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    beginTurn(state, alternate.extra, d20, die);
    return;
  }
  let next = alternate?.index ?? (index + 1) % combat.actors.length,
    skipped = 0;
  while (
    skipped < combat.actors.length &&
    state.characters.some(
      (c) =>
        c.id === combat.actors[next].id &&
        (c.lifeState === 'dead' || c.familiar?.dismissed || c.plane?.name.startsWith('Odesłanie')),
    )
  ) {
    if (next === 0) {
      combat.round++;
      advanceUndeadTime(state, 0.1);
      for (const c of state.characters) advanceRegeneration(state, c, 1, die);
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
    for (const c of state.characters) advanceRegeneration(state, c, 1, die);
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
  beginTurn(state, combat.actors[next].id, d20, die);
}
