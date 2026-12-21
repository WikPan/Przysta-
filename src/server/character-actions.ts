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
import { weaponAttackBudget } from '../shared/rule-packs.js';
import { invocationFor } from '../shared/invocation-spells.js';
import { attackManeuvers, maneuverDie } from './maneuvers.js';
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
  castExtrasSchema,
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
import { fogReveals } from '../shared/encounter-schema.js';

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
    checkBonusId: z.string().min(1).max(80).optional(),
    slotLevel: z.number().int().min(0).max(9).default(0),
    ritual: z.boolean().default(false),
    targeted: z.boolean().default(false),
    slotSource: z
      .enum(['spellcasting', 'pact', 'item', 'invocation', 'ancestry'])
      .default('spellcasting'),
    itemId: z.string().max(80).default(''),
    itemSlot: z.boolean().optional(),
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
    hadarBeam: z.number().int().min(-1).max(3).default(-1),
    repelBeams: z.array(z.number().int().min(0).max(3)).max(4).default([]),
    opportunityId: z.string().max(80).default(''),
    protectedIds: z.array(z.string().max(80)).max(5).default([]),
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
    smiteSlot: z.number().int().min(0).max(5).default(0),
    deliveryId: z.string().max(80).default(''),
    undeadRenew: z.boolean().default(false),
    undeadForm: z.enum(['skeleton', 'zombie']).default('skeleton'),
    fictionalCorpse: z.boolean().default(false),
    sizeMode: z.enum(['enlarge', 'reduce']).default('enlarge'),
    willing: z.boolean().default(true),
    familiarForm: z.string().max(40).default('owl'),
    familiarNature: z.enum(['celestial', 'fey', 'fiend']).default('fey'),
    curseItemId: z.string().max(80).optional(),
    ammoId: z.string().max(80).default(''),
    specialCost: z.enum(['action', 'bonus', 'haste']).default('action'),
  })
  .extend(castExtrasSchema.shape);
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
  for (const item of previous.inventory) {
    const replacement = next.inventory.find((i) => i.id === item.id);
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
    if (replacement)
      for (const key of ['calling', 'transformation'] as const)
        if (item[key] && replacement[key])
          replacement[key].remaining = Math.min(item[key].remaining, replacement[key].max);
  }
  if (
    previous.wildShape?.itemSource &&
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
  } else if (input.kind === 'temp') c.hp.temp = Math.max(0, input.value);
  else if (input.kind === 'slot') {
    const slot = c.slots[input.index];
    slot.remaining = Math.max(0, Math.min(slot.max, slot.remaining + input.value));
  } else endConcentration(state, c.id);
  c.revision++;
}

export function performAction(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof sheetActionSchema>,
  d20: () => number,
  die: (sides: number) => number,
) {
  const c = ownCharacter(state, person, input.characterId);
  if (c.lifeState === 'dead') throw new RuleError('Zmarła postać nie może wykonywać działań.');
  if (!c.hp.current && ['weapon', 'spell', 'special', 'item'].includes(input.kind))
    throw new RuleError('Postać przy 0 HP nie może wykonać tego działania.');
  if (
    person.role !== 'dm' &&
    input.targetIds.some((id) => {
      const t = state.scene.tokens.find((t) => t.id === id);
      return !t || (t.ownerId !== person.id && (!t.visible || !fogReveals(state.scene, t)));
    })
  )
    throw new RuleError('Cel nie jest widoczny.');
  if (input.kind === 'item') {
    useItem(state, c, input.key, die);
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
    ['weapon', 'spell'].includes(input.kind) &&
    state.chat.some((e) => e.roll?.review?.actorId === c.id && e.roll.review.status === 'pending')
  )
    throw new RuleError('Zatwierdź poprzedni rzut tej postaci.');
  const planned = state.combat.active || input.targeted;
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
    const bless =
      (kind === 'attack' || kind === 'save') && hasEffect(state.combat, c.id, 'blessed')
        ? die(4)
        : 0;
    amount += bless;
    if (bless) detail += ` + Bless 1d4 (${bless})`;
    const conditions = action
      ? attackConditions(
          state,
          c.id,
          action.targets?.[0]?.id,
          input.mode,
          !!action.melee,
          !!action.rangeDisadvantage,
          action.sourceId === 'shocking-grasp' &&
            !!state.characters
              .find((target) => target.id === action.targets?.[0]?.id)
              ?.inventory.some(
                (i) =>
                  i.equipped &&
                  i.location === 'equipment' &&
                  i.quantity > 0 &&
                  i.tags?.includes('metal-armor'),
              ),
        )
      : { mode: input.mode, critical: false };
    let mode = conditions.mode;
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
    if (action && action.targets?.[0])
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== action.targets![0].id || e.condition !== 'guided',
      );
    if (action && action.targets?.[0])
      state.combat.help = state.combat.help?.filter(
        (h) =>
          h.targetId !== action.targets![0].id ||
          h.helperId === c.id ||
          state.scene.tokens.find((t) => t.id === h.helperId)?.kind !==
            state.scene.tokens.find((t) => t.id === c.id)?.kind,
      );
    const drawn = drawD20(state, c, kind, d20, mode === 'normal' ? 1 : 2, mode),
      dice = drawn.dice,
      natural = drawn.natural;
    if (action) {
      const champion = c.progression?.classes.find(
        (cl) => cl.classId === 'fighter' && cl.subclassId === 'champion',
      );
      action.criticalThreshold =
        (action.sourceType === 'weapon' || action.effectTags?.includes('melee-spell-attack')) &&
        champion &&
        champion.level >= 3
          ? champion.level >= 15
            ? 18
            : 19
          : 20;
      action.critical = natural >= action.criticalThreshold || conditions.critical;
      action.automaticCritical = conditions.critical;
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
    check(
      `${input.kind === 'save' ? 'Save' : 'Test'}: ${abilityNames[key]}`,
      input.kind === 'save' ? saveBonus(c, key) : abilityBonus(c, key),
      `${key.toUpperCase()} ${mod}${prof ? ` + biegłość ${prof}` : ''}`,
    );
  } else if (input.kind === 'skill') {
    if (!Object.hasOwn(skills, input.key)) throw new RuleError('Nieznana umiejętność.');
    const [label, key] = skills[input.key as Skill],
      mod = modifier(abilityScore(c, key)),
      rank = skillRank(c, input.key);
    check(
      label,
      skillBonus(c, input.key as Skill),
      `${key.toUpperCase()} ${mod} + ${rank === 2 ? 'ekspertyza' : 'biegłość'} ${bonus * rank}`,
    );
  } else if (input.kind === 'initiative') {
    check(
      'Inicjatywa',
      abilityBonus(c, 'dex') + c.initiativeBonus + bonusTotal(c, 'initiative'),
      `DEX ${modifier(abilityScore(c, 'dex'))} + pozostałe ${c.initiativeBonus}`,
    );
  } else if (input.kind === 'weapon') {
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
    const flurry = w?.id === 'ki-strike';
    if (
      flurry &&
      (!state.combat.active || input.opportunityId || input.polearmBonus || input.improvisedItemId)
    )
      throw new RuleError('Cios wymaga aktywnej serii.');
    if (!w?.equipped) throw new RuleError('Najpierw wyposaż tę broń.');
    const held = c.inventory.find((i) => i.id === input.key);
    if (held?.forge && held.requiresAttunement && !held.attuned)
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
    if (input.powerAttack && !canPower)
      throw new RuleError('Brak odpowiedniego featu albo typu broni do −5/+10.');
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
      const origin = state.scene.tokens.find((t) => t.id === c.id)!,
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
      if (input.opportunityId && !opportunity)
        throw new RuleError('Atak okazyjny nie jest już dostępny.');
      const ranges = w.range.match(/\d+/g)?.map(Number) ?? [5],
        range = ranges.at(-1)!;
      if (
        !target ||
        !state.characters.some((c) => c.id === target.id) ||
        feetDistance(origin, opportunity?.from ?? target, state.scene.grid.size) > range + 0.01
      )
        throw new RuleError('Cel ataku jest poza zasięgiem.');
      consumeAction(
        state,
        c,
        opportunity
          ? 'reaction'
          : flurry
            ? 'flurry'
            : input.polearmBonus || input.offhand
              ? 'bonus'
              : 'weapon',
        undefined,
        c.progression ? weaponAttackBudget(c, w.pactWeapon) : undefined,
      );
      if (!opportunity && !input.polearmBonus && !flurry && !input.offhand) {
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
    const parts = [
      {
        ...w.damage,
        type: ammo?.ammo?.damageType ?? w.damage.type,
        minimum: hasEffect(state.combat, c.id, 'reduced') ? 1 : undefined,
        bonus:
          w.damage.bonus +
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
      ...(hasEffect(state.combat, c.id, 'enlarged')
        ? [{ count: 1, sides: '4' as const, bonus: 0, type: w.damage.type }]
        : []),
      ...(w.extraDamage ? [w.extraDamage] : []),
      ...(w.additionalDamage ?? []),
      ...(w.pactWeapon &&
      c.progression?.choices.invocations?.includes('Lifedrinker') &&
      (c.progression.classes.find((cl) => cl.classId === 'warlock')?.level ?? 0) >= 12
        ? [
            {
              count: 0,
              sides: '6' as const,
              bonus: Math.max(1, modifier(abilityScore(c, 'cha'))),
              type: 'Nekrotyczne',
            },
          ]
        : []),
      ...(ammo?.ammo?.extraDamage ? [ammo.ammo.extraDamage] : []),
      ...(state.combat.effects.some(
        (e) => e.condition === 'hexed' && e.actorId === input.targetIds[0] && e.sourceId === c.id,
      )
        ? [{ count: 1, sides: '6' as const, bonus: 0, type: 'Nekrotyczne' }]
        : []),
    ];
    check(
      `Atak: ${w.name}`,
      attackBonus(c, w) -
        (input.powerAttack ? 5 : 0) +
        (ammo?.ammo?.attackBonus ?? 0) +
        (input.maneuver === 'Precision Attack' ? maneuverDie(c, input.maneuver, die).roll() : 0),
      `${weaponAbility(c, w).toUpperCase()} ${modifier(abilityScore(c, weaponAbility(c, w)))} + biegłość ${weaponProficient(c, w) ? bonus : 0} + broń ${w.attackBonus}`,
      {
        characterId: c.id,
        sourceId: w.id,
        impacts: [weaponImpact, ammo?.impact].filter((v) => v !== undefined),
        attackTags: [...new Set([...weaponTags(w), ...(ammo?.tags ?? [])])],
        sourceType: 'weapon',
        sneakAttack: input.sneakAttack,
        maneuver: input.maneuver,
        smiteSlot: input.smiteSlot,
        savageAttacker: input.savageAttacker,
        genieWrath: input.genieWrath,
        crusherDirection: input.crusherDirection,
        rangeDisadvantage:
          planned &&
          !!state.scene.tokens.find(
            (t) =>
              t.id === input.targetIds[0] &&
              feetDistance(
                state.scene.tokens.find((t) => t.id === c.id)!,
                t,
                state.scene.grid.size,
              ) >
                (w.range.match(/\d+/g)?.map(Number)[0] ?? 5) + 0.01,
          ) &&
          !c.progression?.feats.includes('sharpshooter'),
        ignoreCover: isRanged && !!c.progression?.feats.includes('sharpshooter'),
        melee: !isRanged && Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10,
        magical: !!w.magical || !!ammo?.ammo?.magical,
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
    const power = baseItem && powerItem(baseItem, input.key);
    const item =
      power && (power.grantedSpell === input.key || storedItemSpell(power, input.key))
        ? power
        : undefined;
    if (input.slotSource === 'item' && !item)
      throw new RuleError('Wyposaż przedmiot nadający to zaklęcie.');
    const checkLastCharge = () => {
      if (
        baseItem &&
        !input.itemSlot &&
        item?.charges?.destroyOnEmpty &&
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
            formula: '1d20 · na 1 przedmiot zostaje zniszczony',
            groups: [{ label: 'Ostatni ładunek', sides: 20, dice: [natural], bonus: 0, sign: 1 }],
          },
        });
        if (natural === 1) {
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
    spell.id = spell.canonicalId ?? spell.id;
    if (
      input.repelBeams.length &&
      !(
        spell.id === 'eldritch-blast' &&
        c.progression?.choices.invocations?.includes('Repelling Blast')
      )
    )
      throw new RuleError('Repelling Blast nie jest dostępny.');
    if (
      input.hadarBeam >= 0 &&
      (spell.id !== 'eldritch-blast' ||
        !c.progression?.choices.invocations?.includes('Grasp of Hadar') ||
        !state.combat.active ||
        state.combat.currentId !== c.id ||
        c.turnUses.hadar ||
        input.repelBeams.includes(input.hadarBeam) ||
        input.hadarBeam >= targetCount(spell.targeting, spell.level, input.slotLevel, c.level))
    )
      throw new RuleError(
        'Grasp of Hadar wymaga jednego promienia bez odepchnięcia we własnej turze.',
      );
    if (spell.id === 'eldritch-blast') {
      if (input.agonizing && c.progression?.choices.invocations?.includes('Agonizing Blast'))
        spell.dice.bonus += modifier(abilityScore(c, 'cha'));
      if (c.progression?.choices.invocations?.includes('Eldritch Spear'))
        spell.targeting.rangeFeet = 300;
    }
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
      if (!selected)
        throw new RuleError(
          cursed.length
            ? 'Wybierz jeden przeklęty przedmiot.'
            : 'Cel nie jest związany z przeklętym przedmiotem.',
        );
      curseItemId = selected.id;
    }
    if (spell.id === 'mage-armor') {
      spell.condition = 'mageArmor';
      spell.durationRounds = 4800;
      spell.effectTags = ['mage-armor'];
    }
    if (spell.id === 'enlarge-reduce') {
      spell.condition = input.sizeMode === 'reduce' ? 'reduced' : 'enlarged';
      if (input.willing || input.targetIds.every((id) => id === c.id)) spell.kind = 'utility';
    }
    if (
      spell.id === 'mage-armor' &&
      input.targetIds.some((id) => {
        const t = state.characters.find((t) => t.id === id);
        return t?.armor.category && t.armor.category !== 'none';
      })
    )
      throw new RuleError('Mage Armor wymaga celu bez pancerza.');
    if (spell.id === 'find-familiar' && state.combat.active)
      throw new RuleError('Find Familiar trwa godzinę (rytuał: 70 minut). Rzuć je poza walką.');
    if (c.rage.active) throw new RuleError('W czasie Rage nie można rzucać zaklęć.');
    if (
      c.wildShape &&
      (c.progression?.classes.find((cl) => cl.classId === 'druid')?.level ?? 0) < 18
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
    if (input.deliveryId) {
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
    const area =
      planned && spell.id !== 'animate-dead'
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
    if (item && input.ritual) throw new RuleError('Przedmiot nie pozwala na rytuał.');
    if (item && input.itemSlot) {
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
        if (!item.charges || cost < 1 || !Number.isFinite(cost) || item.charges.remaining < cost)
          throw new RuleError('Brak ładunków albo niedostępny krąg czaru przedmiotu.');
        item.charges.remaining -= cost;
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
    } else if (spell.level > 0 && !input.ritual) {
      if (input.slotLevel < spell.level || !c.slots[input.slotLevel - 1]?.remaining)
        throw new RuleError('Brak odpowiedniego slotu zaklęcia.');
      c.slots[input.slotLevel - 1].remaining--;
    } else if (spell.level === 0 && input.slotLevel !== 0)
      throw new RuleError('Cantrip nie korzysta ze slotu.');
    if (!input.ritual) consumeAction(state, c, spell.cost, spell);
    checkLastCharge();
    for (const use of materials.uses)
      if (use.consumed) c.inventory.find((i) => i.id === use.itemId)!.quantity -= use.quantity;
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
        tags: spell.effectTags,
        targetIds: input.targetIds,
        area: spell.targeting.persistent ? area : null,
        expiresRound: spell.durationRounds ? state.combat.round + spell.durationRounds : null,
      });
    }
    if (area && spell.targeting.persistent && !spell.concentration)
      state.combat.zones.push({
        id: input.requestId,
        actorId: c.id,
        label: spell.name,
        spellId: spell.id,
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
      c.hp.temp = Math.max(c.hp.temp, amount);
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
    const part = spellDice(c, spell, input.slotLevel);
    const label = `${spell.name}${input.ritual ? ' · rytuał' : spell.level ? ` · slot ${input.slotLevel}` : ' · cantrip'}`;
    const action: ChatEntry['action'] = {
      characterId: c.id,
      empowered: input.metamagic === 'empowered',
      sourceId: spell.id,
      curseItemId,
      attackTags: spell.kind === 'attack' ? spellTags(spell) : undefined,
      sourceType: 'spell',
      magical: true,
      melee: spell.effectTags.includes('melee-spell-attack'),
      label,
      parts: [part],
      critical: false,
      resolved: false,
      resolution: spell.kind,
      castId: input.requestId,
      slotLevel: input.slotLevel,
      reactionOpen: true,
      ignoreHalfCover:
        spell.kind === 'attack' && bonusTotal(c, 'spellHalfCover', spellTags(spell)) > 0,
      ignoreCover:
        spell.kind === 'attack' &&
        !spell.effectTags.includes('melee-spell-attack') &&
        !/^(touch|dotyk)/i.test(spell.range) &&
        !!c.progression?.feats.includes('spell-sniper'),
      effectTags: spell.effectTags,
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
    if (spell.id === 'magic-missile') {
      let natural = die(4);
      if (input.metamagic === 'empowered' && natural < 2.5) {
        natural = die(4);
        c.resources.find((r) => r.id === 'sorcery-points')!.remaining--;
      }
      const total = natural + 1;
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
              bonus: 1,
              result: total,
              formula: '1d4+1',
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
          stored?.abilityModifier ??
          modifier(abilityScore(c, item?.forge ? spellCastingAbility(c, spell) : c.spellAbility));
      action.reactionTo = parent!.id;
      action.counterSuccess = auto || natural + ability >= 10 + parentSlot;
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
      const reason = spell.effectTags.includes('telepathy')
        ? mentalWardReason(character, 'telepathy', c.id)
        : immunityReason(character, spell.condition, [...spell.effectTags, 'spell-effect']);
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
    if (spell.kind === 'utility' && !spell.condition && !curseItemId) action.targets = [];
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
              : `${c.spellAbility.toUpperCase()} ${modifier(abilityScore(c, c.spellAbility))} + biegłość ${bonus} + pozostałe ${c.spellBonus}`,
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
                : spell.id === 'eldritch-blast' && input.hadarBeam === index
                  ? -10
                  : spell.id === 'eldritch-blast' && input.repelBeams.includes(index)
                    ? 10
                    : 0,
            parts: [
              ...action.parts,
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
      const dice = Array.from({ length: part.count }, () => die(Number(part.sides)));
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
            disadvantage: input.metamagic === 'heightened' && target.id === input.targetIds[0],
            forcedSuccess: input.metamagic === 'careful' && input.protectedIds.includes(target.id),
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
  const level = (id: string) => c.progression?.classes.find((cl) => cl.classId === id)?.level ?? 0;
  if (action.sourceType === 'weapon') {
    if (action.maneuver && action.maneuver !== 'none' && action.maneuver !== 'Precision Attack') {
      const d = maneuverDie(c, action.maneuver, die);
      action.parts.push({ count: 1, sides: d.sides, bonus: 0, type: action.parts[0].type });
    }
    const w = c.weapons.find((w) => w.id === action.sourceId),
      target = state.characters.find((t) => t.id === action.targets?.[0]?.id);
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
    if (
      action.smiteSlot &&
      level('paladin') >= 2 &&
      w &&
      !w.ammunition &&
      Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10
    ) {
      const slot = c.slots[action.smiteSlot - 1];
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
    details: string[] = [];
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
  for (const [partIndex, part] of action.parts.entries()) {
    const scaled: DiceSpec = { ...part, count: part.count * (action.critical ? 2 : 1) };
    const results = Array.from({ length: scaled.count }, () => die(Number(part.sides)));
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
