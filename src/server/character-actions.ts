import { strikeBonus } from '../shared/spell-strikes.js';
import { areaContains } from '../shared/combat.js';
import { wallSpans } from '../shared/movement.js';
import { shotBlocked, cutout } from '../shared/breaches.js';
import { castingKey } from '../shared/spell-powers.js';
import { supports, supportFor, canIgnite, cellTarget } from '../shared/spell-zones.js';
import { burnableAt } from './spell-steps.js';
import { usesBlastInvocations } from '../shared/characters.js';
import { lockScale, scaledStep } from '../shared/spell-logic.js';
import { matches } from './spell-steps.js';
import { attacked, checkHostility } from './attitudes.js';
import { supply } from '../shared/water.js';
import { formAttack } from './form-attacks.js';
import { guardProjection } from './projections.js';
import { effectiveSpeed } from '../shared/effects.js';
import {
  martialAdv,
  martialDis,
  spellDis,
  surprise,
  stealSpell,
  martialSave,
} from './martial-rules.js';
import { tagged, marked, pure, elderNear, companion } from './oath-rules.js';
import { dragonElement } from '../shared/origins.js';
import {
  music,
  sanctuary,
  rollMode,
  luckBonus,
  checkSurge,
  reflectCharm,
  trigger,
  armed,
} from './origin-rules.js';
import { redirectCharm } from './domain-powers.js';
import { schoolCast } from './domain-powers.js';
import { schoolKey } from '../shared/spell-schools.js';
import { attackFeature, domainPower, domainDistance } from '../shared/domain-powers.js';
import { addCondition } from './combat-rules.js';
import { flare, priest, maximise, corona } from './domain-powers.js';
import { illusionOrigin } from '../shared/domain-powers.js';
import { damageKey as domainType } from '../shared/progression-schema.js';
import { enabledTrait, grantedInvocations, traitChoices } from '../shared/hit-traits.js';
import { invocationAura } from '../shared/attack-conditions.js';
import { defensiveAura } from '../shared/ward-rules.js';
import { wardChoice } from '../shared/ward.js';
import { heldWard, energyAvailable, wards } from '../shared/ward-rules.js';
import { defendSword, forcedTarget, wardAction } from './ward.js';
import { travelInput } from '../shared/travel.js';
import { hasTravel } from '../shared/travel-rules.js';
import { travelAction } from './travel.js';
import { strikeInput } from '../shared/strikes.js';
import { planStrike, lineStrike, armControl } from './strikes.js';
import { weaponSchema } from '../shared/characters.js';
import { coating, dosePower } from './doses.js';
import { crossesWall, globeBlocks, objectSpells, choices } from '../shared/utility-powers.js';
import { rollExpression } from '../shared/dice.js';
import { spellLists } from '../shared/spell-lists.js';
import { beastForms } from '../shared/beast-forms.js';
import { maximizesObjects } from '../shared/item-light.js';
import { mentalWardReason } from '../shared/mind-ward.js';
import { abilityScore } from '../shared/character-extras.js';
import { situationalChecks } from '../shared/character-extras.js';
import { spellTags } from '../shared/spell-tags.js';
import {
  offhandEligible,
  weaponProficient,
  weaponTags,
  itemActive,
  characterTags,
} from '../shared/character-extras.js';
import { techniqueWeapon, improvisedWeapon } from '../shared/equipment-actions.js';
import { applySpellSniper } from '../shared/feat-spells.js';
import { polearmBonusEligible } from '../shared/polearm.js';
import {
  layHands,
  powerItem,
  itemSpell,
  storedItemSpell,
  itemChargeCost,
} from '../shared/magic-items.js';
import { ancestryCasting } from '../shared/ancestry.js';
import { rogueLevel, sneakEligibility } from '../shared/combat-awareness.js';
import { weaponAttackBudget, hasSubclass, classLevel } from '../shared/rule-packs.js';
import { invocationFor } from '../shared/invocation-spells.js';
import { attackManeuvers } from '../shared/martial.js';
import { maneuverDie } from './maneuvers.js';
import { attackConditions } from './attack-conditions.js';
import { animateDead } from './undead.js';
import { syncEquipment, equipmentErrors, spendGear } from '../shared/equipment.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  abilities,
  abilityNames,
  attackBonus,
  blankCharacter,
  characterSchema,
  formula,
  modifier,
  proficiency,
  skills,
  spellAttack,
  spellDC,
  spellCastingAbility,
  saveBonus,
  abilityBonus,
  physicalTraining,
  skillBonus,
  skillRank,
  trainedSave,
  spellDice,
  weaponAbility,
  type Character,
  type DiceSpec,
  type Weapon,
  type Skill,
} from '../shared/characters.js';
import type { Campaign, ChatEntry, Identity } from '../shared/model.js';
import { RuleError } from './errors.js';
import {
  addCheck,
  isIncapacitated,
  consumeAction,
  endConcentration,
  receiveDamage,
  receiveHealing,
  combatLog,
  spellTargets,
} from './combat-rules.js';
import { feetDistance, targetCount } from '../shared/combat.js';
import { bonusTotal, immunityReason, materialsFor } from '../shared/character-extras.js';
import type { RollGroup } from '../shared/dice.js';
import { drawD20, rollReview, rageBonus } from './rules-runtime.js';
import { canTwin, metamagicNames, metamagicCost } from '../shared/magic.js';
import { createFamiliar } from './familiars.js';
import { specialAction, useItem } from './activities.js';
import { hasEffect } from '../shared/effects.js';
import { playerSees } from './vision.js';

const base = z.object({ requestId: z.string().uuid(), characterId: z.string().max(80) });
export const sheetSaveSchema = z.object({
  requestId: z.string().uuid(),
  character: characterSchema,
});
export const sheetCreateSchema = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  ownerId: z.string().max(80).optional(),
});
export const sheetActionSchema = base
  .extend({
    kind: z.enum(['ability', 'save', 'skill', 'initiative', 'weapon', 'spell', 'special', 'item']),
    key: z.string().max(80),
    mode: z.enum(['normal', 'advantage', 'disadvantage']),
    checkItemId: z.string().min(1).max(80).optional(),
    trainingTool: z.string().max(80).optional(),
    checkBonusId: z.string().min(1).max(80).optional(),
    slotLevel: z.number().int().min(0).max(9).default(0),
    ritual: z.boolean().default(false),
    support: z.enum(['auto', 'anchored', 'surface', 'none']).optional(),
    igniteCell: z.boolean().default(false),
    targeted: z.boolean().default(false),
    slotSource: z
      .enum(['spellcasting', 'pact', 'item', 'invocation', 'ancestry'])
      .default('spellcasting'),
    itemId: z.string().max(80).default(''),
    itemSlot: z.boolean().optional(),
    powerCount: z.number().int().min(1).max(10).default(1),
    ward: wardChoice.optional(),
    transfer: z.number().int().min(0).max(100).default(0),
    energyId: z.string().max(120).default(''),
    travel: travelInput.optional(),
    strike: strikeInput.optional(),
    powerChoice: z.string().max(80).default(''),
    stepChoices: z.record(z.string().regex(/^fx\d{1,3}$/), z.string().max(48)).optional(),
    healingPoints: z.number().int().min(1).max(100).optional(),
    metamagic: z
      .enum([
        'none',
        'twinned',
        'quickened',
        'subtle',
        'distant',
        'extended',
        'heightened',
        'careful',
        'empowered',
      ])
      .default('none'),
    reactionTo: z.string().max(100).default(''),
    agonizing: z.boolean().default(true),
    fallFeet: z.number().int().min(0).max(5000).default(0),
    hadarBeam: z.number().int().min(-2).max(3).default(-1),
    repelBeams: z.array(z.number().int().min(0).max(3)).max(4).default([]),
    opportunityId: z.string().max(80).default(''),
    protectedIds: z.array(z.string().max(80)).max(10).default([]),
    energyType: z.enum(['acid', 'cold', 'fire', 'lightning', 'thunder']).default('fire'),
    cut: z
      .object({
        x: z.number().int().min(0).max(3),
        y: z.number().int().min(0).max(3),
        z: z.number().int().min(0).max(3),
      })
      .optional(),
    wallId: z.string().max(80).optional(),
    thornPull: z.boolean().default(false),
    offhand: z.boolean().default(false),
    polearmBonus: z.boolean().default(false),
    maneuver: z.enum(['none', ...attackManeuvers]).default('none'),
    powerAttack: z.boolean().default(false),
    savageAttacker: z.boolean().default(true),
    genieWrath: z.boolean().default(false),
    crusherDirection: z.enum(['none', 'north', 'east', 'south', 'west']).default('none'),
    standing: z.boolean().default(true),
    improvisedItemId: z.string().max(80).default(''),
    sneakAttack: z.boolean().default(false),
    smiteSlot: z.number().int().min(0).max(9).default(0),
    smitePact: z.boolean().default(false),
    trample: z.boolean().default(false),
    unleash: z.boolean().default(false),
    deliveryId: z.string().max(80).default(''),
    undeadRenew: z.boolean().default(false),
    undeadForm: z.enum(['skeleton', 'zombie']).default('skeleton'),
    fictionalCorpse: z.boolean().default(false),
    sizeMode: z.enum(['enlarge', 'reduce']).default('enlarge'),
    willing: z.boolean().optional(),
    familiarForm: z.string().max(40).default('owl'),
    familiarNature: z.enum(['celestial', 'fey', 'fiend']).default('fey'),
    curseItemId: z.string().max(80).optional(),
    ammoId: z.string().max(80).default(''),
    specialCost: z.enum(['action', 'bonus', 'haste']).default('action'),
  })
  .extend({
    targetIds: z.array(z.string().max(80)).max(40).default([]),
    point: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
    angle: z
      .number()
      .min(-Math.PI * 2)
      .max(Math.PI * 2)
      .default(0),
    combatRevision: z.number().int().optional(),
  });
export const sheetDamageSchema = base.extend({ entryId: z.string().max(80) });
export const resourceSchema = base.extend({
  revision: z.number().int().nonnegative(),
  kind: z.enum(['hp', 'temp', 'slot', 'concentration']),
  value: z.number().int().min(-9999).max(9999),
  index: z.number().int().min(0).max(8).default(0),
  damageType: z.string().max(40).optional(),
});

export function ownCharacter(state: Campaign, person: Identity, id: string) {
  const c = state.characters.find((c) => c.id === id);
  if (!c || (person.role !== 'dm' && c.ownerId !== person.id))
    throw new RuleError('Nie masz dostępu do tej karty postaci.');
  return c;
}
function entry(
  state: Campaign,
  c: Character,
  id: string,
  text: string,
  rest: Partial<ChatEntry> = {},
) {
  state.chat = [
    ...state.chat,
    {
      id,
      author: c.name,
      at: new Date().toISOString(),
      kind: 'message' as const,
      text,
      actors: [c.id, ...(rest.action?.targets?.map((t) => t.id) ?? [])],
      ...rest,
      visibility:
        rest.visibility === 'dm' ||
        [c.id, ...(rest.action?.targets?.map((t) => t.id) ?? [])].some((id) =>
          state.scene.tokens.some((t) => t.id === id && !t.visible),
        )
          ? ('dm' as const)
          : ('public' as const),
    },
  ].slice(-150);
}
export function guardBoundItems(previous: Character, next: Character) {
  next.commanded = previous.commanded;
  next.arcana = previous.arcana;
  next.terrain = previous.terrain;
  for (const item of previous.inventory) {
    if (
      item.journey?.on &&
      !next.inventory.some(
        (i) =>
          i.id === item.id &&
          itemActive(i) &&
          JSON.stringify(i.travel) === JSON.stringify(item.travel),
      )
    )
      throw new RuleError('Najpierw wyłącz ruch przedmiotu.');

    const replacement = next.inventory.find((i) => i.id === item.id);
    if (replacement && supply(item).capacity)
      replacement.waterPints = Math.min(supply(replacement).capacity, supply(item).remaining);
    if (replacement && item.ward) replacement.protection = item.protection;
    if (item.protection?.point && (!replacement || !itemActive(replacement)))
      throw new RuleError('Podnieś najpierw przedmiot z ziemi.');
    if (
      item.curse &&
      itemActive(item) &&
      (!replacement ||
        !itemActive(replacement) ||
        replacement.slot !== item.slot ||
        replacement.requiresAttunement !== item.requiresAttunement ||
        JSON.stringify(item.curse) !== JSON.stringify(replacement.curse))
    )
      throw new RuleError(
        item.name + ' · klątwa wiąże ten przedmiot. MG musi najpierw zdjąć klątwę.',
      );
    if (replacement) replacement.burnLeft = item.burnLeft;
    if (replacement?.arsenal && item.arsenal) replacement.armState = item.armState;
    if (replacement)
      for (const key of ['calling', 'transformation'] as const)
        if (item[key] && replacement[key]) {
          replacement[key].remaining = Math.min(item[key].remaining, replacement[key].max);
          const from = item[key].bond,
            to = replacement[key].bond;
          if (from && to)
            for (const field of ['wait', 'building', 'progress', 'rolls', 'result'] as const)
              to[field] = from[field];
        }
  }
  if (
    previous.wildShape?.itemSource &&
    !previous.wildShape.itemSource.startsWith('poly:') &&
    (JSON.stringify(previous.wildShape) !== JSON.stringify(next.wildShape) ||
      !next.inventory.some(
        (i) => i.id === previous.wildShape?.itemSource && i.transformation && itemActive(i),
      ))
  )
    throw new RuleError('Najpierw zakończ przemianę z przedmiotu.');
  if (previous.summon?.itemSource) next.summon = previous.summon;
}
export function saveCharacter(state: Campaign, person: Identity, value: Character) {
  const previous = ownCharacter(state, person, value.id);
  if (previous.revision !== value.revision)
    throw new RuleError('Karta zmieniła się w trakcie edycji. Otwórz edycję ponownie.');
  if (value.ownerId !== previous.ownerId)
    throw new RuleError('Właściciela istniejącej postaci nie można zmieniać w edytorze.');
  const next = characterSchema.parse({ ...value, revision: previous.revision + 1 });
  if (person.role !== 'dm' && next.experience !== previous.experience)
    throw new RuleError('XP przyznaje prowadzący.');
  if (person.role !== 'dm' && state.settings.advancement === 'xp' && next.level !== previous.level)
    throw new RuleError('Awans przez XP wykonaj w kreatorze awansowania.');
  guardBoundItems(previous, next);
  const errors = equipmentErrors(next);
  if (errors.length) throw new RuleError(errors[0]);
  syncEquipment(next, previous);
  state.characters[state.characters.indexOf(previous)] = next;
  const turn = state.combat.actors.find((a) => a.id === next.id);
  if (turn?.action && !turn.attackAction) turn.attacks = next.attacksPerAction;
  if (state.combat.active) state.combat.revision++;
  const token = state.scene.tokens.find((t) => t.id === next.id);
  if (token) {
    token.name = next.name;
    token.initials = next.name.slice(0, 2);
    token.subtitle = `${next.className} · poziom ${next.level}`;
  }
}
export function createCharacter(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof sheetCreateSchema>,
) {
  if (state.characters.length >= 50) throw new RuleError('Limit tego prototypu to 50 postaci.');
  const ownerId = person.role === 'dm' ? (input.ownerId ?? person.id) : person.id;
  if (!state.identities.some((p) => p.id === ownerId))
    throw new RuleError('Nieprawidłowy właściciel postaci.');
  const c = blankCharacter(randomUUID(), ownerId, input.name);
  state.characters.push(c);
  state.scene.tokens.push({
    id: c.id,
    name: c.name,
    subtitle: 'Nowa postać',
    initials: c.name.slice(0, 2),
    kind: 'hero',
    color: '#d8bb84',
    ownerId,
    x: state.scene.grid.size * 2.5,
    y: state.scene.grid.size * 2.5,
    revision: 0,
    visible: true,
  });
  return c.id;
}
export function changeResource(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof resourceSchema>,
) {
  const c = ownCharacter(state, person, input.characterId);
  if (c.revision !== input.revision)
    throw new RuleError('Zasoby zmieniły się. Spróbuj ponownie z aktualnej karty.');
  if (input.kind === 'hp') {
    if (input.value < 0) {
      receiveDamage(state, c, -input.value, undefined, input.damageType);
      return;
    }
    receiveHealing(state, c, input.value);
    return;
  } else if (input.kind === 'temp') {
    delete c.hp.tempSource;
    c.hp.temp = Math.max(0, input.value);
  } else if (input.kind === 'slot') {
    const slot = c.slots[input.index];
    slot.remaining = Math.max(0, Math.min(slot.max, slot.remaining + input.value));
  } else endConcentration(state, c.id);
  c.revision++;
}

export function performAction(...args: Parameters<typeof executeSheetAction>) {
  const [state, , input] = args;
  const protectedId = (id: string) =>
    state.combat.effects.some((e) => e.actorId === id && e.dose?.kind === 'ethereal');
  if (
    ['weapon', 'spell'].includes(input.kind) &&
    (protectedId(input.characterId) ||
      input.targetIds.some(protectedId) ||
      state.combat.effects.some((e) => e.actorId === input.characterId && e.dose?.kind === 'gas'))
  )
    throw new RuleError('Postać w innej formie lub na innym planie.');
  if (
    ['weapon', 'spell'].includes(input.kind) &&
    state.combat.effects.some(
      (e) =>
        e.actorId === input.characterId &&
        e.condition === 'charmed' &&
        e.sourceId &&
        input.targetIds.includes(e.sourceId),
    ) &&
    (input.kind === 'weapon' ||
      state.characters
        .find((x) => x.id === input.characterId)
        ?.spells.some((x) => x.id === input.key && ['attack', 'save'].includes(x.kind)))
  )
    throw new RuleError('Zauroczenie blokuje atak na źródło efektu.');
  const beforeEffects = new Set(state.combat.effects.map((e) => e.id));
  const result = executeSheetAction(...args);
  if (['weapon', 'spell'].includes(input.kind))
    state.combat.effects = state.combat.effects.filter(
      (e) =>
        e.actorId !== input.characterId ||
        !beforeEffects.has(e.id) ||
        (!e.tags.includes('break-action') && !e.tags.includes('domain-cloak')),
    );
  return result;
}
function executeSheetAction(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof sheetActionSchema>,
  d20: () => number,
  die: (sides: number) => number,
  paidStrike = false,
) {
  const c = ownCharacter(state, person, input.characterId);
  if (
    c.summon?.beastBond &&
    state.combat.active &&
    state.combat.currentId === c.id &&
    input.kind === 'special' &&
    state.characters.some(
      (t) => t.id === c.summon?.parentId && t.hp.current && !isIncapacitated(state, t.id),
    )
  )
    throw new RuleError('Polecenie wydaje opiekun w swojej turze.');
  if (state.combat.legendaryPause) throw new RuleError('Trwa okno akcji legendarnych.');
  if (c.plane || input.targetIds.some((id) => state.characters.some((t) => t.id === id && t.plane)))
    throw new RuleError('Postać znajduje się na innym planie.');
  if (
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('turn-away')) &&
    (['weapon', 'spell', 'item'].includes(input.kind) ||
      (input.kind === 'special' && !['dash', 'dodge'].includes(input.key)))
  )
    throw new RuleError('Odpędzenie · oddal się od źródła.');
  if (c.lifeState === 'dead') throw new RuleError('Zmarła postać nie może wykonywać działań.');
  if (!c.hp.current && ['weapon', 'spell', 'special', 'item'].includes(input.kind))
    throw new RuleError('Postać przy 0 HP nie może wykonać tego działania.');
  if (
    person.role !== 'dm' &&
    input.targetIds.some((id) => {
      const t = state.scene.tokens.find((t) => t.id === id);
      return !t || (t.ownerId !== person.id && (!t.visible || !playerSees(state, person.id, t)));
    })
  )
    throw new RuleError('Cel nie jest widoczny.');
  if (
    (['item', 'spell', 'weapon'].includes(input.kind) ||
      (input.kind === 'special' && input.key !== 'dash')) &&
    state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('power-wind-walk'))
  )
    throw new RuleError('W chmurze możesz wykonać sprint albo rozpocząć powrót.');
  if (input.kind === 'item') {
    if (input.ward) return wardAction(state, c, input.ward, die);
    if (input.travel) return travelAction(state, c, input.travel, die);
    if (input.key.startsWith('arm:'))
      return armControl(state, c, input.key.slice(4), input.targetIds[0], die);
    if (input.key.startsWith('dose:'))
      return dosePower(state, c, input.key.slice(5), input.targetIds[0], input.powerChoice, die);
    useItem(state, c, input.key, die, input.targetIds[0], input.powerChoice);
    return;
  }
  if (input.kind === 'special') {
    specialAction(
      state,
      c,
      input.key,
      input.specialCost,
      input.targetIds,
      d20,
      input.reactionTo,
      die,
      input.standing,
      input.fallFeet,
    );
    return;
  }
  if (
    state.combat.active &&
    ['weapon', 'spell'].includes(input.kind) &&
    input.combatRevision !== state.combat.revision
  )
    throw new RuleError('Stan walki zmienił się. Wybierz działanie ponownie.');
  const bonus = proficiency(c);
  if (
    !paidStrike &&
    ['weapon', 'spell'].includes(input.kind) &&
    state.chat.some((e) => e.roll?.review?.actorId === c.id && e.roll.review.status === 'pending')
  )
    throw new RuleError('Zatwierdź poprzedni rzut tej postaci.');
  const planned = state.combat.active || input.targeted;
  const originId =
    input.kind === 'weapon'
      ? input.opportunityId
        ? state.combat.opportunities?.find((o) => o.id === input.opportunityId)?.projectionId
        : input.deliveryId
      : '';
  const sourceToken = state.scene.tokens.find((t) => t.id === (originId || c.id));
  if (
    originId &&
    (!sourceToken ||
      !planned ||
      !domainPower(c, 'projection') ||
      !state.characters.some(
        (e) =>
          e.id === originId && e.summon?.projection && e.summon.parentId === c.id && e.hp.current,
      ))
  )
    throw new RuleError('Brak własnego echa.');
  if (c.summon?.projection) throw new RuleError('Wykonaj atak przez właściciela echa.');

  if (
    input.kind === 'weapon' &&
    sourceToken &&
    state.scene.tokens.some(
      (t) =>
        input.targetIds.includes(t.id) &&
        (crossesWall(state, sourceToken, t) || shotBlocked(state, sourceToken, t)),
    )
  )
    throw new RuleError('Ściana mocy blokuje atak.');
  if (planned)
    for (const id of input.targetIds) {
      const token = state.scene.tokens.find(
        (t) => t.id === id && (person.role === 'dm' || t.visible),
      );
      if (token && !state.characters.some((c) => c.id === id)) {
        if (state.characters.length >= 50) throw new RuleError('Limit 50 kart jednostek.');
        const npc = blankCharacter(
          token.id,
          token.ownerId ?? state.identities.find((p) => p.role === 'dm')!.id,
          token.name,
        );
        npc.className = 'NPC · ustaw statystyki';
        state.characters.push(npc);
      }
    }
  const check = (
    label: string,
    amount: number,
    detail: string,
    action?: ChatEntry['action'],
    id = input.requestId,
  ) => {
    const kind = action
      ? 'attack'
      : input.kind === 'initiative'
        ? 'initiative'
        : input.kind === 'save'
          ? 'save'
          : 'ability';
    if (
      action?.sourceType === 'weapon' &&
      tagged(state, c, 'sacredWeapon') &&
      action.sourceId === c.domainTargets.sacredWeapon
    ) {
      const extra = Math.max(1, modifier(abilityScore(c, 'cha')));
      amount += extra;
      detail += ' · Sacred Weapon +' + extra;
      action.magical = true;
    }
    if (action && kind === 'attack') {
      forcedTarget(state, action);
      redirectCharm(state, c, action, d20);
      const victim = action.targets?.[0];
      if (victim) {
        victim.id = guardProjection(state, victim.id) ?? victim.id;
        attacked(state, c.id, victim.id);
      }
    }
    const bless =
      (kind === 'attack' || kind === 'save') && hasEffect(state.combat, c.id, 'blessed')
        ? die(4)
        : 0;
    amount += bless;
    if (kind !== 'initiative') {
      const effect = (tag: string) =>
        state.combat.effects.find((e) => e.actorId === c.id && e.tags.includes(tag));
      if ((kind === 'attack' || kind === 'save') && effect('bane-roll')) {
        const n = die(4);
        amount -= n;
        detail += ' · Bane −' + n;
      }
      const boost =
        kind === 'ability' ? effect('boost-check') : kind === 'save' ? effect('boost-save') : null;
      if (boost) {
        const n = die(4);
        amount += n;
        detail += ' · ' + boost.label + ' +' + n;
        state.combat.effects = state.combat.effects.filter((e) => e !== boost);
        if (
          boost.sourceId &&
          boost.concentrationId &&
          !state.combat.effects.some((e) => e.concentrationId === boost.concentrationId)
        )
          endConcentration(state, boost.sourceId);
      }
    }
    if (bless) detail += ` + Bless 1d4 (${bless})`;
    const defender = state.characters.find((v) => v.id === action?.targets?.[0]?.id);
    if (
      action?.sourceType === 'weapon' &&
      action.attackTags?.includes('missile') &&
      !action.attackTags.includes('siege') &&
      sourceToken
    ) {
      const dst = state.scene.tokens.find((t) => t.id === defender?.id);
      const block =
        dst &&
        state.combat.concentrations.find(
          (k) =>
            k.tags?.includes('block-missiles') &&
            k.area &&
            wallSpans(
              k.area,
              sourceToken,
              { ...dst, altitude: dst.altitude ?? 0 },
              state.scene.grid.size,
            ).length,
        );
      if (block) {
        action.cancelled = true;
        action.outcome = 'miss';
        action.reactionOpen = false;
        for (const t of action.targets ?? []) t.applied = true;
        entry(state, c, id, label + ' · pocisk zatrzymany przez ' + block.label, { action });
        return;
      }
    }
    const tranquil =
      action &&
      defender &&
      defender !== c &&
      defender.domainTargets.tranquil &&
      domainPower(defender, 'tranquil') &&
      !martialSave(state, defender, c, 'wis', 'wis', d20);
    if (action && defender && (tranquil || sanctuary(state, c, defender, d20, die))) {
      action.cancelled = true;
      action.outcome = 'miss';
      for (const t of action.targets ?? []) t.applied = true;
      entry(state, c, id, label + (tranquil ? ' · Tranquility' : ' · Nature’s Sanctuary'), {
        action,
      });
      return;
    }
    const entropic =
      action && defender && defender !== c && trigger(state, defender, 'entropicWard', true);
    if (entropic && action) action.entropic = true;
    const conditions = action
      ? attackConditions(
          state,
          c.id,
          action.targets?.[0]?.id,
          input.mode,
          !!action.melee,
          (!!defender &&
            (state.combat.effects.some(
              (e) => e.actorId === c.id && e.sourceId !== defender.id && e.tags.includes('goaded'),
            ) ||
              martialDis(state, c, defender, !!input.opportunityId) ||
              pure(defender, c) ||
              (!!input.opportunityId && !!domainPower(defender, 'escapeHorde')))) ||
            !!entropic ||
            flare(state, c, action.targets?.[0]?.id) ||
            !!action.rangeDisadvantage ||
            (action.sourceType === 'spell' &&
              state.characters.some(
                (x) => x.id === action.targets?.[0]?.id && heldWard(x, 'spellDis'),
              )),
          (!!defender &&
            (input.maneuver === 'Feinting Attack' ||
              state.combat.effects.some(
                (e) =>
                  e.actorId === defender.id && e.sourceId !== c.id && e.tags.includes('distracted'),
              ) ||
              martialAdv(state, c, defender, !!action.melee) ||
              marked(state, c, defender) ||
              state.combat.effects.some(
                (e) =>
                  e.actorId === defender.id && e.sourceId === c.id && e.tags.includes('angel-fear'),
              ))) ||
            ((action.sourceId === 'shocking-grasp' ||
              action.effectTags?.includes('metal-advantage')) &&
              !!state.characters
                .find((target) => target.id === action.targets?.[0]?.id)
                ?.inventory.some(
                  (i) =>
                    i.equipped &&
                    i.location === 'equipment' &&
                    i.quantity > 0 &&
                    i.tags?.includes('metal-armor'),
                )),
          originId,
        )
      : { mode: input.mode, critical: false };
    if (action && defender)
      state.combat.effects = state.combat.effects.filter(
        (e) => !(e.actorId === defender.id && e.sourceId !== c.id && e.tags.includes('distracted')),
      );
    let mode = conditions.mode;
    if (
      !action &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('roll-edge'))
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (action)
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== c.id || !e.tags.includes('next-miss'),
      );
    if (
      action &&
      state.combat.effects.some(
        (e) =>
          (e.actorId === c.id || e.actorId === defender?.id) && e.tags.includes('domain-darkField'),
      ) &&
      mode === 'normal'
    )
      mode = 'disadvantage';
    if (action && Number(c.domainTargets.fatigue) >= 3)
      mode = mode === 'advantage' ? 'normal' : 'disadvantage';
    if (
      input.kind === 'skill' &&
      ((input.key === 'deception' &&
        c.autoTraits.impostor === 'on' &&
        domainPower(c, 'impostor')) ||
        (input.key === 'stealth' &&
          domainPower(c, 'supremeSneak') &&
          (state.combat.actors.find((a) => a.id === c.id)?.moved ?? 0) <=
            effectiveSpeed(c, state.combat) / 2))
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (
      Number(c.domainTargets.fatigue) > 0 &&
      ['skill', 'ability', 'initiative'].includes(input.kind)
    )
      mode = mode === 'advantage' ? 'normal' : 'disadvantage';
    if (
      input.kind === 'skill' &&
      input.key === 'perception' &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('wild-eye'))
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (
      input.kind === 'skill' &&
      input.key === 'stealth' &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('domain-blessing'))
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (
      (input.kind === 'skill' || input.kind === 'save' || input.kind === 'initiative') &&
      (invocationAura(state, c.id) ||
        (input.kind === 'skill' &&
          input.key === 'stealth' &&
          c.inventory.some((i) => itemActive(i) && i.customTags?.includes('edge-stealth'))))
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (
      (input.kind === 'initiative' || (input.kind === 'skill' && input.key === 'perception')) &&
      heldWard(c, 'alert')
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (
      input.kind === 'save' &&
      ['str', 'dex', 'con'].includes(input.key) &&
      c.modifiers.some((m) => m.id === 'effect:gas')
    )
      mode = mode === 'disadvantage' ? 'normal' : 'advantage';
    if (input.kind === 'skill' && input.checkBonusId) {
      const selected = situationalChecks(c).find(
        (b) =>
          (!input.checkItemId || ('sourceId' in b && b.sourceId === input.checkItemId)) &&
          b.id === input.checkBonusId &&
          b.target.split(':')[1] === input.key,
      );
      if (!selected) throw new RuleError('Ten efekt nie jest dostępny dla tego testu.');
      if (selected.target.startsWith('skillEdge:'))
        mode = mode === 'disadvantage' ? 'normal' : 'advantage';
      else amount += selected.value;
      detail += ' · ' + selected.source + ' ' + (selected.note || '');
    }
    if (
      input.kind === 'skill' &&
      input.key === 'stealth' &&
      c.inventory.some(
        (i) =>
          itemActive(i) &&
          i.tags?.includes('stealth-disadvantage') &&
          !i.ward?.flags.includes('mithral'),
      )
    )
      mode = mode === 'advantage' ? 'normal' : 'disadvantage';
    if (action && action.targets?.[0])
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== action.targets![0].id || e.condition !== 'guided',
      );
    if (action && action.targets?.[0])
      state.combat.help = state.combat.help?.filter(
        (h) =>
          h.targetId !== action.targets![0].id ||
          h.helperId === c.id ||
          (state.scene.tokens.find((t) => t.id === h.helperId)?.kind !==
            state.scene.tokens.find((t) => t.id === c.id)?.kind &&
            !state.characters.some(
              (v) => v.id === h.helperId && v.summon?.beastBond && v.summon.parentId === c.id,
            )),
      );
    const attr = input.kind === 'skill' ? skills[input.key as Skill]?.[1] : input.key;
    if (
      ['ability', 'skill', 'save'].includes(input.kind) &&
      ['str', 'con'].includes(attr) &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('strike-weak'))
    )
      mode = mode === 'advantage' ? 'normal' : 'disadvantage';
    mode = rollMode(state, c, mode, action?.targets?.[0]?.id);
    const drawn = drawD20(state, c, kind, d20, mode === 'normal' ? 1 : 2, mode),
      dice = drawn.dice,
      natural = drawn.natural;
    const change = luckBonus(
      state,
      c,
      kind === 'attack',
      die,
      kind === 'ability' || kind === 'initiative',
    );
    amount += change;
    if (change) detail += ' · korekta ' + change;
    if (action) {
      action.criticalThreshold =
        action.sourceType !== 'weapon'
          ? 20
          : domainPower(c, 'critBest')
            ? 18
            : domainPower(c, 'critPlus')
              ? 19
              : 20;
      action.automaticCritical =
        conditions.critical || !!(defender && surprise(state, c, defender));
      action.critical = natural >= action.criticalThreshold || action.automaticCritical;
      if (action.melee) delete c.turnUses.shadowStep;
      delete c.domainTargets.tranquil;
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== c.id || !e.tags.includes('domain-cloakShadow'),
      );
    }
    entry(state, c, id, label, {
      kind: 'roll',
      roll: {
        label,
        mode,
        dice,
        bonus: amount,
        result: natural + amount,
        detail,
        formula: `${dice.length}d20 ${amount >= 0 ? '+' : ''}${amount}`,
        groups: [
          { label: `${dice.length}d20`, sides: 20, dice, bonus: amount - bless, sign: 1 },
          ...(bless
            ? [{ label: 'Bless', sides: 4, dice: [bless], bonus: 0, sign: 1 as const }]
            : []),
        ],
        review: rollReview(state, c, kind, natural, dice, drawn.replacement),
      },
      action,
    });
  };
  if (input.kind === 'ability' || input.kind === 'save') {
    if (!abilities.includes(input.key as (typeof abilities)[number]))
      throw new RuleError('Nieznany atrybut.');
    const key = input.key as (typeof abilities)[number],
      mod = modifier(abilityScore(c, key));
    const prof = input.kind === 'save' && trainedSave(c, key) ? bonus : 0;
    if (input.kind === 'ability' && input.trainingTool) {
      if (
        !(
          domainPower(c, 'assassinTools') &&
          ['Zestaw truciciela', 'Zestaw do charakteryzacji'].includes(input.trainingTool)
        ) &&
        !(domainPower(c, 'artisanStudy') && c.domainTargets.artisanStudy === input.trainingTool) &&
        !state.combat.effects.some(
          (e) =>
            e.actorId === c.id &&
            e.tags.includes('domain-ages') &&
            e.tags.includes('training-' + input.trainingTool),
        )
      )
        throw new RuleError('Biegłość wygasła.');
      check(
        input.trainingTool,
        abilityBonus(c, key) - physicalTraining(c, key) + bonus,
        abilityNames[key] + ' · biegłość +' + bonus,
      );
      return;
    }
    check(
      `${input.kind === 'save' ? 'Save' : 'Test'}: ${abilityNames[key]}`,
      input.kind === 'save' ? saveBonus(c, key) + defensiveAura(state, c) : abilityBonus(c, key),
      `${key.toUpperCase()} ${mod}${prof ? ` + biegłość ${prof}` : ''}`,
    );
  } else if (input.kind === 'skill') {
    if (!Object.hasOwn(skills, input.key)) throw new RuleError('Nieznana umiejętność.');
    const [label, key] = skills[input.key as Skill],
      mod = modifier(abilityScore(c, key)),
      rank = skillRank(c, input.key);
    const temporary =
      !rank &&
      state.combat.effects.some(
        (e) => e.actorId === c.id && e.tags.includes('training-' + input.key),
      );
    check(
      label,
      skillBonus(c, input.key as Skill) +
        (input.key === 'stealth' &&
        state.combat.effects.some(
          (e) => e.actorId === c.id && e.tags.includes('domain-stealthField'),
        )
          ? 10
          : 0) +
        (temporary ? bonus - physicalTraining(c, key) : 0),
      `${key.toUpperCase()} ${mod} + ${rank === 2 ? 'ekspertyza' : 'biegłość'} ${temporary ? bonus : bonus * rank}`,
    );
  } else if (input.kind === 'initiative') {
    check(
      'Inicjatywa',
      abilityBonus(c, 'dex') + c.initiativeBonus + bonusTotal(c, 'initiative'),
      `DEX ${modifier(abilityScore(c, 'dex'))} + pozostałe ${c.initiativeBonus}`,
    );
  } else if (input.kind === 'weapon') {
    for (const id of input.targetIds) checkHostility(state, c.id, id);
    const improvised = input.improvisedItemId
      ? c.inventory.find(
          (i) =>
            i.id === input.improvisedItemId &&
            i.quantity > 0 &&
            (i.tags?.includes('improvised') || i.tags?.includes('thrown')),
        )
      : undefined;
    if (input.improvisedItemId && !improvised)
      throw new RuleError('Wybierz posiadany przedmiot oznaczony jako improvised.');
    let w: Weapon | undefined = improvised
      ? improvisedWeapon(c, improvised.id)
      : (techniqueWeapon(c, input.key) ?? c.weapons.find((w) => w.id === input.key));
    if (
      input.key === 'alter-claws' &&
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('alter-claws'))
    )
      w = weaponSchema.parse({
        id: 'alter-claws',
        name: 'Alter Self · Pazury',
        ability: 'str',
        proficient: true,
        equipped: true,
        magical: true,
        attackBonus: 1,
        damage: { count: 1, sides: '6', bonus: 1, type: 'Cięte' },
        range: '5 stóp',
      });
    const choice = input.strike ?? strikeInput.parse({});
    const held = c.inventory.find((i) => i.id === input.key);
    if (
      choice.mode !== 'normal' &&
      (!planned ||
        input.targetIds.length !== 1 ||
        input.offhand ||
        input.polearmBonus ||
        input.opportunityId ||
        improvised)
    )
      throw new RuleError('Wybierz jeden cel i jeden tryb ataku.');
    const option = planStrike(state, c, held, input.targetIds[0], choice, die);
    if (option.ram && held) {
      const p = option.ram;
      w = weaponSchema.parse({
        id: held.id,
        name: held.name,
        ability: 'str',
        proficient: false,
        equipped: true,
        magical: true,
        ranged: true,
        range: String(p.radius),
        attackBonus: p.value,
        damage: { count: p.count * choice.spend, sides: p.sides, type: p.damage, bonus: 0 },
      });
    }
    if (!option.ram && held?.arsenal?.rules.some((p) => p.kind === 'ram') && !w)
      throw new RuleError('Wybierz tryb tarana.');
    if (w && option.range) w = { ...w, range: option.range, ranged: option.ranged };
    if (option.mark) input.mode = input.mode === 'disadvantage' ? 'normal' : 'advantage';
    if (option.dis) input.mode = input.mode === 'advantage' ? 'normal' : 'disadvantage';
    const activeArsenal = held?.arsenal && itemActive(held) && !held.armState?.broken;
    const flurry = w?.id === 'ki-strike';
    if (
      flurry &&
      (!state.combat.active || input.opportunityId || input.polearmBonus || input.improvisedItemId)
    )
      throw new RuleError('Cios wymaga aktywnej serii.');
    if (!w?.equipped) throw new RuleError('Najpierw wyposaż tę broń.');

    if (
      (held?.forge || (held?.arsenal && !held.arsenal.requires)) &&
      held.requiresAttunement &&
      !held.attuned
    )
      throw new RuleError('Najpierw dostrój broń.');
    if (
      input.offhand &&
      (!state.combat.active ||
        flurry ||
        input.opportunityId ||
        input.polearmBonus ||
        input.improvisedItemId ||
        !offhandEligible(
          c,
          w,
          state.combat.actors.find((a) => a.id === c.id && a.attackAction)?.attackWeapons,
        ))
    )
      throw new RuleError('Najpierw zaatakuj drugą wyposażoną bronią do walki dwiema broniami.');
    if (c.familiar) throw new RuleError('Zwykły familiar nie może atakować.');
    if (input.polearmBonus && input.opportunityId)
      throw new RuleError('Atak bonusowy nie jest reakcją.');
    if (input.polearmBonus) {
      if (!polearmBonusEligible(c, state.combat, w))
        throw new RuleError(
          'Polearm Master wymaga wcześniejszej akcji Attack wyłącznie odpowiednimi broniami i wolnej bonus akcji.',
        );
      w = { ...w, damage: { ...w.damage, count: 1, sides: '4', type: 'bludgeoning' } };
    }
    const isRanged = !!w.ammunition || !!w.ranged,
      canPower = isRanged
        ? c.progression?.feats.includes('sharpshooter')
        : w.heavy && c.progression?.feats.includes('great-weapon-master');
    const melee = !isRanged && Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10;
    if (input.trample && !planned) throw new RuleError('Wskaż cel tratowania.');
    if (input.smiteSlot) {
      if (!melee || flurry || !attackFeature(c, 'divineSmite'))
        throw new RuleError('Divine Smite wymaga ataku bronią wręcz.');
      if (
        input.smitePact
          ? c.pactSlots.level !== input.smiteSlot || !c.pactSlots.remaining
          : !c.slots[input.smiteSlot - 1]?.remaining
      )
        throw new RuleError('Brak wybranego slotu Divine Smite.');
    }
    if (input.powerAttack && !canPower)
      throw new RuleError('Brak odpowiedniego featu albo typu broni do −5/+10.');
    const commanded =
      !paidStrike && state.combat.active && !input.opportunityId && state.combat.currentId !== c.id
        ? c.turnUses.commandDie
        : undefined;
    if (
      c.summon?.guest === 'unicorn' &&
      state.combat.active &&
      state.combat.actors.find((a) => a.id === c.id)?.attackWeapons?.includes(w.id) &&
      !input.opportunityId
    )
      throw new RuleError('Wykonaj drugi atak inną bronią.');
    const form =
      (!w.ranged && domainPower(c, 'hornRush') && (!c.summon?.guest || w.id === 'horn')) ||
      w.id === 'beast-attack'
        ? formAttack(state, c, input.targetIds[0], input.trample)
        : undefined;
    if (
      input.trample &&
      (!form?.stomp ||
        input.unleash ||
        originId ||
        input.opportunityId ||
        input.offhand ||
        input.polearmBonus ||
        paidStrike ||
        commanded)
    )
      throw new RuleError('Tratowanie wymaga powalonego celu po szarży.');
    if (form?.stomp) w = { ...w, damage: { ...w.damage, ...form.stomp } };
    const weaponImpact = c.inventory.find((i) => i.id === w.id && itemActive(i))?.impact;
    if (improvised) {
      if (improvised.curse && itemActive(improvised))
        throw new RuleError('Klątwa nie pozwala wyrzucić broni.');
      spendGear(c, improvised);
      if (!improvised.quantity && improvised.id === w.id) {
        improvised.equipped = false;
        const held = c.weapons.find((t) => t.id === w.id);
        if (held) held.equipped = false;
      }
      c.revision++;
    }
    let maneuverSide: '8' | '10' | '12' | undefined;
    if (input.maneuver !== 'none') {
      const r = c.resources.find((r) => r.id === 'superiority');
      if (!r?.remaining || !r.selections.includes(input.maneuver))
        throw new RuleError('Niedostępny manewr.');
    }
    const ammo = w.ammunition
      ? c.inventory.find(
          (i) => i.id === input.ammoId && i.ammo?.kind === w.ammunition && i.quantity > 0,
        )
      : undefined;
    if (w.ammunition && !ammo) throw new RuleError('Wybierz dostępną amunicję.');
    if (ammo) {
      spendGear(c, ammo);
      c.revision++;
    }
    if (planned) {
      if (input.targetIds.length !== 1) throw new RuleError('Wybierz jeden cel ataku.');
      const origin = sourceToken!,
        target = state.scene.tokens.find(
          (t) => t.id === input.targetIds[0] && (person.role === 'dm' || t.visible),
        );
      const opportunity = input.opportunityId
        ? state.combat.opportunities?.find(
            (o) =>
              o.id === input.opportunityId &&
              o.actorId === c.id &&
              o.targetId === target?.id &&
              o.weaponId === w.id,
          )
        : null;
      if (opportunity && state.characters.some((x) => x.id === target?.id && hasTravel(x, 'evade')))
        input.mode = input.mode === 'advantage' ? 'normal' : 'disadvantage';
      if (input.opportunityId && !opportunity)
        throw new RuleError('Atak okazyjny nie jest już dostępny.');
      const ranges = w.range.match(/\d+/g)?.map(Number) ?? [5],
        range =
          ranges.at(-1)! +
          (input.maneuver === 'Lunging Attack' ? 5 : 0) +
          (flurry && c.turnUses.fangs ? 10 : 0);
      if (
        !target ||
        !state.characters.some((c) => c.id === target.id) ||
        feetDistance(origin, opportunity?.from ?? target, state.scene.grid.size) > range + 0.01
      )
        throw new RuleError('Cel ataku jest poza zasięgiem.');
      if (input.maneuver === 'Feinting Attack' || input.maneuver === 'Lunging Attack') {
        if (input.maneuver === 'Feinting Attack') {
          if (feetDistance(origin, target, state.scene.grid.size) > 5.01)
            throw new RuleError('Zwód wymaga przeciwnika w zasięgu 5 stóp.');
          consumeAction(state, c, 'bonus');
        } else if (isRanged) throw new RuleError('Wymagana broń biała.');
        maneuverSide = maneuverDie(c, input.maneuver, die).sides;
      }
      const battleMagic =
        c.turnUses.battleMagic === 'ready' &&
        (domainPower(c, 'battleMagic') ||
          domainPower(c, 'warMagic') ||
          domainPower(c, 'greaterMagic')) &&
        !opportunity &&
        !option.ram &&
        !flurry &&
        !input.offhand &&
        !input.polearmBonus &&
        state.combat.actors.some((a) => a.id === c.id && a.bonus && !a.action);
      if (
        originId &&
        (flurry ||
          input.offhand ||
          input.polearmBonus ||
          commanded ||
          paidStrike ||
          option.ram ||
          choice.mode === 'dance' ||
          choice.mode === 'bonus')
      )
        throw new RuleError('Echo wymaga akcji Atak.');
      if (input.trample) {
        consumeAction(state, c, 'bonus');
        delete c.turnUses.trample;
      } else if (input.unleash) {
        const r = c.resources.find((r) => r.id === 'unleash-incarnation');
        if (
          !originId ||
          !melee ||
          opportunity ||
          state.combat.currentId !== c.id ||
          !state.combat.actors.some((a) => a.id === c.id && a.attackAction) ||
          c.turnUses.incarnation ||
          !domainPower(c, 'echoStrike') ||
          !r?.remaining ||
          state.combat.pendingMovement
        )
          throw new RuleError('Unleash Incarnation wymaga akcji Atak i echa w zasięgu wręcz.');
        consumeAction(state, c, 'free');
        r.remaining--;
        c.turnUses.incarnation = 'used';
        c.revision++;
      } else if (originId && !opportunity)
        consumeAction(state, c, 'weapon', undefined, weaponAttackBudget(c, w.pactWeapon));
      else if (paidStrike) {
        if (isIncapacitated(state, c.id)) throw new RuleError('Atak niedostępny.');
      } else if (commanded) {
        consumeAction(state, c, 'reaction');
        delete c.turnUses.commandDie;
      } else if (
        !opportunity &&
        !flurry &&
        !w.ranged &&
        !w.ammunition &&
        c.rage.active &&
        Number(c.domainTargets.frenzyStart) < state.combat.round &&
        domainPower(c, 'frenzy') &&
        state.combat.actors.some(
          (a) => a.id === c.id && a.bonus && !a.action && (!a.attackAction || a.attacks === 0),
        )
      ) {
        consumeAction(state, c, 'bonus');
      } else if (battleMagic) {
        consumeAction(state, c, 'bonus');
        delete c.turnUses.battleMagic;
      } else if (
        opportunity ||
        option.ram ||
        choice.mode === 'dance' ||
        choice.mode === 'bonus' ||
        flurry ||
        input.polearmBonus ||
        input.offhand ||
        !priest(state, c)
      )
        consumeAction(
          state,
          c,
          opportunity
            ? 'reaction'
            : option.ram
              ? 'action'
              : choice.mode === 'dance' || choice.mode === 'bonus'
                ? 'bonus'
                : flurry
                  ? 'flurry'
                  : input.polearmBonus || input.offhand
                    ? 'bonus'
                    : 'weapon',
          undefined,
          c.progression ? weaponAttackBudget(c, w.pactWeapon) : undefined,
        );
      if (
        option.ram &&
        state.characters.find((x) => x.id === target.id)?.creatureType === 'object'
      ) {
        const roll = d20(),
          bonus = 5 * choice.spend;
        combatLog(
          state,
          'Taran · test SIŁ przeciw obiektowi · ' + (roll + bonus),
          [c.id, target.id],
          { label: 'Taran', dice: [roll], result: roll + bonus, bonus, mode: 'normal' },
        );
        return;
      }
      if (choice.mode === 'line')
        lineStrike(
          state,
          c,
          target.id,
          held!.arsenal!.rules.find((p) => p.kind === 'line')!,
          die,
        );
      if (choice.mode === 'throw' || choice.mode === 'line' || choice.mode === 'blast') {
        const returns = held!.arsenal!.rules.find((p) => p.kind === choice.mode)?.returns;
        if (!returns) {
          held!.equipped = false;
          const original = c.weapons.find((x) => x.id === held!.id);
          if (original) original.equipped = false;
        }
        combatLog(
          state,
          w.name + (returns ? ' · wraca do dłoni' : ' · rzut, odzyskaj i wyposaż ponownie'),
          [c.id],
        );
        c.revision++;
      }
      if (
        !paidStrike &&
        !option.ram &&
        !['bonus', 'dance'].includes(choice.mode) &&
        !opportunity &&
        !input.polearmBonus &&
        !flurry &&
        !input.offhand
      ) {
        const actor = state.combat.actors.find((a) => a.id === c.id)!;
        if (actor) actor.attackWeapons = [...new Set([...(actor.attackWeapons ?? []), w.id])];
      }
      if (opportunity)
        state.combat.opportunities = state.combat.opportunities?.filter((o) => o.actorId !== c.id);
      for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
      if (
        c.rage.active &&
        target.ownerId !== c.ownerId &&
        (target.kind === 'creature' ||
          state.identities.some((p) => p.id === c.ownerId && p.role === 'dm'))
      )
        c.rage.attacked = true;
    }
    option.bonus -= defendSword(
      c,
      held,
      input.transfer,
      state.combat.active && state.combat.currentId === c.id,
    );
    const coat = coating(state, c, w.id, ammo?.id);
    const extras = new Map<string, NonNullable<ReturnType<typeof strikeBonus>>['dice']>();
    for (const e of state.combat.effects) {
      const rule = strikeBonus(e.tags);
      if (
        !rule ||
        (rule.mode === 'bearer'
          ? e.actorId !== c.id
          : e.actorId !== input.targetIds[0] || e.sourceId !== c.id)
      )
        continue;
      extras.set(rule.mode + ':' + e.label, {
        ...rule.dice,
        type: rule.dice.type === 'weapon' ? w.damage.type : rule.dice.type,
      });
    }
    const parts = [
      {
        ...w.damage,
        type: ammo?.ammo?.damageType ?? w.damage.type,
        minimum: hasEffect(state.combat, c.id, 'reduced') ? 1 : undefined,
        bonus:
          w.damage.bonus +
          option.bonus +
          coat +
          (input.powerAttack ? 10 : 0) -
          (hasEffect(state.combat, c.id, 'reduced') ? die(4) : 0) +
          (ammo?.ammo?.attackBonus ?? 0) +
          (input.offhand && !characterTags(c).includes('two-weapon-fighting')
            ? Math.min(0, modifier(abilityScore(c, weaponAbility(c, w))))
            : modifier(abilityScore(c, weaponAbility(c, w)))) +
          bonusTotal(c, 'damage', weaponTags(w)) +
          (weaponAbility(c, w) === 'str' && Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10
            ? rageBonus(c)
            : 0),
      },
      ...(form?.extra ? [form.extra] : []),
      ...(w.extraDamage ? [w.extraDamage] : []),
      ...(w.additionalDamage ?? []),
      ...(hasEffect(state.combat, c.id, 'enlarged')
        ? [{ count: 1, sides: '4' as const, bonus: 0, type: w.damage.type }]
        : []),

      ...(w.pactWeapon &&
      grantedInvocations(c).includes('Lifedrinker') &&
      (c.progression?.classes.find((cl) => cl.classId === 'warlock')?.level ?? 0) >= 12
        ? [
            {
              count: 0,
              sides: '6' as const,
              bonus: Math.max(1, modifier(abilityScore(c, 'cha'))),
              type: 'Nekrotyczne',
            },
          ]
        : []),
      ...extras.values(),
      ...(ammo?.ammo?.extraDamage ? [ammo.ammo.extraDamage] : []),
      ...(state.combat.effects.some(
        (e) => e.condition === 'hexed' && e.actorId === input.targetIds[0] && e.sourceId === c.id,
      )
        ? [{ count: 1, sides: '6' as const, bonus: 0, type: 'Nekrotyczne' }]
        : []),
    ];
    if (maneuverSide) parts.push({ count: 1, sides: maneuverSide, bonus: 0, type: w.damage.type });
    if (commanded && ['8', '10', '12'].includes(commanded))
      parts.push({
        count: 1,
        sides: commanded as '8' | '10' | '12',
        bonus: 0,
        type: w.damage.type,
      });
    if (option.ram) parts.splice(0, parts.length, w.damage);
    check(
      `Atak: ${w.name}`,
      option.ram
        ? option.ram.value
        : attackBonus(c, w) +
            option.bonus +
            coat -
            (input.powerAttack ? 5 : 0) +
            (ammo?.ammo?.attackBonus ?? 0) +
            (input.maneuver === 'Precision Attack'
              ? maneuverDie(c, input.maneuver, die).roll()
              : 0),
      `${weaponAbility(c, w).toUpperCase()} ${modifier(abilityScore(c, weaponAbility(c, w)))} + biegłość ${weaponProficient(c, w) ? bonus : 0} + broń ${w.attackBonus}`,
      {
        characterId: c.id,
        sourceId: w.id,
        strike:
          activeArsenal || ammo?.arsenal
            ? { ...choice, inactive: !activeArsenal, ammo: ammo?.arsenal?.rules }
            : undefined,
        pushFeet: option.ram ? choice.spend * 5 : undefined,
        maximizedParts:
          state.characters.some(
            (t) => t.id === input.targetIds[0] && t.creatureType === 'object',
          ) && maximizesObjects(c, w.id)
            ? Array.from(
                { length: 1 + Number(!!w.extraDamage) + (w.additionalDamage?.length ?? 0) },
                (_, i) => i,
              )
            : undefined,
        impacts: [form?.impact ?? weaponImpact, ammo?.impact].filter((v) => v !== undefined),
        attackTags: [
          ...new Set([
            ...(form?.trample ? ['trample'] : []),
            ...weaponTags(w),
            ...(!option.ram && (isRanged || (!melee && weaponTags(w).includes('thrown')))
              ? ['missile']
              : []),
            ...(input.opportunityId ? ['opportunity'] : []),
            ...(ammo?.tags ?? []),
          ]),
        ],
        sourceCreature: c.creatureType,
        sourceType: 'weapon',
        sneakAttack: input.sneakAttack,
        maneuver: input.maneuver,
        smiteSlot: input.smiteSlot,
        smitePact: input.smitePact,
        savageAttacker: input.savageAttacker,
        genieWrath: input.genieWrath,
        crusherDirection: input.crusherDirection,
        rangeDisadvantage:
          isRanged &&
          !option.mark &&
          planned &&
          !!state.scene.tokens.find(
            (t) =>
              t.id === input.targetIds[0] &&
              feetDistance(sourceToken!, t, state.scene.grid.size) >
                (w.range.match(/\d+/g)?.map(Number)[0] ?? 5) + 0.01,
          ) &&
          !c.progression?.feats.includes('sharpshooter'),
        ignoreCover: option.mark || (isRanged && !!c.progression?.feats.includes('sharpshooter')),
        melee,
        magical: !!coat || !!w.magical || !!ammo?.ammo?.magical,
        label: w.name,
        reactionOpen: true,
        parts,
        critical: false,
        resolved: false,
        resolution: 'attack',
        ...(planned
          ? {
              targets: input.targetIds.map((id) => ({ id, applied: false, checkId: null })),
              effect: 'damage' as const,
            }
          : {}),
      },
    );
  } else {
    const baseItem =
      input.slotSource === 'item'
        ? c.inventory.find((i) => i.id === input.itemId && itemActive(i))
        : undefined;
    if (baseItem?.protection?.point) throw new RuleError('Najpierw podnieś przedmiot.');
    const element = baseItem?.customTags?.find((t) => t.startsWith('command-'))?.slice(8);
    if (
      element &&
      input.key === 'dominate-monster' &&
      !state.characters.some(
        (x) =>
          x.id === input.targetIds[0] &&
          x.creatureType === 'elemental' &&
          x.ancestry.toLowerCase() === element,
      )
    )
      throw new RuleError('Wybierz żywiołaka odpowiedniego żywiołu.');
    const power = baseItem && powerItem(baseItem, input.key);
    const item =
      power && (power.grantedSpell === input.key || storedItemSpell(power, input.key))
        ? power
        : undefined;
    if (input.slotSource === 'item' && !item)
      throw new RuleError('Wyposaż przedmiot nadający to zaklęcie.');
    let spent = 0;
    const checkLastCharge = () => {
      if (!baseItem || !item?.charges || !spent || input.itemSlot) return;
      const pool = item.charges;
      if (item.forge?.scroll || (pool.empty === 'consume' && pool.remaining === 0)) {
        spendGear(c, baseItem);
        if (baseItem.quantity > 0) pool.remaining = pool.max;
        else baseItem.equipped = false;
        return;
      }
      if (
        baseItem &&
        !input.itemSlot &&
        (pool.destroyOnEmpty || pool.surge || pool.empty) &&
        item.charges.remaining === 0
      ) {
        const natural = die(20);
        entry(state, c, randomUUID(), `Ostatni ładunek: ${item.name}`, {
          kind: 'roll',
          roll: {
            label: `Zniszczenie: ${item.name}`,
            mode: 'normal',
            dice: [natural],
            bonus: 0,
            result: natural,
            formula: '1d20 · ostatni ładunek',
            groups: [{ label: 'Ostatni ładunek', sides: 20, dice: [natural], bonus: 0, sign: 1 }],
          },
        });
        if (natural === 20 && pool.surge) {
          const roll = rollExpression(pool.surge, die);
          pool.remaining = Math.min(pool.max, Math.max(0, roll.result));
          combatLog(state, item.name + ' · odzyskano ' + pool.remaining + ' ładunków.', [c.id]);
        }
        if (natural === 1 && pool.empty) {
          const w = c.weapons.find((w) => w.id === baseItem.id);
          if (w && pool.empty === 'mundane') {
            w.damage.bonus -= w.attackBonus;
            w.attackBonus = 0;
            w.magical = false;
          }
          Object.assign(baseItem, {
            charges: null,
            grantedSpell: '',
            extraPowers: undefined,
            forge: undefined,
            features: [],
            bonuses: [],
            requiresAttunement: false,
            attuned: false,
            magicItemId: undefined,
            chargeCasting: undefined,
            spellDC: null,
            tags: pool.empty === 'mundane' ? ['weapon'] : ['weapon', 'magic'],
          });
          combatLog(state, item.name + ' · utrata mocy.', [c.id]);
        } else if (natural === 1 && pool.destroyOnEmpty) {
          spendGear(c, baseItem, true);
          baseItem.equipped = false;
          const broken = c.weapons.find((w) => w.id === baseItem.id);
          if (broken) broken.equipped = false;
        }
      }
    };
    if (item && input.key === layHands) {
      const amount = input.healingPoints ?? 1,
        target = state.characters.find((t) => t.id === input.targetIds[0]);
      const origin = state.scene.tokens.find((t) => t.id === c.id),
        token = state.scene.tokens.find((t) => t.id === target?.id);
      if (
        !target ||
        input.targetIds.length !== 1 ||
        target.lifeState === 'dead' ||
        characterTags(target).some((t) => ['undead', 'construct'].includes(t)) ||
        (target.id !== c.id &&
          (!origin || !token || feetDistance(origin, token, state.scene.grid.size) > 5.01))
      )
        throw new RuleError('Wybierz żywy cel w zasięgu dotyku.');
      if (
        !item.charges ||
        item.charges.remaining < amount ||
        input.itemSlot ||
        input.ritual ||
        c.wildShape
      )
        throw new RuleError('Niedostępna pula Lay on Hands.');
      consumeAction(state, c, 'action');
      spent = amount;
      item.charges.remaining -= amount;
      checkLastCharge();
      c.revision++;
      receiveHealing(state, target, amount);
      combatLog(
        state,
        c.name +
          ' · ' +
          item.name +
          ' · Lay on Hands → ' +
          target.name +
          ' · wydano ' +
          amount +
          ' pkt.',
        [c.id, target.id],
      );
      return;
    }
    const stored = storedItemSpell(item, input.key);
    if (stored && (input.slotLevel !== stored.slotLevel || input.ritual))
      throw new RuleError('Czar z pierścienia ma zapisany krąg i nie jest rzucany jako rytuał.');
    const original = item
      ? (itemSpell(item, input.key) ??
        (!stored ? c.spells.find((s) => s.id === input.key) : undefined))
      : c.spells.find((s) => s.id === input.key);
    const spell = original ? structuredClone(original) : undefined;
    if (!spell) throw new RuleError('Nie ma takiego zaklęcia w spellbooku.');
    if (spell.relation && spell.relation !== 'all') {
      const valid = input.targetIds.filter((id) =>
        state.characters.some((v) => v.id === id && matches(state, c, v, spell.relation)),
      );
      if (valid.length !== input.targetIds.length && spell.targeting.kind !== 'area')
        throw new RuleError('Cel nie spełnia warunku sojuszu.');
      input.targetIds = valid;
    }
    if (['attack', 'save', 'pool'].includes(spell.kind))
      for (const id of input.targetIds) checkHostility(state, c.id, id);
    if (state.combat.active && spell.effectTags.includes('outside-combat'))
      throw new RuleError('Ten czar wymaga czasu poza walką.');
    for (const r of spell.steps ?? [])
      if (r.kind === 'cleanse' && r.choices?.length) {
        const choice = input.stepChoices ? input.stepChoices[r.id] : input.powerChoice;
        if (!choice) continue;
        if (![r.condition, ...r.choices].includes(choice as typeof r.condition))
          throw new RuleError('Nieprawidłowy stan.');
        r.condition = choice as typeof r.condition;
      }
    if (spell.effectTags.includes('energy-choice'))
      spell.effectTags = spell.effectTags.map((t) =>
        t === 'energy-choice' ? 'resist-' + input.energyType : t,
      );
    if (spell.effectTags.includes('spell-hero'))
      spell.effectTags = spell.effectTags.map((t) =>
        t === 'spell-hero'
          ? 'hero-temp-' + Math.max(0, modifier(abilityScore(c, spellCastingAbility(c, spell))))
          : t,
      );
    if (spell.alternativeCondition && input.powerChoice === spell.alternativeCondition)
      spell.condition = spell.alternativeCondition;
    const wish = !item && input.key === 'limited-wish';
    spell.id = castingKey(spell);
    const wild = (tag: string) =>
      state.combat.effects.find((e) => e.actorId === c.id && e.tags.includes(tag));
    if (spell.id === 'hunter-s-mark')
      spell.durationRounds = input.slotLevel >= 5 ? 14400 : input.slotLevel >= 3 ? 4800 : 600;
    if (
      sourceToken &&
      input.metamagic !== 'subtle' &&
      spell.components.includes('V') &&
      state.combat.concentrations.some(
        (k) =>
          k.tags?.includes('silence-zone') &&
          k.area &&
          areaContains(k.area, sourceToken, state.scene.grid.size),
      )
    )
      throw new RuleError('Cisza blokuje składniki werbalne.');
    if (wild('wild-silent') && spell.components.includes('V') && input.metamagic !== 'subtle')
      throw new RuleError('Wild Magic · nie możesz mówić.');
    if (wild('wild-quick') && spell.cost === 'action' && !wish) spell.cost = 'bonus';
    if (
      input.repelBeams.length &&
      !(usesBlastInvocations(spell) && grantedInvocations(c).includes('Repelling Blast'))
    )
      throw new RuleError('Repelling Blast nie jest dostępny.');
    if (
      input.hadarBeam !== -1 &&
      (!usesBlastInvocations(spell) ||
        !grantedInvocations(c).includes('Grasp of Hadar') ||
        !state.combat.active ||
        state.combat.currentId !== c.id ||
        c.turnUses.hadar ||
        input.repelBeams.includes(input.hadarBeam) ||
        input.hadarBeam >= targetCount(spell.targeting, spell.level, input.slotLevel, c.level))
    )
      throw new RuleError(
        'Grasp of Hadar wymaga jednego promienia bez odepchnięcia we własnej turze.',
      );
    if (usesBlastInvocations(spell)) {
      if (input.agonizing && grantedInvocations(c).includes('Agonizing Blast'))
        spell.dice.bonus += modifier(abilityScore(c, 'cha'));
      if (grantedInvocations(c).includes('Eldritch Spear')) spell.targeting.rangeFeet = 300;
    }
    const school = schoolKey(spell.school);
    if (
      school === 'divination' &&
      state.characters.some(
        (v) => input.targetIds.includes(v.id) && domainPower(v, 'telepathicVeil'),
      )
    )
      throw new RuleError('Osłona umysłu blokuje wieszczenie.');
    const sculpt =
      school === 'evocation' &&
      spell.kind === 'save' &&
      c.autoTraits.sculpt === 'on' &&
      !!domainPower(c, 'sculpt') &&
      input.metamagic !== 'careful';
    if (
      sculpt &&
      (input.protectedIds.length > 1 + input.slotLevel ||
        input.protectedIds.some((id) => id === c.id || !input.targetIds.includes(id)))
    )
      throw new RuleError('Sculpt Spells · wybierz inne cele w obszarze, do 1 + krąg.');
    if (
      school === 'enchantment' &&
      spell.level > 0 &&
      spell.targeting.kind === 'creatures' &&
      targetCount(spell.targeting, spell.level, input.slotLevel, c.level) === 1 &&
      c.autoTraits.splitSpell === 'on' &&
      domainPower(c, 'splitSpell') &&
      input.metamagic !== 'twinned'
    )
      spell.targeting.baseTargets = 2;
    const slotBefore = c.slots[input.slotLevel - 1]?.remaining;
    applySpellSniper(c, spell);
    if (spell.separateAttacks && input.targetIds.length === 1) {
      const n = targetCount(spell.targeting, spell.level, input.slotLevel, c.level);
      input.targetIds = Array(n).fill(input.targetIds[0]);
    }
    if (
      spell.separateAttacks &&
      input.targetIds.length !== targetCount(spell.targeting, spell.level, input.slotLevel, c.level)
    )
      throw new RuleError('Rozdziel wszystkie promienie zaklęcia między cele.');
    let curseItemId: string | undefined;
    if (item && spell.id === 'detect-magic') {
      spell.condition = 'itemEffect';
      spell.effectTags = ['detect-magic'];
    }
    if (spell.id === 'remove-curse') {
      if (!planned || input.targetIds.length !== 1 || spell.level !== 3)
        throw new RuleError('Wskaż jednego właściciela przeklętego przedmiotu.');
      const victim = state.characters.find((t) => t.id === input.targetIds[0]);
      const cursed = victim?.inventory.filter((i) => i.curse && itemActive(i)) ?? [];
      const selected = input.curseItemId
        ? cursed.find((i) => i.id === input.curseItemId)
        : cursed.length === 1
          ? cursed[0]
          : undefined;
      if (
        !selected &&
        !state.combat.effects.some(
          (e) => e.actorId === victim?.id && e.tags.includes('domain-thrall'),
        )
      )
        throw new RuleError(
          cursed.length
            ? 'Wybierz jeden przeklęty przedmiot.'
            : 'Cel nie jest związany z przeklętym przedmiotem.',
        );
      curseItemId = selected?.id ?? 'thrall';
    }
    if (spell.id === 'mage-armor') {
      spell.condition = 'mageArmor';
      spell.durationRounds = 4800;
      spell.effectTags = ['mage-armor'];
    }
    if (spell.id === 'enlarge-reduce' || spell.effectTags.includes('enlarge-reduce')) {
      spell.condition = input.sizeMode === 'reduce' ? 'reduced' : 'enlarged';
      if ((input.willing ?? true) || input.targetIds.every((id) => id === c.id))
        spell.kind = 'utility';
    }
    if (
      spell.condition === 'mageArmor' &&
      input.targetIds.some((id) => {
        const t = state.characters.find((t) => t.id === id);
        return t?.armor.category && t.armor.category !== 'none';
      })
    )
      throw new RuleError('Mage Armor wymaga celu bez pancerza.');
    if (spell.id === 'find-familiar' && state.combat.active)
      throw new RuleError('Find Familiar trwa godzinę (rytuał: 70 minut). Rzuć je poza walką.');
    if (c.domainTargets.blockedSpell === spell.id)
      throw new RuleError('Czar przejęty przez Spell Thief.');
    if (
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('domain-quiet')) &&
      spell.components?.toString().includes('V')
    )
      throw new RuleError('Cisza blokuje składniki werbalne.');
    state.combat.effects = state.combat.effects.filter(
      (e) => e.actorId !== c.id || !e.tags.includes('domain-cloakShadow'),
    );
    if (['attack', 'save'].includes(spell.kind)) delete c.domainTargets.tranquil;
    if (c.rage.active) throw new RuleError('W czasie Rage nie można rzucać zaklęć.');
    if (
      c.wildShape &&
      (c.wildShape.itemSource?.startsWith('poly:') ||
        (c.progression?.classes.find((cl) => cl.classId === 'druid')?.level ?? 0) < 18)
    )
      throw new RuleError(
        'W tej formie Wild Shape nie możesz rzucać zaklęć przed Beast Spells (18).',
      );
    const invocation = input.slotSource === 'invocation' ? invocationFor(c, spell.id) : null;
    const ancestry = input.slotSource === 'ancestry' ? ancestryCasting(c, spell.id) : undefined;
    if (
      input.slotSource === 'ancestry' &&
      (!ancestry || input.slotLevel !== ancestry.level || input.ritual)
    )
      throw new RuleError('Pochodzenie nie pozwala rzucić tego czaru na tym kręgu.');
    if (ancestry) spell.castingAbility = ancestry.ability;
    if (
      input.slotSource === 'invocation' &&
      (!invocation || input.slotLevel !== spell.level || input.ritual)
    )
      throw new RuleError('Ta inwokacja nie nadaje takiego czaru na tym kręgu.');
    if (invocation?.[3]) {
      spell.materials = [];
      spell.components = spell.components.replace(/M.*$/, '');
    }
    if (invocation && spell.id === 'mage-armor' && input.targetIds.some((id) => id !== c.id))
      throw new RuleError('Armor of Shadows działa tylko na rzucającego.');
    if (spell.id === 'tiny-hut' && state.combat.active)
      throw new RuleError(
        'Tiny Hut wymaga minuty rzucania (rytuał: dodatkowe 10 minut). Rzuć je poza walką.',
      );
    if (spell.steps)
      spell.steps = spell.steps
        .filter((r) => r.kind !== 'move' || !r.optionalMove || input.thornPull)
        .map((r) => lockScale(r, spell.level, input.slotLevel, c.level));
    const castDC = stored?.saveDC ?? item?.spellDC ?? spellDC(c, spell);
    if (spell.cost !== 'reaction') {
      for (const e of state.chat) if (e.action) e.action.reactionOpen = false;
    }
    if (input.metamagic !== 'none') {
      const pool = c.resources.find((r) => r.id === 'sorcery-points'),
        name = metamagicNames[input.metamagic],
        cost = metamagicCost(input.metamagic, input.slotLevel);
      if (input.ritual || item || !pool?.selections.includes(name) || pool.remaining < cost)
        throw new RuleError('Metamagia nie jest dostępna lub brakuje Sorcery Points.');
      if (input.metamagic === 'twinned') {
        if (!canTwin(c, spell, input.slotLevel))
          throw new RuleError('Tego zaklęcia na tym kręgu nie można użyć z Twinned Spell.');
        if (input.targetIds.length !== 2 || new Set(input.targetIds).size !== 2)
          throw new RuleError('Twinned Spell wymaga dwóch różnych celów.');
        spell.targeting.baseTargets = 2;
      }
      if (input.metamagic === 'quickened') {
        if (spell.cost !== 'action')
          throw new RuleError('Quickened Spell wymaga zaklęcia za akcję.');
        spell.cost = 'bonus';
      }
      if (input.metamagic === 'distant') {
        if (/^touch|^dotyk/i.test(spell.range)) spell.targeting.rangeFeet = 30;
        else if (spell.targeting.rangeFeet >= 5 && spell.targeting.kind !== 'self')
          spell.targeting.rangeFeet *= 2;
        else throw new RuleError('Distant Spell wymaga zasięgu co najmniej 5 stóp albo dotyku.');
      }
      if (input.metamagic === 'extended') {
        if (spell.durationRounds < 10)
          throw new RuleError('Extended Spell wymaga czasu trwania co najmniej minuty.');
        spell.durationRounds = Math.min(14400, spell.durationRounds * 2);
        spell.duration = `Extended · ${spell.durationRounds / 10} min`;
      }
      if (['careful', 'heightened'].includes(input.metamagic) && spell.kind !== 'save')
        throw new RuleError('Ta metamagia wymaga zaklęcia z rzutem obronnym.');
      if (
        input.metamagic === 'careful' &&
        (input.protectedIds.length > Math.max(1, modifier(abilityScore(c, 'cha'))) ||
          input.protectedIds.some((id) => !input.targetIds.includes(id)))
      )
        throw new RuleError('Careful Spell: wybierz do CHA chronionych celów zaklęcia.');
      if (input.metamagic !== 'empowered') pool.remaining -= cost;
    }
    if (
      input.ritual &&
      (!spell.ritual ||
        c.ritualCasting === 'none' ||
        (c.ritualCasting === 'prepared' && !spell.prepared))
    )
      throw new RuleError('Ta postać nie może rzucić tego zaklęcia jako rytuału.');
    if (input.ritual && state.combat.active)
      throw new RuleError('Rytuał wymaga dodatkowych 10 minut — użyj go poza walką.');
    if (input.ritual && input.slotLevel !== spell.level)
      throw new RuleError('Rytuału nie można rzucić na wyższym kręgu.');
    if (!spell.prepared && spell.level > 0 && !input.ritual && !item)
      throw new RuleError('Zaklęcie nie jest oznaczone jako dostępne / przygotowane.');
    const materials = item
      ? { possible: true, missing: [], uses: [] }
      : materialsFor(c, spell, input.slotLevel);
    if (!materials.possible)
      throw new RuleError(`Brak składników: ${materials.missing.join('; ')}`);
    if (input.deliveryId && input.metamagic === 'distant')
      throw new RuleError(
        'Distant zmienia zasięg dotykowy na 30 stóp; dostarcz czar bez familiara.',
      );
    const copyOrigin = illusionOrigin(state, c.id, input.deliveryId);
    if (input.deliveryId && !copyOrigin) {
      const pet = state.characters.find((p) => p.id === input.deliveryId),
        a = state.scene.tokens.find((t) => t.id === c.id),
        b = state.scene.tokens.find((t) => t.id === pet?.id);
      if (
        !pet?.familiar ||
        pet.familiar.parentId !== c.id ||
        pet.familiar.dismissed ||
        !pet.hp.current ||
        !a ||
        !b ||
        feetDistance(a, b, state.scene.grid.size) > 100.01 ||
        !/^touch|^dotyk/i.test(spell.range)
      )
        throw new RuleError('Dostarczenie wymaga familiara do 100 stóp i zaklęcia dotykowego.');
      consumeAction(state, pet, 'reaction');
    }
    if (input.igniteCell) {
      if (
        !planned ||
        !input.point ||
        input.targetIds.length ||
        !canIgnite(spell) ||
        input.metamagic === 'twinned'
      )
        throw new RuleError('Wskaż palne pole dla pojedynczego ataku ogniem.');
      spell.targeting = cellTarget(spell);
      spell.kind = 'utility';
      spell.condition = null;
      spell.steps = [];
    }
    const utility = spell.effectTags.includes('power-' + spell.id);
    if (utility && !planned) throw new RuleError('Wybierz moc w panelu celowania.');
    const zone = utility && spell.targeting.kind === 'area';
    if (zone) input.targetIds = [];
    if (utility && spell.id === 'plane-shift' && !input.targetIds.includes(c.id))
      input.targetIds.push(c.id);
    const barrier = input.wallId
      ? state.combat.concentrations.find(
          (k) => k.id === input.wallId && k.spellId === 'wall-of-force',
        )
      : undefined;
    if (input.wallId) {
      const from = state.scene.tokens.find((t) => t.id === c.id),
        a = barrier?.area;
      if (
        !a ||
        !from ||
        !planned ||
        input.targetIds.length ||
        !spell.effectTags.includes('break-force') ||
        spell.targeting.kind === 'area' ||
        input.metamagic === 'twinned'
      )
        throw new RuleError('Nieprawidłowa ściana mocy.');
      const dx = Math.cos(a.angle),
        dy = Math.sin(a.angle),
        d = Math.max(
          0,
          Math.min(
            (a.sizeFeet * state.scene.grid.size) / 5,
            (from.x - a.x) * dx + (from.y - a.y) * dy,
          ),
        );
      const end = { x: a.x + d * dx, y: a.y + d * dy, altitude: Math.min(10, from.altitude ?? 0) };
      if (
        feetDistance(from, end, state.scene.grid.size) > spell.targeting.rangeFeet + 0.01 ||
        crossesWall(
          {
            ...state,
            combat: {
              ...state.combat,
              concentrations: state.combat.concentrations.filter((k) => k !== barrier),
            },
          },
          from,
          end,
        )
      )
        throw new RuleError('Nieosiągalna ściana mocy.');
    }
    const area =
      !barrier && planned && spell.id !== 'animate-dead'
        ? spellTargets(
            state,
            person,
            c,
            spell,
            input.slotLevel,
            input.targetIds,
            input.point,
            input.angle,
            input.deliveryId,
          )
        : null;
    if (
      input.igniteCell &&
      area &&
      state.scene.tokens.some(
        (p) =>
          Math.floor((p.x - state.scene.grid.offsetX) / state.scene.grid.size) ===
            Math.floor((area.x - state.scene.grid.offsetX) / state.scene.grid.size) &&
          Math.floor((p.y - state.scene.grid.offsetY) / state.scene.grid.size) ===
            Math.floor((area.y - state.scene.grid.offsetY) / state.scene.grid.size) &&
          (p.altitude ?? 0) < 5 &&
          p.visible,
      )
    )
      throw new RuleError('Pole zajęte. Wskaż pustą kratkę lub zaatakuj istotę.');
    if (input.igniteCell && (!area || !burnableAt(state, area)))
      throw new RuleError('Na wybranym polu nie ma palnej strefy.');
    const support =
      area &&
      spell.targeting.support &&
      area.shape === 'cube' &&
      spell.concentration &&
      spell.targeting.persistent
        ? supportFor(state, area, input.support ?? spell.targeting.support)
        : undefined;
    if (area && support) {
      if (support === 'surface') area.heightFeet = 5;
      else area.heightFeet ??= area.sizeFeet;
      if (support === 'none') spell.durationRounds = 1;
      combatLog(state, spell.name + ' · ' + supports[support], [c.id]);
    }
    const originToken =
      copyOrigin ?? state.scene.tokens.find((t) => t.id === (input.deliveryId || c.id));
    if (originToken) {
      if (area && crossesWall(state, originToken, area, false, !!support))
        throw new RuleError('Ściana mocy blokuje czar.');
      input.targetIds = input.targetIds.filter((id) => {
        const t = state.scene.tokens.find((t) => t.id === id);
        if (!t) return true;
        if (
          shotBlocked(state, originToken, t) ||
          crossesWall(state, originToken, t, false, !!support) ||
          globeBlocks(state, originToken, t, spell.level)
        ) {
          if (!area) throw new RuleError('Bariera blokuje czar.');
          return false;
        }
        return true;
      });
    }
    if (spell.effectTags.includes('living-only') || spell.effectTags.includes('humanoid-only')) {
      const valid = input.targetIds.filter((id) =>
        state.characters.some(
          (v) =>
            v.id === id &&
            (!spell.effectTags.includes('living-only') ||
              !['undead', 'construct', 'object'].includes(v.creatureType)) &&
            (!spell.effectTags.includes('humanoid-only') || v.creatureType === 'humanoid'),
        ),
      );
      if (!area && valid.length !== input.targetIds.length)
        throw new RuleError('Niedozwolony typ celu.');
      input.targetIds = valid;
    }
    if (zone) input.targetIds = [c.id];
    const selected = state.characters.find((t) => t.id === input.targetIds[0]);
    if (selected?.creatureType === 'object' && spell.effectTags.includes('break-object')) {
      if (input.targetIds.length !== 1) throw new RuleError('Wskaż jeden obiekt.');
      if (
        selected.features.some(
          (f) => f.enabled && f.tags?.some((t) => ['magic', 'magical'].includes(t)),
        )
      )
        throw new RuleError('Magiczny obiekt jest chroniony.');
    }
    if (utility && spell.id === 'mage-hand' && selected) {
      const locks = state.combat.effects.filter((e) => e.actorId === selected.id);
      if (
        locks.some((e) => e.tags.includes('power-arcane-lock') && e.sourceId !== c.id) &&
        !locks.some((e) => e.tags.includes('power-knock'))
      )
        throw new RuleError('Obiekt zamknięty magicznie.');
    }
    if (utility && objectSpells.includes(spell.id) && selected?.creatureType !== 'object')
      throw new RuleError('Wskaż obiekt na mapie.');
    if (
      utility &&
      spell.id === 'awaken' &&
      (!selected ||
        !['plant', 'beast'].includes(selected.creatureType) ||
        abilityScore(selected, 'int') > 3)
    )
      throw new RuleError('Wskaż bestię lub roślinę z INT do 3.');
    const profile = stored ? undefined : item?.forge;
    if (profile?.target) {
      const allowed = (t: Character) => {
        switch (profile.target) {
          case 'self':
            return t.id === c.id;
          case 'object':
            return t.creatureType === 'object';
          case 'humanoid':
            return t.creatureType === 'humanoid';
          case 'beast':
            return t.creatureType === 'beast';
          case 'aquatic':
            return (
              t.creatureType === 'beast' &&
              (characterTags(t).some((tag) => ['swim', 'aquatic', 'pływanie'].includes(tag)) ||
                !!beastForms.find((f) => f.id === t.wildShape?.formId)?.swim)
            );
          case 'simple-beast':
            return t.creatureType === 'beast' && abilityScore(t, 'int') <= 3;
        }
      };
      if (spell.targeting.kind === 'area')
        input.targetIds = input.targetIds.filter((id) =>
          state.characters.some((t) => t.id === id && allowed(t)),
        );
      else if (
        !input.targetIds.length ||
        input.targetIds.some((id) => !state.characters.some((t) => t.id === id && allowed(t)))
      )
        throw new RuleError('Cel nie spełnia warunku mocy: ' + profile.target);
    }
    if (
      item &&
      spell.id === 'hold-monster' &&
      input.targetIds.some((id) =>
        state.characters.some((t) => t.id === id && t.creatureType === 'undead'),
      )
    )
      throw new RuleError('Hold Monster nie działa na nieumarłych.');
    if (spell.id === 'wave-of-terror' && profile?.tool)
      input.targetIds = input.targetIds.filter((id) => !hasEffect(state.combat, id, 'deafened'));
    if (item && spell.id === 'polymorph') {
      const form = beastForms.find((f) => f.id === input.powerChoice);
      if (
        !selected ||
        !form ||
        !selected.hp.current ||
        form.cr > selected.level ||
        selected.wildShape
      )
        throw new RuleError('Wybierz prawidłowy cel i formę bestii.');
      spell.effectTags.push('form-' + form.id);
      if (input.willing || selected.id === c.id) spell.kind = 'utility';
    }
    if (
      profile?.requiresFocus &&
      !state.combat.concentrations.some(
        (e) => e.actorId === c.id && e.spellId === profile.requiresFocus,
      )
    )
      throw new RuleError('Wymagana koncentracja: ' + profile.requiresFocus);
    if (
      profile?.tool &&
      !c.proficiencies.tools.some(
        (v) =>
          v.toLowerCase() === profile.tool!.toLowerCase() ||
          (profile.tool === 'Instrumenty dęte' &&
            /flute|pipes|horn|flet|róg|dud(y|a)|wind instruments|piszczałk/i.test(v)),
      )
    )
      throw new RuleError('Wymagana biegłość: ' + profile.tool);
    if (profile?.scroll) {
      const classes = spellLists.find((v) => v.id === spell.id)?.classes ?? [];
      if (
        input.itemSlot ||
        !classes.some(
          (cls) =>
            c.progression?.classes.some((v) => v.classId === cls) ||
            c.className.toLowerCase().includes(cls),
        )
      )
        throw new RuleError('Czaru ze zwoju nie ma na liście twojej klasy.');
    }
    if (item && !zone && spell.targeting.kind === 'area' && spell.targeting.origin === 'caster')
      input.targetIds = input.targetIds.filter((id) => id !== c.id);
    if (item && input.ritual) throw new RuleError('Przedmiot nie pozwala na rytuał.');
    if (wish) {
      const r = c.resources.find((r) => r.id === 'wish');
      if (
        !domainPower(c, 'wish') ||
        !r?.remaining ||
        c.arcana.wish ||
        input.ritual ||
        spell.level > 6 ||
        input.slotLevel !== spell.level ||
        spell.cost !== 'action'
      )
        throw new RuleError('Niedostępne życzenie.');
      r.remaining--;
      c.arcana.wish = die(4);
      c.spells = c.spells.filter((v) => v.id !== 'limited-wish');
      combatLog(state, 'Limited Wish · odnowa po ' + c.arcana.wish + ' długich odpoczynkach', [
        c.id,
      ]);
    } else if (item && input.itemSlot) {
      if (
        !item.forge?.slot ||
        stored ||
        !spell.level ||
        input.slotLevel !== (item.forge.castLevel ?? spell.level) ||
        input.slotLevel < spell.level ||
        !c.slots[input.slotLevel - 1]?.remaining
      )
        throw new RuleError('Niedostępny slot dla przedmiotu.');
      c.slots[input.slotLevel - 1].remaining--;
    } else if (item) {
      if (stored)
        item.spellStoring!.spells = item.spellStoring!.spells.filter((s) => s.id !== stored.id);
      else {
        const cost = itemChargeCost(item, spell, input.slotLevel);
        if (
          !item.charges ||
          cost < 0 ||
          !Number.isFinite(cost) ||
          cost > item.charges.max ||
          (item.charges.remaining < cost && !item.charges.risk)
        )
          throw new RuleError('Brak ładunków albo niedostępny krąg czaru przedmiotu.');
        if (cost > item.charges.remaining && item.charges.risk && baseItem) {
          const pool = item.charges;
          pool.overdraws = (pool.overdraws ?? 0) + 1;
          const chance = Math.min(100, pool.overdraws * item.charges.risk),
            roll = die(100);
          if (roll <= chance) {
            consumeAction(state, c, spell.cost, spell);
            spendGear(c, baseItem, true);
            c.revision++;
            entry(
              state,
              c,
              input.requestId,
              item.name +
                ' · przeciążenie ' +
                roll +
                ' ≤ ' +
                chance +
                '%. Przedmiot zniszczony, moc nie działa.',
            );
            return;
          }
          combatLog(state, item.name + ' · przeciążenie ' + roll + ' > ' + chance + '%.', [c.id]);
          pool.remaining = 0;
        } else {
          spent = cost;
          item.charges.remaining -= cost;
        }
      }
    } else if (invocation) {
      // At-will invocation: no slot is spent. Normal action and concentration still apply.
    } else if (ancestry) {
      if (ancestry.daily) {
        const pool = c.resources.find((r) => r.id === `ancestry:${ancestry.id}`);
        if (!pool?.remaining)
          throw new RuleError('Zaklęcie pochodzenia wykorzystane do long rest.');
        pool.remaining--;
      }
    } else if (input.energyId) {
      const rod = wards(c, 'energy').find((i) => i.id === input.energyId);
      if (
        input.slotSource !== 'spellcasting' ||
        !rod ||
        !energyAvailable(c, rod, input.slotLevel) ||
        input.slotLevel < spell.level ||
        input.ritual ||
        !spell.level
      )
        throw new RuleError('Za mało energii lub niewłaściwy krąg.');
      rod.protection!.left -= input.slotLevel;
      if (rod.protection!.total === rod.ward!.max && !rod.protection!.left) {
        rod.attuned = rod.requiresAttunement = false;
        rod.magicItemId = undefined;
        rod.ward = undefined;
        rod.tier = 'common';
        rod.features = [];
        rod.bonuses = [];
        rod.tags = ['spent'];
        rod.description = 'Wyczerpane berło bez magii.';
        combatLog(state, rod.name + ' · wyczerpano całą energię i zdolność absorpcji', [c.id]);
      }
      c.revision++;
    } else if (input.slotSource === 'pact') {
      if (
        input.ritual ||
        spell.level === 0 ||
        c.pactSlots.level !== input.slotLevel ||
        input.slotLevel < spell.level ||
        !c.pactSlots.remaining
      )
        throw new RuleError('Brak odpowiedniego slotu Pact Magic.');
      c.pactSlots.remaining--;
    } else if (
      spell.level === 1 &&
      spell.prepared &&
      input.slotLevel === 1 &&
      !input.ritual &&
      invocationAura(state, c.id) &&
      c.progression?.classes.some((x) => ['cleric', 'druid'].includes(x.classId))
    ) {
      combatLog(state, c.name + ' · aura światła zachowuje slot 1. kręgu', [c.id]);
    } else if (spell.level > 0 && !input.ritual) {
      if (input.slotLevel < spell.level || !c.slots[input.slotLevel - 1]?.remaining)
        throw new RuleError('Brak odpowiedniego slotu zaklęcia.');
      c.slots[input.slotLevel - 1].remaining--;
    } else if (spell.level === 0 && input.slotLevel !== 0)
      throw new RuleError('Cantrip nie korzysta ze slotu.');
    if (!input.ritual) {
      const quick =
        spell.cost === 'action' &&
        !item &&
        tagged(state, c, 'elder') &&
        (spell.castingClass === 'paladin' ||
          (!spell.castingClass &&
            c.progression?.classes.length === 1 &&
            classLevel(c, 'paladin'))) &&
        state.combat.actors.some((a) => a.id === c.id && a.bonus && !a.incompatibleSpell);
      consumeAction(state, c, quick ? 'bonus' : spell.cost, spell);
    }
    schoolCast(
      state,
      c,
      school,
      input.slotLevel,
      !!slotBefore && slotBefore > c.slots[input.slotLevel - 1].remaining,
    );
    checkLastCharge();
    if (
      profile?.scroll &&
      input.slotLevel > Math.max(c.pactSlots.level, ...c.slots.map((v, i) => (v.max ? i + 1 : 0)))
    ) {
      const result = d20() + modifier(abilityScore(c, spellCastingAbility(c, spell)));
      combatLog(state, 'Zwój · test ' + result + ' przeciw ST ' + (10 + input.slotLevel), [c.id]);
      if (result < 10 + input.slotLevel) {
        c.revision++;
        entry(state, c, input.requestId, 'Nieudany odczyt. Zwój zużyty.');
        return;
      }
    }
    if (spell.id === 'dispel-magic' && selected) {
      const ended = new Set<string>();
      const effects = state.combat.effects.filter(
        (e) => e.actorId === selected.id && e.tags.includes('spell-effect'),
      );
      const sources = new Map(effects.map((e) => [e.concentrationId ?? e.id, e]));
      for (const [id, e] of sources) {
        const level = Number(e.tags.find((t) => t.startsWith('circle-'))?.slice(7) ?? 1);
        const result =
          level <= input.slotLevel
            ? Infinity
            : d20() +
              modifier(abilityScore(c, spellCastingAbility(c, spell))) +
              (domainPower(c, 'improvedAbj') ? proficiency(c) : 0);
        if (result >= 10 + level) {
          ended.add(id);
          if (e.concentrationId && e.sourceId) endConcentration(state, e.sourceId, 'Dispel Magic');
        }
      }
      state.combat.effects = state.combat.effects.filter(
        (e) => !ended.has(e.concentrationId ?? e.id),
      );
      c.revision++;
      entry(state, c, input.requestId, 'Dispel Magic · zakończone efekty: ' + ended.size);
      return;
    }
    if (item && spell.id === 'restore-slot') {
      const cap = profile?.maxLevel ?? 3;
      const pact = input.powerChoice === 'pact';
      const level = pact
        ? c.pactSlots.level
        : Number(input.powerChoice) ||
          c.slots.reduce((a, v, i) => (v.remaining < v.max ? i + 1 : a), 0);
      const source = pact ? c.pactSlots : c.slots[level - 1];
      if (!source || source.remaining >= source.max || !level)
        throw new RuleError('Wybierz zużyty slot.');
      const to = Math.min(level, cap),
        dest = pact && level <= cap ? source : c.slots[to - 1];
      if (!dest || dest.remaining >= dest.max)
        throw new RuleError('Brak wolnego miejsca na odzyskany slot tego kręgu.');
      dest.remaining++;
      c.revision++;
      entry(state, c, input.requestId, item.name + ' · odzyskano slot kręgu ' + to);
      return;
    }
    if (
      (item && spell.id.endsWith('-restoration')) ||
      (spell.id === 'lesser-restoration' &&
        state.combat.effects.some(
          (e) => e.actorId === selected?.id && e.tags.includes('acid-touch'),
        ))
    ) {
      const types =
        spell.id === 'lesser-restoration'
          ? ['blinded', 'deafened', 'paralyzed', 'poisoned']
          : ['charmed', 'petrified'];
      const effect = state.combat.effects.find(
        (e) =>
          e.actorId === selected?.id &&
          (types.includes(e.condition) ||
            (spell.id === 'lesser-restoration' &&
              (e.dose?.kind === 'choke' || e.tags.includes('acid-touch')))) &&
          (!input.powerChoice || input.powerChoice === e.id),
      );
      if (!effect) throw new RuleError('Wybierz cel z pasującym stanem.');
      state.combat.effects = state.combat.effects.filter((e) => e.id !== effect.id);
      c.revision++;
      entry(
        state,
        c,
        input.requestId,
        (item?.name ?? spell.name) + ' · usunięto ' + effect.label + ' · ' + selected?.name,
      );
      return;
    }
    for (const use of materials.uses)
      if (use.consumed) c.inventory.find((i) => i.id === use.itemId)!.quantity -= use.quantity;
    if (barrier) {
      endConcentration(state, barrier.actorId, 'rozpad bariery');
      entry(state, c, input.requestId, spell.name + ' · zniszczono ' + barrier.label);
      c.revision++;
      return;
    }
    if (
      selected?.creatureType === 'object' &&
      spell.effectTags.includes('break-object') &&
      spell.targeting.kind !== 'area' &&
      input.targetIds.length === 1
    ) {
      if (['huge', 'gargantuan'].includes(selected.size)) {
        const tok = state.scene.tokens.find((t) => t.id === selected.id)!;
        const n = selected.size === 'huge' ? 3 : 4,
          span = Math.min(
            n,
            Number(spell.effectTags.find((t) => t.startsWith('cut-size-'))?.slice(9)) || 2,
          ),
          cut = input.cut ?? { x: 0, y: 0, z: 0 };
        if (Math.max(cut.x, cut.y, cut.z) + span > n) throw new RuleError('Wycięcie poza bryłą.');
        tok.cuts ??= [];
        if (
          tok.cuts.some((h) => h.x === cut.x && h.y === cut.y && h.z === cut.z && h.span === span)
        )
          throw new RuleError('To miejsce jest już puste.');
        tok.cuts.push({ ...cut, span });
        tok.footprint = n;
        tok.revision++;
        selected.objectOpen = false;
        if (
          Array.from({ length: n ** 3 }, (_, i) =>
            cutout(tok.cuts!, i % n, Math.floor(i / n) % n, Math.floor(i / n / n)),
          ).every(Boolean)
        ) {
          selected.remains = 'dust';
          selected.lifeState = 'dead';
          selected.hp.current = 0;
          tok.visible = false;
        }
        selected.notes = (selected.notes + '\nUbytek ' + span * 5 + ' stóp · ' + spell.name).slice(
          0,
          3000,
        );
      } else {
        selected.hp.current = 0;
        selected.lifeState = 'dead';
        selected.remains = 'dust';
        const tok = state.scene.tokens.find((t) => t.id === selected.id);
        if (tok) {
          tok.visible = false;
          tok.revision++;
        }
        endConcentration(state, selected.id);
      }
      selected.revision++;
      c.revision++;
      entry(
        state,
        c,
        input.requestId,
        spell.name +
          ' · ' +
          selected.name +
          (selected.remains ? ' · rozpad' : ' · wycięcie w obiekcie'),
      );
      return;
    }
    const sharing = armed(c, 'sharePet'),
      petTarget = companion(state, c);
    if (
      sharing &&
      petTarget &&
      planned &&
      !item &&
      !area &&
      input.targetIds.length === 1 &&
      input.targetIds[0] === c.id &&
      petTarget.hp.current &&
      !petTarget.plane &&
      domainDistance(state, c.id, petTarget.id) <= sharing.range + 0.01 &&
      (spell.kind === 'healing' || spell.condition)
    ) {
      input.targetIds.push(petTarget.id);
      combatLog(state, c.name + ' · Share Spells → ' + petTarget.name, [c.id, petTarget.id]);
    }
    let concentrationId: string | null = null;
    if (spell.concentration) {
      endConcentration(state, c.id, 'zastąpiona nowym zaklęciem');
      c.concentration = spell.name;
      concentrationId = randomUUID();
      state.combat.concentrations.push({
        id: concentrationId,
        actorId: c.id,
        label: spell.name,
        spellId: spell.id,
        durationText: spell.duration,
        steps: spell.steps,
        spellDC: castDC,
        moveZoneFeet: spell.moveZoneFeet,
        driftFeet: spell.driftFeet,
        driftRound: state.combat.round,
        autoAnchored:
          (support === 'anchored' && (input.support ?? spell.targeting.support) === 'auto') ||
          undefined,
        relation: spell.relation,
        tags:
          spell.id === 'ensnaring-strike'
            ? ['dc-' + castDC, 'dice-' + input.slotLevel]
            : school === 'illusion' && input.slotLevel > 0
              ? [...spell.effectTags, 'illusion-spell']
              : school === 'conjuration'
                ? [
                    ...spell.effectTags,
                    'focused-conjuration',
                    ...(utility ? ['barrier-' + input.slotLevel, 'dc-' + castDC] : []),
                  ]
                : utility
                  ? [...spell.effectTags, 'barrier-' + input.slotLevel, 'dc-' + castDC]
                  : spell.effectTags,
        targetIds: input.targetIds,
        area: spell.targeting.persistent ? area : null,
        expiresRound: spell.durationRounds ? state.combat.round + spell.durationRounds : null,
      });
    }
    if (area && spell.targeting.persistent && !spell.concentration)
      state.combat.zones.push({
        id: input.requestId,
        actorId: c.id,
        label:
          spell.id === 'speak-with-plants'
            ? (choices[spell.id][Number(input.powerChoice)] ?? spell.name)
            : spell.name,
        spellId: spell.id,
        steps: spell.steps,
        spellDC: castDC,
        relation: spell.relation,
        slipDC:
          Number(spell.effectTags.find((t) => /^slip-([1-9]|[12][0-9]|30)$/.test(t))?.slice(5)) ||
          undefined,
        ground: spell.effectTags.find((tag) => tag.startsWith('terrain-')),
        untilEnd: spell.effectTags.includes('until-turn-end'),
        area,
        expiresRound: spell.durationRounds ? state.combat.round + spell.durationRounds : null,
      });
    c.revision++;
    if (spell.id === 'animate-dead') {
      animateDead(
        state,
        c,
        input.targetIds,
        input.undeadForm,
        input.fictionalCorpse,
        input.slotLevel,
        input.undeadRenew,
      );
      entry(
        state,
        c,
        input.requestId,
        `Animate Dead · krąg ${input.slotLevel} · ${input.undeadRenew ? 'odnowiono kontrolę' : 'ożywiono'} · liczba celów ${input.fictionalCorpse ? 1 : input.targetIds.length} · 24 h.`,
      );
      return;
    }
    if (spell.id === 'false-life') {
      const dice = die(4),
        amount = dice + 4 + 5 * Math.max(0, input.slotLevel - 1);
      if (amount > c.hp.temp) {
        delete c.hp.tempSource;
        c.hp.temp = amount;
      }
      c.revision++;
      entry(state, c, input.requestId, `False Life · ${amount} tymczasowych HP`, {
        kind: 'roll',
        roll: {
          label: 'False Life',
          mode: 'normal',
          dice: [dice],
          bonus: amount - dice,
          result: amount,
        },
      });
      return;
    }
    if (spell.id === 'spare-the-dying') {
      const target = state.characters.find((t) => t.id === input.targetIds[0]);
      if (
        !target ||
        target.hp.current ||
        target.lifeState === 'dead' ||
        ['undead', 'construct'].includes(target.creatureType)
      )
        throw new RuleError(
          'Spare the Dying wymaga żywej istoty z 0 HP (bez nieumarłych i konstruktów).',
        );
      target.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: '' };
      target.revision++;
      entry(state, c, input.requestId, `${target.name}: ustabilizowano przez Spare the Dying.`);
      return;
    }
    if (spell.id === 'find-familiar')
      createFamiliar(
        state,
        c.id,
        input.familiarForm,
        input.familiarNature,
        input.point ?? undefined,
      );
    if (spell.id === 'light') {
      state.combat.effects = state.combat.effects.filter(
        (e) => !(e.sourceId === c.id && e.tags.includes('domain-light')),
      );
      addCondition(
        state,
        c.id,
        'domain',
        'Light · 20 + 20 stóp',
        c.id,
        null,
        600,
        null,
        10,
        'end',
        ['domain-light'],
      );
    }
    const part = spellDice(c, spell, input.slotLevel);
    const label = `${spell.name}${input.ritual ? ' · rytuał' : spell.level ? ` · slot ${input.slotLevel}` : ' · cantrip'}`;
    const action: ChatEntry['action'] = {
      characterId: c.id,
      sculpted: sculpt ? input.protectedIds : undefined,
      empowered: input.metamagic === 'empowered',
      sourceId: spell.id,
      curseItemId,
      sourceCreature: c.creatureType,
      originClass:
        item || ancestry || invocation
          ? 'other'
          : (spell.castingClass ??
            (c.progression?.classes.length === 1 ? c.progression.classes[0].classId : undefined)),
      school: spell.school,
      attackTags: spell.kind === 'attack' ? spellTags(spell) : undefined,
      sourceType: 'spell',
      magical: true,
      melee: spell.effectTags.includes('melee-spell-attack'),
      label,
      parts:
        spell.id === 'ice-storm'
          ? [part, { count: 4, sides: '6', bonus: 0, type: 'Zimno' }]
          : [
              part,
              ...(spell.steps ?? [])
                .filter((r) => r.when === 'combined' && ['attack', 'save'].includes(spell.kind))
                .map(scaledStep)
                .map((r) => ({
                  count: r.count,
                  sides: r.sides,
                  bonus: r.bonus,
                  type: r.damage,
                })),
            ],
      critical: false,
      resolved: false,
      resolution: spell.kind,
      utility: utility
        ? { choice: input.powerChoice, count: input.powerCount, itemId: input.itemId ?? '' }
        : undefined,
      singleTargetCast: spell.targeting.kind === 'creatures' && new Set(input.targetIds).size === 1,
      castId: input.requestId,
      steps: spell.steps,
      slotLevel: input.slotLevel,
      reactionOpen: true,
      ignoreHalfCover:
        spell.kind === 'attack' && bonusTotal(c, 'spellHalfCover', spellTags(spell)) > 0,
      ignoreCover:
        spell.kind === 'attack' &&
        !spell.effectTags.includes('melee-spell-attack') &&
        !/^(touch|dotyk)/i.test(spell.range) &&
        !!c.progression?.feats.includes('spell-sniper'),
      effectTags: [
        ...spell.effectTags.filter((t) => t !== 'blast-invocations'),
        ...(usesBlastInvocations(spell) ? ['blast-invocations'] : []),
        ...(school === 'enchantment' ? ['enchantment-spell'] : []),
      ],
      ...(planned
        ? {
            targets: input.targetIds.map((id) => ({
              id,
              applied: false,
              checkId: null as string | null,
            })),
            effect: (spell.kind === 'healing'
              ? 'healing'
              : spell.kind === 'pool'
                ? 'pool'
                : spell.kind === 'utility'
                  ? 'utility'
                  : 'damage') as 'damage' | 'healing' | 'pool' | 'utility',
            condition: spell.condition,
            saveHalf: spell.saveHalf,
            concentrationId,
            durationRounds: spell.durationRounds,
            repeatSave: spell.repeatSave,
            saveAbility: spell.saveAbility,
            dc: castDC,
          }
        : {}),
    };
    if (
      ((action.originClass === 'bard' && domainPower(c, 'battleMagic')) ||
        domainPower(c, 'greaterMagic') ||
        (!spell.level && domainPower(c, 'warMagic'))) &&
      spell.cost === 'action' &&
      !input.ritual &&
      state.combat.active
    )
      c.turnUses.battleMagic = 'ready';
    const wizard = action.originClass === 'wizard';
    const surge = wild('wild-save');
    if (surge && spell.kind === 'save') {
      action.effectTags = [...(action.effectTags ?? []), 'wild-save'];
      state.combat.effects = state.combat.effects.filter((e) => e !== surge);
    }
    const maxWild = wild('wild-max');
    if (maxWild && ((part.count && action.effect === 'damage') || spell.id === 'magic-missile')) {
      action.maximizedParts = action.parts.map((_, i) => i);
      state.combat.effects = state.combat.effects.filter((e) => e !== maxWild);
    }
    if (
      action.parts.some((p) => p.count && domainType(p.type) === dragonElement(c)) &&
      trigger(state, c, 'affinity', false, 1)
    ) {
      addCondition(
        state,
        c.id,
        'domain',
        'Elemental Affinity',
        c.id,
        null,
        domainPower(c, 'affinity')?.rounds ?? 600,
        null,
        10,
        'end',
        ['domain-affinity', 'affinity-' + dragonElement(c)],
      );
    }
    if (action.originClass === 'sorcerer' && spell.level > 0 && !input.ritual && !wish)
      checkSurge(state, c, die, d20);
    const boost =
      wizard && school === 'evocation' && domainPower(c, 'empowerEv')
        ? modifier(abilityScore(c, 'int'))
        : 0;
    if (
      wizard &&
      c.autoTraits.overchannel === 'on' &&
      input.slotLevel >= 1 &&
      input.slotLevel <= 5 &&
      domainPower(c, 'overchannel') &&
      (spell.id === 'magic-missile' || (part.count && action.effect === 'damage'))
    ) {
      action.overchannel = true;
      if (c.arcana.channels++ > 0) {
        const n = (c.arcana.channels + 1) * input.slotLevel;
        const backlash = Array.from({ length: n }, () => die(12)).reduce((a, b) => a + b, 0);
        combatLog(
          state,
          c.name + ' · Overchannel · ' + n + 'd12 · ' + backlash + ' nekrotycznych',
          [c.id],
        );
        receiveDamage(state, c, backlash, d20, '', false, true, true);
      }
    }
    if (spell.id === 'magic-missile') {
      let natural = action.overchannel || action.maximizedParts?.length ? 4 : die(4);
      if (input.metamagic === 'empowered' && natural < 2.5) {
        natural = die(4);
        c.resources.find((r) => r.id === 'sorcery-points')!.remaining--;
      }
      const total = natural + 1 + boost;
      const missiles: (string | null)[] = planned
        ? input.targetIds
        : Array(targetCount(spell.targeting, spell.level, input.slotLevel, c.level)).fill(null);
      for (const [index, targetId] of missiles.entries())
        entry(
          state,
          c,
          index === 0 ? input.requestId : randomUUID(),
          `${label} · pocisk ${index + 1}: ${total} obrażeń mocy (automatyczne trafienie)`,
          {
            kind: 'roll',
            roll: {
              label: 'Magic Missile · wspólny rzut obrażeń',
              mode: 'normal',
              dice: [natural],
              bonus: 1 + boost,
              result: total,
              formula: '1d4+' + (1 + boost),
              detail: 'Wspólny wynik dla wszystkich pocisków tego rzucenia.',
            },
            action: {
              ...action,
              resolution: 'utility',
              effect: 'damage',
              resolved: true,
              damageTotal: total,
              damageByType: [{ type: 'force', amount: total }],
              targets: targetId ? [{ id: targetId, applied: false, checkId: null }] : undefined,
            },
          },
        );
      return;
    }
    if (spell.id === 'shield') {
      if (input.reactionTo) {
        const parent = state.chat.find((e) => e.id === input.reactionTo)?.action;
        if (
          !parent?.reactionOpen ||
          parent.cancelled ||
          (parent.resolution !== 'attack' &&
            parent.sourceType !== 'weapon' &&
            parent.sourceId !== 'magic-missile') ||
          !parent.targets?.some((t) => t.id === c.id && !t.applied)
        )
          throw new RuleError('Shield wymaga nadchodzącego ataku na tę postać.');
      }
      c.modifiers = c.modifiers.filter((m) => m.id !== 'reaction-shield');
      c.modifiers.push({
        id: 'reaction-shield',
        label: 'Shield',
        target: 'ac',
        value: 5,
        enabled: true,
        note: 'Do początku następnej tury.',
      });
      action.targets = [];
    }
    if (spell.id === 'counterspell') {
      const parent = state.chat.find((e) => e.id === input.reactionTo),
        parentAction = parent?.action;
      if (
        !parentAction ||
        parentAction.sourceType !== 'spell' ||
        !parentAction.reactionOpen ||
        parentAction.cancelled ||
        parentAction.targets?.some((t) => t.applied) ||
        parentAction.characterId === c.id
      )
        throw new RuleError('Wybierz otwarte zaklęcie przeciwnika przed zastosowaniem skutków.');
      const parentSlot = parentAction.slotLevel ?? 1,
        auto = input.slotLevel >= parentSlot,
        drawn = auto ? null : drawD20(state, c, 'ability', d20),
        natural = drawn?.natural ?? 0,
        ability =
          stored?.abilityModifier ?? modifier(abilityScore(c, spellCastingAbility(c, spell)));
      action.reactionTo = parent!.id;
      action.counterSuccess =
        auto ||
        natural + ability + (domainPower(c, 'improvedAbj') ? proficiency(c) : 0) >= 10 + parentSlot;
      action.counterDC = 10 + parentSlot;
      action.targets = [{ id: parentAction.characterId, applied: false, checkId: null }];
      action.resolved = true;
      action.damageTotal = 0;
      entry(
        state,
        c,
        input.requestId,
        `${label} → ${parentAction.label}: ${action.counterSuccess ? 'przerwanie (zatwierdź)' : 'test nieudany'}`,
        {
          action,
          ...(!auto
            ? {
                kind: 'roll' as const,
                roll: {
                  label: 'Counterspell · test',
                  mode: 'normal' as const,
                  dice: [natural],
                  bonus: ability,
                  result: natural + ability,
                  formula: `1d20 + ${ability} vs DC ${10 + parentSlot}`,
                  groups: [
                    {
                      label: 'Test atrybutu',
                      sides: 20,
                      dice: [natural],
                      bonus: ability,
                      sign: 1 as const,
                    },
                  ],
                  review: rollReview(state, c, 'ability', natural, [natural], drawn?.replacement),
                },
              }
            : {}),
        },
      );
      return;
    }
    for (const target of action.targets ?? []) {
      const character = state.characters.find((c) => c.id === target.id)!;
      if (
        character !== c &&
        spell.kind === 'save' &&
        action.targets?.length === 1 &&
        character.domainTargets.tranquil &&
        domainPower(character, 'tranquil') &&
        !martialSave(state, character, c, 'wis', 'wis', d20)
      ) {
        target.applied = true;
        target.blockedReason = 'Tranquility';
        continue;
      }
      if (!target.applied && stealSpell(state, c, character, spell, d20)) {
        target.applied = true;
        target.blockedReason = 'Spell Thief';
        continue;
      }
      const reason = spell.effectTags.includes('telepathy')
        ? mentalWardReason(character, 'telepathy', c.id)
        : immunityReason(character, spell.condition, [...spell.effectTags, 'spell-effect']);
      const minInt = Number(spell.effectTags.find((t) => t.startsWith('int-min-'))?.slice(8));
      if (minInt && abilityScore(character, 'int') < minInt) {
        target.applied = true;
        target.blockedReason = 'INT poniżej ' + minInt;
        combatLog(state, character.name + ' · ' + target.blockedReason, [character.id]);
        continue;
      }
      if (reason && spell.condition === 'charmed') reflectCharm(state, character, c, d20);
      if (reason) {
        target.blockedReason = reason;
        target.applied =
          spell.kind === 'pool' ||
          spell.kind === 'utility' ||
          (spell.kind === 'save' && !part.count && !part.bonus);
        entry(
          state,
          c,
          randomUUID(),
          `${character.name}: ${target.applied ? 'efekt' : 'stan'} ${spell.name} zablokowany — ${reason}.`,
          {
            visibility: state.scene.tokens.some(
              (t) => [c.id, character.id].includes(t.id) && !t.visible,
            )
              ? 'dm'
              : 'public',
          },
        );
      }
    }
    if (
      spell.kind === 'utility' &&
      !spell.condition &&
      !curseItemId &&
      !spell.steps?.some((r) => r.when === 'applied')
    )
      action.targets = [];
    if (
      area &&
      (input.igniteCell ||
        spell.id === 'flaming-sphere' ||
        (spell.kind === 'save' &&
          action.parts.some((p) => domainType(p.type) === 'fire' && p.count > 0))) &&
      state.combat.concentrations.some((k) => k.tags?.includes('flammable'))
    ) {
      action.ignition =
        spell.id === 'flaming-sphere' ? { ...area, shape: 'cube', sizeFeet: 5 } : area;
      if (!action.targets?.length) {
        action.targets = [{ id: c.id, applied: false, checkId: null }];
        action.effect = 'utility';
        action.resolution = 'utility';
        action.condition = null;
        action.steps = [];
        action.resolved = true;
        action.damageTotal = 0;
        entry(state, c, input.requestId, label + ' · zapłon strefy', { action });
        return;
      }
    }
    if (spell.kind === 'attack') {
      const targets = planned
        ? input.targetIds.filter((id) => !action.targets?.find((t) => t.id === id)?.applied)
        : [null];
      targets.forEach((targetId, index) =>
        check(
          `Atak: ${label}`,
          stored?.attackBonus ?? item?.forge?.attack ?? spellAttack(c, spell),
          stored
            ? `Pierścień: ${stored.casterName} · zapisany bonus ataku ${stored.attackBonus}`
            : item?.forge
              ? item.name + ' · atak zaklęciem ' + (item.forge.attack ?? spellAttack(c, spell))
              : `${spellCastingAbility(c, spell).toUpperCase()} ${modifier(abilityScore(c, spellCastingAbility(c, spell)))} + biegłość ${bonus} + pozostałe ${c.spellBonus}`,
          {
            ...action,
            genieWrath: input.genieWrath,
            crusherDirection: input.crusherDirection,
            pushFeet:
              spell.id === 'thorn-whip' &&
              input.thornPull &&
              targetId &&
              ['tiny', 'small', 'medium', 'large'].includes(
                state.characters.find((c) => c.id === targetId)?.size ?? 'medium',
              )
                ? -Math.min(
                    10,
                    Math.max(
                      0,
                      feetDistance(
                        state.scene.tokens.find((t) => t.id === c.id)!,
                        state.scene.tokens.find((t) => t.id === targetId)!,
                        state.scene.grid.size,
                      ) - 5,
                    ),
                  )
                : usesBlastInvocations(spell) &&
                    (input.hadarBeam === index ||
                      (input.hadarBeam === -2 && !input.repelBeams.includes(index)))
                  ? -10
                  : usesBlastInvocations(spell) && input.repelBeams.includes(index)
                    ? 10
                    : 0,
            parts: [
              ...action.parts.map((p) => ({ ...p })),
              ...(targetId &&
              state.combat.effects.some(
                (e) => e.condition === 'hexed' && e.actorId === targetId && e.sourceId === c.id,
              )
                ? [{ count: 1, sides: '6' as const, bonus: 0, type: 'Nekrotyczne' }]
                : []),
            ],
            ...(targetId ? { targets: [{ id: targetId, applied: false, checkId: null }] } : {}),
          },
          index === 0 ? input.requestId : randomUUID(),
        ),
      );
    } else if (spell.kind === 'healing' || spell.kind === 'pool') {
      const supreme =
        spell.kind === 'healing' && hasSubclass(c, 'life') && classLevel(c, 'cleric') >= 17;
      const dice = Array.from({ length: part.count }, () =>
        supreme ? Number(part.sides) : die(Number(part.sides)),
      );
      const result = Math.max(0, dice.reduce((a, b) => a + b, 0) + part.bonus);
      entry(state, c, input.requestId, label, {
        kind: 'roll',
        roll: {
          label: `${spell.kind === 'healing' ? 'Leczenie' : 'Pula HP'}: ${label}`,
          mode: 'normal',
          dice,
          bonus: part.bonus,
          result,
          detail: `${formula(part)} · ${part.type}${input.ritual ? ' · rytuał' : ''}`,
          formula: formula(part),
          groups: [
            {
              label: part.type || spell.name,
              sides: Number(part.sides),
              dice,
              bonus: part.bonus,
              sign: 1,
            },
          ],
        },
        ...(planned ? { action: { ...action, resolved: true, damageTotal: result } } : {}),
      });
    } else if (spell.kind === 'save') {
      if (!part.count && !part.bonus) {
        action.resolved = true;
        action.damageTotal = 0;
      }
      if (planned)
        for (const target of (action.targets ?? []).filter((t) => !t.applied))
          target.checkId = addCheck(state, {
            actorId: target.id,
            kind: 'save',
            ability: spell.saveAbility,
            dc: castDC,
            spell: true,
            condition: spell.condition,
            label: spell.name,
            entryId: input.requestId,
            effectId: null,
            concentrationId: null,
            disadvantage:
              spellDis(state, c, target.id) ||
              (action.originClass === 'paladin' &&
                state.characters.some((t) => t.id === target.id && elderNear(state, c, t))) ||
              !!action.effectTags?.includes('wild-save') ||
              action.parts.some((p) => corona(state, target.id, p.type)) ||
              (input.metamagic === 'heightened' && target.id === input.targetIds[0]),
            forcedSuccess:
              (sculpt || input.metamagic === 'careful') && input.protectedIds.includes(target.id),
          }).id;
      entry(
        state,
        c,
        input.requestId,
        `${label} — save ${spell.saveAbility.toUpperCase()}, DC ${castDC}.`,
        { action },
      );
    } else
      entry(
        state,
        c,
        input.requestId,
        `${label} — ${spell.castingTime}. ${spell.description}${spell.concentration ? ' Koncentracja aktywna.' : ''}`,
        planned ? { action: { ...action, resolved: true, damageTotal: 0 } } : {},
      );
  }
}
export function performDamage(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof sheetDamageSchema>,
  die: (sides: number) => number,
) {
  const c = ownCharacter(state, person, input.characterId);
  const source = state.chat.find((e) => e.id === input.entryId);
  const action = source?.action;
  if (!action || action.characterId !== c.id || action.resolved)
    throw new RuleError('Obrażenia tego działania już rozliczono lub wpis wygasł.');
  if (source?.roll?.review?.status === 'pending')
    throw new RuleError('Najpierw zatwierdź rzut ataku.');
  if (action.cancelled) throw new RuleError('To zaklęcie zostało przerwane.');

  if (action.sourceType === 'weapon') {
    if (
      action.maneuver &&
      !['none', 'Precision Attack', 'Feinting Attack', 'Lunging Attack'].includes(action.maneuver)
    ) {
      const d = maneuverDie(c, action.maneuver, die);
      action.parts.push({ count: 1, sides: d.sides, bonus: 0, type: action.parts[0].type });
    }
    const w = c.weapons.find((w) => w.id === action.sourceId),
      target = state.characters.find((t) => t.id === action.targets?.[0]?.id);
    if (
      target &&
      state.combat.concentrations.some(
        (k) =>
          k.actorId === c.id && k.spellId === 'hunter-s-mark' && k.targetIds.includes(target.id),
      )
    )
      action.parts.push({ count: 1, sides: '6', bonus: 0, type: action.parts[0].type });
    if (
      w &&
      !w.ranged &&
      !w.ammunition &&
      domainPower(c, 'extraStyle') &&
      c.domainTargets.extraStyle === 'Dueling' &&
      c.weapons.filter((v) => v.equipped).length === 1 &&
      !w.tags?.includes('two-handed')
    )
      action.parts[0].bonus += 2;
    if (c.turnUses.fangs && action.sourceId === 'ki-strike') action.parts[0].type = 'Fire';
    const slayer = armed(c, 'colossus');
    if (
      slayer &&
      target &&
      (target.wildShape
        ? target.wildShape.hp < target.wildShape.maxHP
        : target.hp.current < target.hp.max) &&
      !c.turnUses.slayer
    ) {
      action.parts.push({
        count: slayer.count ?? 1,
        sides: String(slayer.sides ?? 8) as '8',
        bonus: 0,
        type: action.parts[0].type,
      });
      if (state.combat.active) c.turnUses.slayer = 'used';
      combatLog(state, c.name + ' · ' + slayer.name, [c.id, target.id]);
    }
    const turn = state.combat.active
      ? `${state.combat.round}:${state.combat.currentId}`
      : input.requestId;
    if (
      action.sneakAttack &&
      w &&
      sneakEligibility(state, c, w, target?.id ?? '', source.roll?.mode ?? 'normal').ok
    ) {
      action.parts.push({
        count: Math.ceil(rogueLevel(c) / 2),
        sides: '6',
        bonus: 0,
        type: w.damage.type,
      });
      c.turnUses.sneak = turn;
      c.revision++;
    }
    const radiant = attackFeature(c, 'radiantHit');
    if (radiant && action.melee && action.sourceId !== 'ki-strike')
      action.parts.push({
        count: radiant.count ?? 1,
        sides: String(radiant.sides ?? 8) as '8',
        bonus: 0,
        type: 'Promieniste',
      });
    if (action.smiteSlot && action.melee && attackFeature(c, 'divineSmite')) {
      const slot = action.smitePact
        ? c.pactSlots.level === action.smiteSlot
          ? c.pactSlots
          : undefined
        : c.slots[action.smiteSlot - 1];
      if (!slot?.remaining) throw new RuleError('Brak slotu Divine Smite.');
      slot.remaining--;
      action.parts.push({
        count:
          Math.min(5, action.smiteSlot + 1) +
          (target && ['undead', 'fiend'].includes(target.creatureType) ? 1 : 0),
        sides: '8',
        bonus: 0,
        type: 'Promieniste',
      });
      c.revision++;
    }
  }
  const bonuses: string[] = [];
  if (
    action.effect === 'damage' &&
    action.sourceType === 'spell' &&
    domainPower(c, 'affinity') &&
    !state.chat.some(
      (v) =>
        v.action?.castId === action.castId &&
        v.action?.resolved &&
        v.action?.damageTotal !== undefined,
    )
  ) {
    const p = action.parts.find((v) => v.count && domainType(v.type) === dragonElement(c));
    if (p) {
      p.bonus += modifier(abilityScore(c, 'cha'));
      bonuses.push('Elemental Affinity');
    }
  }
  if (
    action.effect === 'damage' &&
    action.parts[0]?.count &&
    action.originClass === 'wizard' &&
    schoolKey(action.school) === 'evocation' &&
    domainPower(c, 'empowerEv') &&
    !state.chat.some(
      (v) =>
        v.action?.castId === action.castId &&
        v.action?.resolved &&
        v.action?.damageTotal !== undefined,
    )
  ) {
    action.parts[0].bonus += modifier(abilityScore(c, 'int'));
    bonuses.push('Empowered Evocation');
  }
  if (
    action.parts.length &&
    action.parts[0].count &&
    action.effect === 'damage' &&
    action.targets?.length
  ) {
    for (const t of traitChoices(c)) {
      if (!enabledTrait(c, t)) continue;
      if (
        t.id === 'potent' &&
        action.sourceType === 'spell' &&
        action.originClass === 'cleric' &&
        action.slotLevel === 0
      ) {
        action.parts[0].bonus += modifier(abilityScore(c, 'wis'));
        bonuses.push(t.name);
      }
      const dice = t.dice;
      if (
        !dice ||
        action.resolution !== 'attack' ||
        action.targets.length !== 1 ||
        (dice.trigger !== 'both' && dice.trigger !== action.sourceType)
      )
        continue;
      if (
        t.own &&
        (!state.combat.active ||
          state.combat.phase !== 'active' ||
          state.combat.currentId !== c.id ||
          c.turnUses[t.id])
      )
        continue;
      const element = c.autoTraits[t.id];
      const type =
        dice.type === 'weapon'
          ? action.parts[0].type
          : t.elements && ['cold', 'lightning', 'fire'].includes(element)
            ? element
            : dice.type;
      action.parts.push({ count: dice.count, sides: dice.sides, bonus: 0, type });
      if (t.own) {
        c.turnUses[t.id] = 'used';
        c.revision++;
      }
      bonuses.push(t.name);
    }
  }
  let rerolls = 0;
  const empoweredAnchor = action.castId
    ? state.chat.find((e) => e.action?.castId === action.castId && e.action?.empowered)?.action
    : action;
  if (action.empowered && empoweredAnchor) {
    if (empoweredAnchor.empoweredDiceLeft === undefined) {
      const pool = c.resources.find((r) => r.id === 'sorcery-points');
      if (pool?.remaining) {
        pool.remaining--;
        empoweredAnchor.empoweredDiceLeft = Math.max(1, modifier(abilityScore(c, 'cha')));
        c.revision++;
      } else empoweredAnchor.empoweredDiceLeft = 0;
    }
    rerolls = empoweredAnchor.empoweredDiceLeft;
  }
  action.resolved = true;
  const dice: number[] = [],
    details: string[] = bonuses;
  const groups: RollGroup[] = [];
  if (
    action.critical &&
    action.targets?.length === 1 &&
    state.characters
      .find((t) => t.id === action.targets![0].id)
      ?.inventory.some(
        (i) => itemActive(i) && i.features.some((f) => f.enabled && f.criticalProtection),
      )
  ) {
    action.critical = false;
    combatLog(state, 'Ochrona przed trafieniem krytycznym · zwykłe obrażenia', [
      c.id,
      action.targets[0].id,
    ]);
  }
  action.damageByType = [];
  let totalBonus = 0,
    total = 0;
  const storm =
    !action.overchannel &&
    action.parts.some((p) => p.count && ['lightning', 'thunder'].includes(domainType(p.type))) &&
    maximise(state, c);
  for (const [partIndex, part] of action.parts.entries()) {
    const scaled: DiceSpec = { ...part, count: part.count * (action.critical ? 2 : 1) };
    const maximum =
      (action.overchannel && partIndex < (action.sourceId === 'ice-storm' ? 2 : 1)) ||
      action.maximizedParts?.includes(partIndex) ||
      (storm && ['lightning', 'thunder'].includes(domainType(part.type)));
    if (maximum)
      details.push(
        (action.overchannel ? 'Overchannel' : storm ? 'Destructive Wrath' : 'Przedmiot') +
          ' · maksimum ' +
          scaled.count +
          'd' +
          part.sides,
      );
    const results = Array.from({ length: scaled.count }, () =>
      maximum ? Number(part.sides) : die(Number(part.sides)),
    );
    if (rerolls) {
      const low = results
        .map((v, i) => ({ v, i }))
        .filter(({ v }) => v < (Number(part.sides) + 1) / 2)
        .sort((a, b) => a.v - b.v)
        .slice(0, rerolls);
      for (const { v, i } of low) {
        results[i] = die(Number(part.sides));
        details.push(`Empowered ${v}→${results[i]}`);
        rerolls--;
        if (empoweredAnchor) empoweredAnchor.empoweredDiceLeft = rerolls;
      }
    }
    if (
      !maximum &&
      partIndex === 0 &&
      action.sourceType === 'weapon' &&
      action.melee &&
      action.savageAttacker !== false &&
      c.progression?.feats.includes('savage-attacker')
    ) {
      const turn = state.combat.active
        ? `${state.combat.round}:${state.combat.currentId}`
        : input.requestId;
      if (c.turnUses.savage !== turn) {
        const second = Array.from({ length: scaled.count }, () => die(Number(part.sides))),
          firstTotal = results.reduce((a, b) => a + b, 0),
          secondTotal = second.reduce((a, b) => a + b, 0);
        details.push(
          `Savage Attacker: ${firstTotal} / ${secondTotal}, wybrano ${Math.max(firstTotal, secondTotal)}`,
        );
        groups.push({
          label: `Savage Attacker · odrzucony (${Math.min(firstTotal, secondTotal)})`,
          sides: Number(part.sides),
          dice: secondTotal > firstTotal ? [...results] : second,
          bonus: 0,
          sign: 1,
        });
        if (secondTotal > firstTotal) results.splice(0, results.length, ...second);
        c.turnUses.savage = turn;
        c.revision++;
      }
    }
    if (
      !maximum &&
      action.sourceType === 'spell' &&
      action.effect === 'damage' &&
      armed(c, 'bombard') &&
      results.includes(Number(part.sides)) &&
      (!state.combat.active || !c.turnUses.bombard)
    ) {
      results.push(die(Number(part.sides)));
      c.turnUses.bombard = 'used';
      details.push('Spell Bombardment · +1k' + part.sides);
      c.revision++;
    }
    if (partIndex === 0 && action.effect === 'damage' && part.count) {
      const delta = music(state, c, 'damage', die, action.sourceType === 'weapon');
      if (delta) {
        part.bonus += delta;
        scaled.bonus += delta;
        details.push('Inspiracja / Cutting Words · ' + delta);
      }
    }
    dice.push(...results);
    groups.push({
      label: part.type || 'Obrażenia',
      sides: Number(part.sides),
      dice: results,
      bonus: part.bonus,
      sign: 1,
    });
    totalBonus += part.bonus;
    const subtotal = Math.max(part.minimum ?? 0, results.reduce((a, b) => a + b, 0) + part.bonus);
    total += subtotal;
    action.damageByType.push({ type: part.type, amount: subtotal });
    details.push(`${formula(scaled)} ${part.type}: ${subtotal}`);
  }
  action.damageTotal = total;
  entry(state, c, input.requestId, action.label, {
    kind: 'roll',
    roll: {
      label: `Obrażenia: ${action.label}${action.critical ? ' · krytyk' : ''}`,
      mode: 'normal',
      dice,
      bonus: totalBonus,
      result: total,
      detail: details.join(' · ') + ' · zastosowanie na celu rozstrzyga DM',
      groups,
      formula: details.join(' + '),
    },
  });
}
