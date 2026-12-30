import { finishSteps } from './spell-steps.js';
import { endRage, advanceTheft } from './martial-rules.js';
import { proficiency } from '../shared/characters.js';
import { vesselExit } from './origin-rules.js';
import { advanceCommands } from './domain-powers.js';
import { domainPower } from '../shared/domain-powers.js';
import { traitChoices } from '../shared/hit-traits.js';
import { designFor, designDie } from '../shared/designs.js';
import { bondTraining } from '../shared/bonds.js';
import { forms } from '../shared/called-forms.js';
import { wardDistance } from '../shared/ward-rules.js';
import { receiveDamage } from './combat-rules.js';
import { wardTime, wardDawn } from './ward.js';
import { tickTravel } from './travel.js';
import { armDawn } from './strikes.js';
import { expiredFlight } from './doses.js';
import { directPower } from './zone-powers.js';
import { handleCharge, shiftPlane } from './charge-reactions.js';
import { lightRule } from '../shared/item-light.js';
import { interruptRegrowth } from '../shared/regeneration.js';
import { losePart } from './injuries.js';
import { advanceRegeneration } from './regeneration.js';
import { mentalKinds, mentalWardReason } from '../shared/mind-ward.js';
import { syncMindRings } from './mind-rings.js';
import { ancestryKey } from '../shared/character-extras.js';
import { abilityScore, effectiveFeatures } from '../shared/character-extras.js';
import { beastForms } from '../shared/beast-forms.js';
import { itemActive } from '../shared/character-extras.js';
import { isIncapacitated } from './combat-rules.js';
import { guardBoundItems } from './character-actions.js';
import { advanceItemSummons } from './entity-lifecycle.js';
import { enterForm } from './wild-shape.js';
import { itemPools } from '../shared/magic-items.js';
import { growthErrors } from '../shared/growth.js';
import { xpThresholds } from '../shared/experience.js';
import { hitDieHealing } from '../shared/feat-development.js';
import { wildShape, advanceShapeTime } from './wild-shape.js';
import { applyBackgroundEquipment } from '../shared/background-equipment.js';
import { advanceUndeadTime } from './undead.js';
import { finishDevelopment } from './development.js';
import { developmentErrors, multiclassSkills } from '../shared/development.js';
import { applyStartingEquipment } from '../shared/starting-equipment.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { blankCharacter, characterSchema, modifier, type Character } from '../shared/characters.js';
import { removeSummon } from './entity-lifecycle.js';
import {
  progressionSchema,
  campaignSettingsSchema,
  type Progression,
} from '../shared/progression-schema.js';
import {
  applyProgression,
  blankRace,
  classes,
  races,
  validateProgression,
  classLevel,
} from '../shared/rule-packs.js';
import { generatedFeatures, profileHP } from '../shared/character-build.js';
import type { Campaign, Identity } from '../shared/model.js';
import { snapPosition } from '../shared/model.js';
import { ownCharacter } from './character-actions.js';
import { endConcentration, consumeAction, receiveHealing } from './combat-rules.js';
import { rollExpression } from '../shared/dice.js';
import { audit } from './rules-runtime.js';
import { RuleError } from './errors.js';
import { backgrounds } from '../shared/backgrounds.js';
export const manageSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum([
    'directPower',
    'absorb',
    'detonate',
    'returnPlane',
    'light',
    'injury',
    'breakCurse',
    'transformation',
    'calling',
    'order',
    'experience',
    'wildShape',
    'mindRing',
    'time',
    'build',
    'advance',
    'configure',
    'rest',
    'dawn',
    'traitMode',
    'resource',
    'portent',
    'summon',
    'dismiss',
    'settings',
    'import',
  ]),
  ringMode: z.enum(['invisible', 'consent', 'depart', 'probe']).default('consent'),
  zonePoint: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
  itemId: z.string().max(80).default(''),
  mentalKind: z.enum(mentalKinds).default('telepathy'),
  allowed: z.boolean().default(false),
  characterId: z.string().max(80).default(''),
  revision: z.number().int().nonnegative().optional(),
  name: z.string().trim().max(60).default(''),
  surname: characterSchema.shape.surname.optional(),
  portrait: characterSchema.shape.portrait.optional(),
  ownerId: z.string().max(80).optional(),
  plan: progressionSchema.optional(),
  abilities: characterSchema.shape.abilities.optional(),
  classId: z.string().max(80).default(''),
  hpValue: z.number().int().min(1).max(30).optional(),
  rest: z.enum(['short', 'long']).default('short'),
  hitDiceSpend: z.record(z.string(), z.number().int().min(0).max(20)).default({}),
  traitMode: z.enum(['on', 'off', 'fire', 'cold', 'lightning']).optional(),
  resourceId: z.string().max(80).default(''),
  minutes: z
    .number()
    .int()
    .min(1)
    .max(1440 * 120)
    .optional(),
  amount: z.number().int().min(1).max(1000).default(1),
  targetId: z.string().max(80).default(''),
  index: z.number().int().min(0).max(2).default(0),
  summon: z
    .object({
      name: z.string().trim().min(1).max(60),
      hp: z.number().int().min(1).max(9999),
      ac: z.number().int().min(1).max(30),
      speed: z.number().int().min(0).max(300),
      attack: z.number().int().min(-20).max(30),
      damage: z.string().max(100),
      mode: z.enum(['own', 'after-owner']),
      expiresOn: z.enum(['dismiss', 'concentration', 'long']),
    })
    .optional(),
  settings: campaignSettingsSchema.optional(),
  xpAmount: z
    .number()
    .int()
    .min(-1000000)
    .max(1000000)
    .refine((n) => n !== 0)
    .optional(),
  xpRecipients: z.array(z.string().max(80)).min(1).max(30).optional(),
  splitXP: z.boolean().default(true),
  xpReason: z.string().trim().max(160).default(''),
  character: characterSchema.optional(),
  recoverySlots: z.array(z.number().int().min(0).max(9)).length(9).optional(),
});
// Refined character schemas do not expose .shape in every Zod version.
export type ManageInput = z.infer<typeof manageSchema>;
function requireDM(person: Identity) {
  if (person.role !== 'dm')
    throw new RuleError('Tylko DM zarządza ustawieniami kampanii i świtem.');
}
function assertProfile(state: Campaign, p: Progression, c: Character, development = true) {
  const errors = [
    ...validateProgression(p, state.settings),
    ...(development ? developmentErrors(p, c.abilities) : []),
  ];
  if (p.classes.length > 1) {
    const ok: Record<string, boolean> = {
      barbarian: c.abilities.str >= 13,
      bard: c.abilities.cha >= 13,
      cleric: c.abilities.wis >= 13,
      druid: c.abilities.wis >= 13,
      fighter: c.abilities.str >= 13 || c.abilities.dex >= 13,
      monk: c.abilities.dex >= 13 && c.abilities.wis >= 13,
      paladin: c.abilities.str >= 13 && c.abilities.cha >= 13,
      ranger: c.abilities.dex >= 13 && c.abilities.wis >= 13,
      rogue: c.abilities.dex >= 13,
      sorcerer: c.abilities.cha >= 13,
      warlock: c.abilities.cha >= 13,
      wizard: c.abilities.int >= 13,
    };
    for (const cl of p.classes)
      if (!ok[cl.classId]) errors.push(`Niespełnione atrybuty multiclass: ${cl.classId}.`);
  }
  if (errors.length) throw new RuleError(errors.join(' '));
}
function fillHistory(
  state: Campaign,
  p: Progression,
  hpValue: number | undefined,
  die: (s: number) => number,
) {
  const count = p.classes.reduce((n, cl) => n + cl.level, 0);
  if (p.hpHistory.length === count) return;
  p.hpHistory = [];
  for (const cl of p.classes)
    for (let i = 0; i < cl.level; i++) {
      const sides = designDie(p, cl.classId, classes.find((c) => c.id === cl.classId)!.die);
      const first = p.hpHistory.length === 0;
      const method = first ? 'maximum' : state.settings.hpMethod;
      const value = first
        ? sides
        : method === 'average'
          ? sides / 2 + 1
          : method === 'roll'
            ? die(sides)
            : hpValue;
      if (!value) throw new RuleError('Podaj ręczny przyrost HP bez modyfikatora CON.');
      p.hpHistory.push({ classId: cl.classId, method, value });
    }
}
export function addToken(
  state: Campaign,
  c: Character,
  kind: 'hero' | 'creature' = 'hero',
  near?: string,
) {
  const token = state.scene.tokens.find((t) => t.id === near);
  const point = snapPosition(
    {
      x: (token?.x ?? state.scene.grid.size * 1.5) + state.scene.grid.size,
      y: token?.y ?? state.scene.grid.size * 2.5,
    },
    state.scene,
  );
  state.scene.tokens.push({
    id: c.id,
    name: c.name,
    subtitle: c.summon
      ? 'Summon · ' + (state.characters.find((ch) => ch.id === c.summon!.parentId)?.name ?? 'Gracz')
      : c.className,
    initials: c.name.slice(0, 2),
    kind,
    color: c.summon ? '#83b6ad' : '#a9adb8',
    ownerId: c.ownerId,
    ...point,
    revision: 0,
    visible: true,
  });
}
function restoreItem(
  state: Campaign,
  c: Character,
  event: 'short' | 'long' | 'dawn',
  die: (s: number) => number,
) {
  for (const item of c.inventory)
    for (const power of [item.transformation, item.calling])
      if (power && (power.recharge === event || (event === 'long' && power.recharge === 'short')))
        power.remaining = power.bond?.restoreDie
          ? Math.min(power.max, power.remaining + die(power.bond.restoreDie))
          : power.max;
  for (const item of c.inventory.flatMap(itemPools)) {
    const charges = item.charges;
    if (
      !charges ||
      item.quantity <= 0 ||
      (charges.recharge !== event && !(event === 'long' && charges.recharge === 'short'))
    )
      continue;
    delete charges.overdraws;
    const previous = charges.remaining;
    if (item.forge && !charges.recovery) {
      charges.remaining = Math.min(charges.max, previous + item.forge.restore);
      audit(
        state,
        c.name + ' · ' + item.name + ' · ' + charges.remaining + '/' + charges.max + ' ładunków.',
        [c.id],
      );
    } else if (charges.recovery) {
      let rolled;
      try {
        rolled = rollExpression(charges.recovery, die);
      } catch {
        throw new RuleError(`Nieprawidłowy wzór odnowienia: ${item.name}.`);
      }
      charges.remaining = Math.max(0, Math.min(charges.max, previous + Math.max(0, rolled.result)));
      audit(
        state,
        `${c.name}: ${item.name} — odnowiono ${charges.remaining - previous} ładunków.`,
        [c.id],
        { label: `Odnowienie: ${item.name}`, mode: 'normal', ...rolled },
      );
    } else {
      charges.remaining = charges.max;
      audit(state, `${c.name}: ${item.name} — ${charges.remaining}/${charges.max} ładunków.`, [
        c.id,
      ]);
    }
  }
}
export function manageCharacter(
  state: Campaign,
  person: Identity,
  input: ManageInput,
  die: (s: number) => number,
) {
  if (input.kind === 'time') {
    requireDM(person);
    if (state.combat.active) throw new RuleError('Upływ czasu poza walką. Zakończ najpierw walkę.');
    for (const a of state.characters)
      if (
        a.arcana.vessel === a.id &&
        a.arcana.minutes !== undefined &&
        (a.arcana.minutes -= input.minutes ?? 60) <= 0
      )
        vesselExit(state, a);
    advanceUndeadTime(state, input.minutes ?? 60);
    advanceCommands(state, input.minutes ?? 60, die);
    for (const c of state.characters) advanceTheft(c, input.minutes ?? 60);
    const rounds = (input.minutes ?? 60) * 10;
    const transformed = new Map(
      state.characters.map((c) => [c.id, Math.round((c.wildShape?.remainingMinutes ?? 0) * 10)]),
    );
    advanceShapeTime(state, input.minutes ?? 60);
    for (const c of state.characters)
      advanceRegeneration(state, c, Math.max(0, rounds - (transformed.get(c.id) ?? 0)), die);
    for (const c of state.characters) tickTravel(state, c, rounds, die);
    for (const c of state.characters) wardTime(c, rounds);
    advanceItemSummons(state, rounds);
    const expired = state.combat.effects.filter(
      (e) => e.expiresRound !== null && e.expiresRound - state.combat.round <= rounds,
    );
    for (const con of [...state.combat.concentrations])
      if (con.expiresRound !== null && con.expiresRound - state.combat.round <= rounds)
        endConcentration(state, con.actorId, 'upłynął czas');
    state.combat.effects = state.combat.effects.filter((e) => !expired.some((x) => x.id === e.id));
    expiredFlight(state, expired, die);
    for (const e of state.combat.effects) if (e.expiresRound !== null) e.expiresRound -= rounds;
    for (const con of state.combat.concentrations)
      if (con.expiresRound !== null) con.expiresRound -= rounds;
    state.combat.zones = state.combat.zones.filter(
      (z) => z.expiresRound === null || z.expiresRound - state.combat.round > rounds,
    );
    for (const zone of state.combat.zones)
      if (zone.expiresRound !== null) zone.expiresRound -= rounds;
    finishSteps(state, die);
    audit(state, `DM: upłynęło ${input.minutes ?? 60} minut. Efekty czasowe zaktualizowane.`);
    return;
  }
  if (input.kind === 'experience') {
    requireDM(person);
    const ids = [...new Set(input.xpRecipients ?? [])];
    if (!input.xpAmount || !ids.length) throw new RuleError('Podaj pulę XP i wybierz postacie.');
    const recipients = ids.map((id) => state.characters.find((c) => c.id === id));
    if (
      recipients.some(
        (c) =>
          !c ||
          c.summon ||
          c.familiar ||
          !state.scene.tokens.some((t) => t.id === c.id && t.kind === 'hero'),
      )
    )
      throw new RuleError('XP można przyznać postaciom drużyny, nie przywołańcom ani potworom.');
    const each = input.splitXP ? Math.trunc(input.xpAmount / ids.length) : input.xpAmount;
    if (!each) throw new RuleError('Pula XP jest mniejsza niż liczba postaci.');
    if (each < 0 && !input.xpReason) throw new RuleError('Podaj powód korekty XP.');
    if (recipients.some((c) => c!.experience + each < 0 || c!.experience + each > 1000000000))
      throw new RuleError('Przekroczony limit XP.');
    for (const c of recipients) {
      c!.experience += each;
      c!.revision++;
    }
    audit(
      state,
      `XP: ${each} dla każdej z postaci: ${recipients.map((c) => c!.name).join(', ')}.${input.splitXP && input.xpAmount % ids.length ? ` Reszta puli: ${input.xpAmount % ids.length} XP (nieprzyznana).` : ''}${input.xpReason ? ` ${input.xpReason}` : ''}`,
      ids,
    );
    return;
  }
  if (input.kind === 'settings') {
    requireDM(person);
    if (!input.settings) throw new RuleError('Brak ustawień.');
    if (input.settings.advancement === 'xp' && state.settings.advancement !== 'xp') {
      for (const c of state.characters.filter((c) => !c.summon && !c.familiar)) {
        const minimum = xpThresholds[c.level - 1];
        if (c.experience < minimum) {
          c.experience = minimum;
          c.revision++;
        }
      }
    }
    state.settings = input.settings;
    return;
  }
  if (input.kind === 'dawn') {
    requireDM(person);
    for (const pet of [...state.characters]) {
      const link = pet.summon;
      if (
        link?.itemSource &&
        state.characters
          .find((x) => x.id === link.parentId)
          ?.inventory.find((i) => i.id === link.itemSource)?.calling?.bond?.end === 'dawn'
      )
        removeSummon(state, pet.id);
    }
    for (const c of state.characters) {
      wardDawn(c, die);
      armDawn(state, c, die);
      restoreItem(state, c, 'dawn', die);
      for (const item of c.inventory) {
        if (!item.quantity || (item.requiresAttunement ? !item.attuned : !itemActive(item)))
          continue;
        for (const f of item.features) {
          const event = f.dawnAppearance;
          if (!event || !f.enabled || f.exceptRace === ancestryKey(c)) continue;
          const beard = event.trait.toLowerCase() === 'broda';
          if (beard && c.beard === 'unable') continue;
          const result = die(100),
            success = result <= event.chance;
          let outcome = 'bez zmian';
          if (success) {
            if (beard) {
              c.beard = c.beard === 'full' || c.beard === 'thick' ? 'thick' : 'full';
              outcome = c.beard === 'full' ? 'wyrasta pełna broda' : 'broda staje się gęstsza';
            } else {
              c.appearanceChanges = [
                ...new Set([...(c.appearanceChanges ?? []), event.trait]),
              ].slice(-40);
              outcome = event.trait;
            }
          }
          const label = 'Świt · ' + item.name;
          audit(
            state,
            c.name + ' · ' + label + ' · ' + event.trait + ' (' + event.chance + '%) · ' + outcome,
            [c.id],
            {
              label,
              mode: 'normal',
              dice: [result],
              bonus: 0,
              result,
              formula: '1d100',
              groups: [{ label: 'Świt', sides: 100, dice: [result], bonus: 0, sign: 1 }],
            },
          );
        }
      }
      for (const r of c.resources) if (r.recharge === 'dawn') r.remaining = r.max;
      c.revision++;
    }
    audit(state, 'DM rozpoczął nowy świt. Odnowienia dzienne zostały rozliczone.');
    return;
  }
  if (input.kind === 'build') {
    if (!input.plan || !input.name) throw new RuleError('Uzupełnij imię i plan postaci.');
    if (state.characters.length >= 50) throw new RuleError('Limit 50 kart.');
    const owner = person.role === 'dm' ? (input.ownerId ?? person.id) : person.id;
    if (!state.identities.some((p) => p.id === owner))
      throw new RuleError('Nieprawidłowy właściciel.');
    const c = blankCharacter(randomUUID(), owner, input.name);
    c.surname = input.surname ?? '';
    c.portrait = input.portrait ?? '';
    if (input.abilities) c.abilities = input.abilities;
    c.progression = structuredClone(input.plan);
    c.progression.hpHistory = [];
    assertProfile(state, c.progression, c, false);
    fillHistory(state, c.progression, input.hpValue, die);
    applyProgression(c);
    const race = races.find((r) => r.id === c.progression!.raceId) ?? blankRace;
    c.speed =
      (designFor(c.progression, 'race', race.id)?.speed ??
        race.speed + (race.id === 'elf' && c.progression.subraceId === 'wood' ? 5 : 0)) +
      (c.progression.feats.includes('mobile') ? 10 : 0);
    c.languages = race.languages;
    const first = classes.find((i) => i.id === c.progression!.classes[0].classId)!;
    c.saveProficiencies = first.saves;
    c.proficiencies.armor = first.armor;
    c.proficiencies.weapons = first.weapons;
    c.spellAbility = first.spell ?? 'int';
    for (const key of c.progression.choices.skills ?? []) c.skillRanks[key] = 1;
    const background = backgrounds.find((b) => b.id === c.progression?.choices.background?.[0]);
    if (background) {
      c.background = background.name;
      for (const key of c.progression.choices.backgroundSkills ?? background.skills)
        c.skillRanks[key] = 1;
    }
    finishDevelopment(c);
    applyProgression(c);
    assertProfile(state, c.progression, c);
    generatedFeatures(c);
    c.hp = { max: profileHP(c), current: profileHP(c), temp: 0 };
    // Examples remain an explicit library choice; a class does not learn the entire library.
    c.size =
      designFor(c.progression, 'race', race.id)?.size ??
      (['halfling', 'gnome'].includes(race.id) ? 'small' : 'medium');
    applyStartingEquipment(c, c.progression.choices.startingEquipment?.[0] ?? 'standard');
    applyBackgroundEquipment(c);
    if (domainPower(c, 'portent'))
      c.portents = Array.from({ length: domainPower(c, 'morePortent') ? 3 : 2 }, () => die(20));
    c.experience = xpThresholds[c.level - 1];
    state.characters.push(characterSchema.parse(c));
    addToken(state, c);
    audit(state, `Utworzono ${c.name}: ${c.className}.`, [c.id]);
    return c.id;
  }
  if (input.kind === 'import') {
    if (state.combat.active) throw new RuleError('Import szkicu wykonaj poza walką.');
    if (!input.character) throw new RuleError('Brak karty do importu.');
    const previous = input.characterId ? ownCharacter(state, person, input.characterId) : null;
    if (previous && input.revision !== previous.revision)
      throw new RuleError('Karta zmieniła się od otwarcia importu.');
    if (!previous && state.characters.length >= 50) throw new RuleError('Limit 50 kart.');
    const c = characterSchema.parse({
      ...input.character,
      id: previous?.id ?? randomUUID(),
      ownerId: previous?.ownerId ?? person.id,
      revision: (previous?.revision ?? -1) + 1,
      summon: previous?.summon ?? null,
    });
    if (c.progression) assertProfile(state, c.progression, c);
    if (previous) {
      guardBoundItems(previous, c);
      state.characters[state.characters.indexOf(previous)] = c;
      const token = state.scene.tokens.find((t) => t.id === c.id);
      if (token) {
        token.name = c.name;
        token.initials = c.name.slice(0, 2);
        token.subtitle = c.className;
      }
    } else {
      state.characters.push(c);
      addToken(state, c);
    }
    audit(state, `${c.name}: zaimportowano lokalną kartę.`, [c.id]);
    return c.id;
  }
  const soulWearer =
    input.kind === 'mindRing' && input.ringMode === 'depart'
      ? state.characters.find(
          (w) =>
            w.id === input.characterId &&
            w.inventory.some(
              (i) => i.id === input.itemId && i.mindState?.soul?.ownerId === person.id,
            ),
        )
      : undefined;
  const c = soulWearer ?? ownCharacter(state, person, input.characterId);
  if (input.kind === 'directPower') {
    if (input.revision !== c.revision) throw new RuleError('Odśwież kartę.');
    directPower(state, c, input.itemId, input.targetId, die, input.zonePoint);
    return c.id;
  }
  if (input.kind === 'absorb' || input.kind === 'detonate' || input.kind === 'returnPlane') {
    if (input.revision !== c.revision) throw new RuleError('Odśwież kartę postaci.');
    if (input.kind === 'returnPlane') {
      requireDM(person);
      if (!c.plane) throw new RuleError('Postać jest na mapie.');
      if (c.arcana.vessel) vesselExit(state, c);
      else {
        delete c.arcana.hell;
        shiftPlane(state, c, '');
      }
    } else handleCharge(state, c, input.itemId, input.targetId, input.kind, die);
    return c.id;
  }
  if (input.kind === 'light') {
    if (input.revision !== c.revision) throw new RuleError('Odśwież kartę postaci.');
    const item = c.inventory.find((i) => i.id === input.itemId);
    const rule = item && lightRule(c, item);
    if (!item || !rule || rule.cost === 'always')
      throw new RuleError('Nie można przełączyć tego światła.');
    consumeAction(state, c, rule.cost);
    item.lit = !item.lit;
    c.revision++;
    if (state.combat.active) state.combat.revision++;
    audit(
      state,
      c.name + ' · ' + item.name + (item.lit ? ' · zapalono światło' : ' · zgaszono światło'),
      [c.id],
    );
    return c.id;
  }
  if (input.kind === 'injury') {
    requireDM(person);
    if (input.revision !== c.revision) throw new RuleError('Odśwież kartę postaci.');
    if (!input.targetId) {
      if (!input.name) throw new RuleError('Podaj utraconą część ciała.');
      losePart(state, c, input.name, die);
    } else {
      const wound = c.injuries?.find((i) => i.id === input.targetId);
      if (!wound) throw new RuleError('Nie znaleziono urazu.');
      if (input.name) wound.part = input.name;
      else c.injuries = c.injuries?.filter((i) => i.id !== wound.id);
      audit(
        state,
        c.name + ' · ' + (input.name ? 'Określono uraz' : 'Usunięto uraz') + ' · ' + wound.part,
        [c.id],
      );
      c.revision++;
    }
    return;
  }
  if (input.kind === 'mindRing') {
    if (input.ringMode === 'probe') requireDM(person);
    const item = c.inventory.find(
      (i) => i.id === input.itemId && i.features.some((f) => f.enabled && f.mindShielding),
    );
    if (!item) throw new RuleError('Brak pierścienia osłony umysłu.');
    item.mindState ??= {
      invisible: false,
      allowedSenders: [],
      soul: null,
      releasedSoulId: '',
      lastLivingWearer: '',
    };
    if (input.ringMode === 'depart') {
      if (person.role !== 'dm' && item.mindState.soul?.ownerId !== person.id)
        throw new RuleError('Tylko właściciel duszy lub MG może wybrać odejście.');
      item.mindState.releasedSoulId = item.mindState.soul?.actorId ?? '';
      item.mindState.soul = null;
    } else {
      if (!itemActive(item) || c.lifeState === 'dead' || c.wildShape)
        throw new RuleError('Wyposaż i dostrój pierścień.');
      if (input.ringMode === 'invisible') {
        consumeAction(state, c, 'action');
        item.mindState.invisible = !item.mindState.invisible;
      }
      if (input.ringMode === 'consent') {
        if (!state.characters.some((t) => t.id === input.targetId))
          throw new RuleError('Nie ma takiej jednostki.');
        item.mindState.allowedSenders = item.mindState.allowedSenders.filter(
          (id) => id !== input.targetId,
        );
        if (input.allowed) {
          if (item.mindState.allowedSenders.length >= 100)
            throw new RuleError('Limit zgód na telepatię.');
          item.mindState.allowedSenders.push(input.targetId);
        }
      }
      if (input.ringMode === 'probe') {
        requireDM(person);
        const reason = mentalWardReason(c, input.mentalKind, input.targetId);
        audit(
          state,
          c.name +
            ' · ' +
            input.mentalKind +
            ' · ' +
            (reason ?? 'Ochrona nie blokuje tej interakcji'),
          [c.id],
        );
      }
    }
    c.revision++;
    syncMindRings(state);
    return c.id;
  }

  if (input.revision !== undefined && c.revision !== input.revision)
    throw new RuleError('Karta zmieniła się. Spróbuj ponownie.');
  if (input.kind === 'breakCurse') {
    requireDM(person);
    const item = c.inventory.find((i) => i.id === input.targetId);
    if (!item?.curse) throw new RuleError('Brak klątwy.');
    delete item.curse;
    item.tags = item.tags?.filter((t) => t !== 'cursed' && !t.startsWith('curse-'));
    c.revision++;
    audit(state, c.name + ' · MG zdjął klątwę z ' + item.name, [c.id]);
    return;
  }
  if (input.kind === 'order') {
    const pet = state.characters.find(
      (p) => p.id === input.targetId && p.summon?.parentId === c.id,
    );
    const b = c.inventory.find((i) => i.id === pet?.summon?.itemSource)?.calling?.bond;
    if (
      !pet?.summon ||
      !b ||
      pet.summon.controllerId !== c.ownerId ||
      !input.name ||
      isIncapacitated(state, c.id)
    )
      throw new RuleError('Nie możesz wydać tego polecenia.');
    if (b.range && wardDistance(state, c.id, pet.id) > b.range + 0.01)
      throw new RuleError('Poza zasięgiem rozkazu.');
    if (b.order === 'bonus') consumeAction(state, c, 'bonus');
    else if (state.combat.active && state.combat.currentId !== c.id)
      throw new RuleError('Poczekaj na swoją turę.');
    pet.summon.order = input.name;
    pet.revision++;
    c.revision++;
    audit(state, c.name + ' → ' + pet.name + ' · ' + input.name, [c.id, pet.id]);
    return;
  }
  const relic = c.inventory.find((i) => i.id === input.targetId);
  const power =
    input.kind === 'transformation' || input.kind === 'calling' ? relic?.[input.kind] : undefined;
  const b = power?.bond;
  let template = input.kind === 'calling' ? power?.template : undefined;
  let profile = power && Object.hasOwn(forms, power.form) ? forms[power.form] : undefined;
  const focus = (id: string) => {
    endConcentration(state, c.id);
    c.concentration = relic!.name;
    state.combat.concentrations.push({
      id,
      actorId: c.id,
      label: relic!.name,
      spellId: 'relic-focus',
      tags: ['bond:' + relic!.id],
      durationText: power!.minutes + ' min',
      targetIds: [],
      area: null,
      expiresRound: b?.end === 'time' ? state.combat.round + power!.minutes * 10 : null,
    });
  };
  const beast = beastForms.find((f) => f.id === power?.form);
  if (input.kind === 'calling' || input.kind === 'transformation') {
    if (!relic || !power || (!beast && !template) || !itemActive(relic))
      throw new RuleError('Wyposaż i w razie potrzeby dostrój przedmiot z wybraną mocą.');
    if (
      !power.remaining ||
      c.wildShape ||
      !c.hp.current ||
      c.lifeState === 'dead' ||
      isIncapacitated(state, c.id)
    )
      throw new RuleError('Brak użyć lub postać nie może teraz aktywować przedmiotu.');
    if (b?.wait) throw new RuleError('Przedmiot jeszcze się odnawia.');
    if (b?.training === 'wind' && !bondTraining(c, b))
      throw new RuleError('Wymagana biegłość w instrumencie dętym.');
    if (b?.buildDays) {
      if (state.combat.active) throw new RuleError('Budowa wymaga czasu poza walką.');
      if (b.building) throw new RuleError('Trwa budowa.');
      if (!b.progress) {
        if ((c.slots[b.slotLevel - 1]?.max ?? 0) < b.slotCount) {
          if (!b.backlash) throw new RuleError('Brak wymaganych slotów.');
          receiveDamage(
            state,
            c,
            Array.from({ length: b.backlash }, () => die(6)).reduce((a, v) => a + v),
            () => die(20),
            'psychic',
            false,
            true,
          );
          audit(state, 'Brak wymaganych slotów · ' + b.backlash + 'k6 psychicznych', [c.id]);
          return;
        }
        if (c.money.gp < b.gold) throw new RuleError('Za mało złota.');
        c.money.gp -= b.gold;
        b.building = b.buildDays * 14400;
        b.progress = 1;
        c.revision++;
        audit(state, 'Rozpoczęto budowę · ' + b.buildDays + ' dni · ' + b.gold + ' gp', [c.id]);
        return;
      }
    }
    if (input.kind === 'transformation') {
      consumeAction(state, c, power.cost);
      power.remaining--;
      if (b?.control === 'focus') focus(randomUUID());
      if (b?.days) b.wait = b.days * 14400;
      enterForm(state, c, beast!, power.minutes, relic.id);
      return;
    }
    if (
      !b?.parallel &&
      state.characters.some((p) => p.summon?.parentId === c.id && p.summon.itemSource === relic.id)
    )
      throw new RuleError('Ten przedmiot ma już aktywne przywołanie.');
  }
  if (input.kind === 'wildShape') {
    const was = c.wildShape?.itemSource;
    wildShape(state, c, input.classId);
    if (
      was &&
      !c.wildShape &&
      state.combat.concentrations.some((x) => x.actorId === c.id && x.tags?.includes('bond:' + was))
    )
      endConcentration(state, c.id);
    return;
  }
  if (['advance', 'configure'].includes(input.kind)) {
    if (c.wildShape) throw new RuleError('Zakończ Wild Shape przed rozwojem postaci.');
    if (state.combat.active) throw new RuleError('Rozwój postaci jest dostępny poza walką.');
    const p = structuredClone(input.plan ?? c.progression);
    if (!p) throw new RuleError('Najpierw zdefiniuj klasy postaci.');
    if (
      state.settings.advancement === 'xp' &&
      p.classes.reduce((n, cl) => n + cl.level, 0) > c.level &&
      c.experience < xpThresholds[Math.min(19, p.classes.reduce((n, cl) => n + cl.level, 0) - 1)]
    )
      throw new RuleError('Brakuje XP do następnego poziomu.');
    if (input.kind === 'advance') {
      const old = c.progression;
      if (!old) throw new RuleError('Najpierw zdefiniuj klasy.');
      if (p.classes.reduce((n, cl) => n + cl.level, 0) !== c.level + 1)
        throw new RuleError('Awans zwiększa łączny poziom dokładnie o 1.');
      if (old.classes.some((v, i) => p.classes[i]?.classId !== v.classId))
        throw new RuleError('Awans nie zmienia kolejności wcześniejszych klas.');
      for (const key of [...multiclassSkills(old).map((v) => v.key), 'multiInstrument']) {
        if (old.choices[key]?.length && p.choices[key]?.[0] !== old.choices[key][0])
          throw new RuleError('Awans nie zmienia wybranej biegłości multiklasy.');
      }
      for (const d of old.designs ?? [])
        if (JSON.stringify(designFor(p, d.type, d.base)) !== JSON.stringify(d))
          throw new RuleError('Nie można zmienić wzorca podczas awansu.');
      for (const cl of old.classes) {
        const next = p.classes.find((n) => n.classId === cl.classId);
        if (cl.subclassId && next?.subclassId !== cl.subclassId)
          throw new RuleError('Podklasa jest już wybrana. Zwykły awans jej nie zmienia.');
        if (!next || next.level < cl.level || next.level > cl.level + 1)
          throw new RuleError('Nie można usuwać ani obniżać wcześniejszych klas.');
      }
      for (const k of ['hunt3', 'hunt7', 'hunt11', 'hunt15'])
        if (old.choices[k]?.[0] && p.choices[k]?.[0] !== old.choices[k][0])
          throw new RuleError('Awans nie zmienia wcześniejszych wyborów Łowcy.');
      const growth = growthErrors(p, c.abilities, old);
      if (growth.length) throw new RuleError(growth[0]);
      p.hpHistory = structuredClone(old.hpHistory);
      const gained = p.classes.find(
        (cl) => cl.level > (old.classes.find((o) => o.classId === cl.classId)?.level ?? 0),
      )!;
      if (!gained) throw new RuleError('Wybierz jedną klasę zdobywanego poziomu.');
      const sides = designDie(p, gained.classId, classes.find((i) => i.id === gained.classId)!.die),
        method = state.settings.hpMethod;
      const value =
        method === 'average' ? sides / 2 + 1 : method === 'roll' ? die(sides) : input.hpValue;
      if (!value) throw new RuleError('Podaj przyrost HP.');
      p.hpHistory.push({ classId: gained.classId, method, value });
      if (method === 'roll')
        audit(state, `${c.name}: kość HP przy awansie.`, [c.id], {
          label: 'Awans · HP',
          dice: [value],
          bonus: modifier(abilityScore(c, 'con')),
          result: Math.max(1, value + modifier(abilityScore(c, 'con'))),
          mode: 'normal',
          formula: `1d${sides} + CON`,
          groups: [
            { label: 'HP', sides, dice: [value], bonus: modifier(abilityScore(c, 'con')), sign: 1 },
          ],
        });
    } else fillHistory(state, p, input.hpValue, die);
    const missing = c.hp.max - c.hp.current;
    c.surname = input.surname ?? c.surname;
    c.portrait = input.portrait ?? c.portrait;
    const previousDevelopment = c.progression;
    c.progression = p;
    assertProfile(state, p, c, false);
    finishDevelopment(c, previousDevelopment);
    assertProfile(state, p, c);
    applyProgression(c);
    generatedFeatures(c);
    c.hp.max = profileHP(c);
    c.hp.current = Math.max(0, c.hp.max - missing);
    if (!c.hp.current) interruptRegrowth(c);
    c.revision++;
    const token = state.scene.tokens.find((t) => t.id === c.id);
    if (token) token.subtitle = c.className;
    audit(state, `${c.name}: ${c.className}, maksimum HP ${c.hp.max}.`, [c.id]);
    return c.id;
  }
  if (input.kind === 'rest') {
    if (state.combat.active) throw new RuleError('Odpoczynek jest dostępny poza walką.');
    delete c.turnUses.boarEndure;
    if (input.rest === 'long' && c.recoveryPenalty) c.recoveryPenalty--;
    const host = state.characters.find(
      (v) => v.id === c.arcana.vessel && domainPower(v, 'sanctuary'),
    );
    const sanctuary =
      input.rest === 'short' && host && c.plane?.name === 'Genie’s Vessel' ? proficiency(host) : 0;
    const elapsed = input.rest === 'short' ? (sanctuary ? 100 : 600) : 4800;
    if (c.arcana.minutes !== undefined && (c.arcana.minutes -= elapsed / 10) <= 0)
      vesselExit(state, c);
    if (input.rest === 'short' && domainPower(c, 'natureRest'))
      c.turnUses.naturalRecovery = 'ready';
    else delete c.turnUses.naturalRecovery;
    if (sanctuary) audit(state, c.name + ' · Sanctuary Vessel · odpoczynek 10 minut', [c.id]);
    for (const k of [...state.combat.concentrations])
      if (
        k.actorId === c.id &&
        k.tags?.some((t) => t.startsWith('domain-')) &&
        k.expiresRound !== null
      ) {
        if (k.expiresRound <= state.combat.round + elapsed)
          endConcentration(state, c.id, 'odpoczynek');
        else k.expiresRound -= elapsed;
      }
    state.combat.effects = state.combat.effects.filter((e) => {
      if (
        e.sourceId !== c.id ||
        !e.tags.some((t) => t.startsWith('domain-')) ||
        e.expiresRound === null
      )
        return true;
      e.expiresRound -= elapsed;
      return e.expiresRound > state.combat.round;
    });
    if (input.rest === 'long')
      state.combat.effects = state.combat.effects.filter(
        (e) => !(e.sourceId === c.id && e.tags.includes('thought-lock')),
      );
    tickTravel(state, c, elapsed, die, input.rest === 'long');
    wardTime(c, elapsed);
    delete c.hp.restOnly;
    if (input.rest === 'short')
      for (const hd of c.hitDice) {
        const count = input.hitDiceSpend[hd.classId] ?? 0;
        if (count > hd.remaining) throw new RuleError('Za mało kości wytrzymałości.');
        for (let i = 0; i < count; i++) {
          const value = die(hd.sides),
            recovery = hitDieHealing(c, value),
            heal = recovery.amount;
          c.hp.current = Math.min(c.hp.max, c.hp.current + heal);
          audit(state, `${c.name}: short rest · kość wytrzymałości.`, [c.id], {
            label: 'Short rest · leczenie',
            detail:
              [
                recovery.minimum ? `Durable: minimum ${recovery.minimum} HP przed mnożnikiem.` : '',
                effectiveFeatures(c).some((f) => f.doubleHitDieHealing)
                  ? 'Wyposażenie: podwojone leczenie kością wytrzymałości.'
                  : '',
              ]
                .filter(Boolean)
                .join(' ') || undefined,
            dice: [value],
            bonus: modifier(abilityScore(c, 'con')),
            result: heal,
            mode: 'normal',
            formula: `1d${hd.sides} + CON${recovery.minimum ? ` (min. ${recovery.minimum} HP)` : ''}`,
            groups: [
              {
                label: 'Kość wytrzymałości',
                sides: hd.sides,
                dice: [value],
                bonus: modifier(abilityScore(c, 'con')),
                sign: 1,
              },
            ],
          });
        }
        hd.remaining -= count;
      }
    else {
      if (c.hp.current === 0)
        throw new RuleError('Long rest wymaga co najmniej 1 HP na początku odpoczynku.');
      c.hp.current = c.hp.max;
      c.hp.temp = 0;
      c.slots.forEach((s) => (s.remaining = s.max));
      let budget = Math.max(1, Math.floor(c.hitDice.reduce((n, d) => n + d.max, 0) / 2));
      for (const hd of c.hitDice) {
        const amount = Math.min(budget, hd.max - hd.remaining);
        hd.remaining += amount;
        budget -= amount;
      }
      endConcentration(state, c.id, 'zakończona odpoczynkiem');
      endRage(c);
      c.domainTargets.fatigue = String(Math.max(0, Number(c.domainTargets.fatigue || 0) - 1));
      if (domainPower(c, 'tranquil')) c.domainTargets.tranquil = 'active';
      c.flight.active = false;
      if (domainPower(c, 'portent')) {
        c.portents = Array.from({ length: domainPower(c, 'morePortent') ? 3 : 2 }, () => die(20));
        audit(state, `${c.name}: nowe Portent.`, [c.id], {
          label: 'Portent',
          dice: c.portents,
          bonus: 0,
          result: c.portents.reduce((a, b) => a + b, 0),
          mode: 'normal',
          formula: `${c.portents.length}d20`,
          groups: [
            {
              label: 'Przepowiednie (oddzielne wyniki)',
              sides: 20,
              dice: c.portents,
              bonus: 0,
              sign: 1,
            },
          ],
        });
      }
    }
    delete c.arcana.resistLocked;
    delete c.arcana.escape;
    delete c.arcana.eye;
    if (input.rest === 'long') {
      c.arcana.channels = 0;
      c.arcana.ward = null;
      c.arcana.gazed = [];
      c.arcana.immuneCharm = [];
    }
    const restEffects = state.combat.effects.filter(
      (e) => e.actorId === c.id && e.dose?.kind === 'flying',
    );
    const restRounds = elapsed;
    state.combat.effects = state.combat.effects.filter(
      (e) =>
        !(e.actorId === c.id && e.tags.includes('stench')) &&
        !(e.sourceId === c.id && e.tags.includes('stench-aura')),
    );
    advanceTheft(c, elapsed / 10);
    state.combat.effects = state.combat.effects.filter((e) => {
      if (e.actorId !== c.id || !e.tags.includes('potion') || e.expiresRound == null) return true;
      e.expiresRound -= restRounds;
      return e.expiresRound > state.combat.round;
    });
    expiredFlight(state, restEffects, die);
    finishSteps(state, die);
    advanceRegeneration(state, c, restRounds, die);
    if (sanctuary && Object.values(input.hitDiceSpend).some((n) => n > 0)) {
      receiveHealing(state, c, sanctuary);
      audit(state, c.name + ' · Sanctuary Vessel +' + sanctuary + ' PŻ', [c.id]);
    }
    c.pactSlots.remaining = c.pactSlots.max;
    for (const r of c.resources)
      if (r.recharge === 'short' || (input.rest === 'long' && r.recharge === 'long')) {
        r.remaining = r.max;
        r.active = false;
      }
    if (input.rest === 'long' && c.arcana.wish) {
      c.arcana.wish--;
      const wish = c.resources.find((r) => r.id === 'wish');
      if (wish && c.arcana.wish) wish.remaining = 0;
    }
    restoreItem(state, c, input.rest, die);
    if (input.rest === 'long')
      for (const pet of [...state.characters].filter(
        (p) => p.summon?.parentId === c.id && p.summon.expiresOn === 'long',
      ))
        removeSummon(state, pet.id);
    c.revision++;
    audit(
      state,
      `${c.name}: ${input.rest === 'short' ? 'short rest' : 'long rest'} — zasoby odnowione. Świt jest osobnym zdarzeniem.`,
      [c.id],
    );
    return;
  }
  if (input.kind === 'portent') {
    const value = c.portents[input.index],
      target = state.scene.tokens.find(
        (t) => t.id === input.targetId && (person.role === 'dm' || t.visible),
      );
    if (!value || !target) throw new RuleError('Wybierz dostępną przepowiednię i widoczny cel.');
    if (state.replacements.some((r) => r.targetId === target.id))
      throw new RuleError('Ten cel ma już zadeklarowane Portent.');
    if (state.combat.active && c.turnUses.portent)
      throw new RuleError('Portent już użyte w tej turze.');
    if (state.combat.active) c.turnUses.portent = 'used';
    state.replacements.push({ id: randomUUID(), sourceId: c.id, targetId: target.id, value });
    c.portents.splice(input.index, 1);
    c.revision++;
    audit(state, `${c.name}: przed rzutem zadeklarowano Portent ${value} → ${target.name}.`, [
      c.id,
      target.id,
    ]);
    return;
  }
  if (input.kind === 'traitMode') {
    const t = traitChoices(c).find((x) => x.id === input.resourceId),
      mode = input.traitMode;
    if (!t || !mode || (!t.elements && !['on', 'off'].includes(mode)))
      throw new RuleError('Niedostępna zdolność lub tryb.');
    c.autoTraits[t.id] = mode;
    if (mode !== 'off' && ['hadar', 'repel'].includes(t.id))
      c.autoTraits[t.id === 'hadar' ? 'repel' : 'hadar'] = 'off';
    c.revision++;
    return;
  }
  if (input.kind === 'resource') {
    const r = c.resources.find((r) => r.id === input.resourceId);
    if (!r) throw new RuleError('Nie ma takiego zasobu.');
    if (r.id === 'natural-recovery' && c.turnUses.naturalRecovery !== 'ready')
      throw new RuleError('Najpierw ukończ krótki odpoczynek.');
    if (r.id === 'rage' && c.rage.active) {
      consumeAction(state, c, 'bonus');
      endRage(c);
      r.active = false;
      c.revision++;
      audit(state, `${c.name}: zakończono Rage.`, [c.id]);
      return;
    }
    if (r.id === 'elemental-gift' && c.flight.active) {
      c.flight.active = false;
      r.active = false;
      c.revision++;
      return;
    }
    if (r.remaining < input.amount) throw new RuleError('Za mało użyć zasobu.');
    if (r.id === 'rage' && c.armor.category === 'heavy')
      throw new RuleError('Zdejmij ciężki pancerz, aby korzystać z korzyści Rage.');
    consumeAction(state, c, r.cost);
    r.remaining -= input.amount;
    if (r.id === 'wholeness')
      receiveHealing(state, c, 3 * (domainPower(c, 'wholeBody')?.rank ?? classLevel(c, 'monk')));
    if (r.id === 'rage') {
      endConcentration(state, c.id, 'zakończona przez Rage');
      if (domainPower(c, 'frenzy') && c.autoTraits.frenzy === 'on')
        c.domainTargets.frenzyStart = String(state.combat.round);
      if (domainPower(c, 'attuneSpirit') && c.domainTargets.attuneSpirit === 'Orzeł') {
        c.flight.active = true;
        c.domainTargets.totemFlight = 'yes';
      }
      c.rage = { active: true, startedRound: state.combat.round, attacked: false, damaged: false };
      r.active = true;
    }
    if (r.id === 'second-wind') {
      const roll = die(10),
        amount = roll + classLevel(c, 'fighter');
      receiveHealing(state, c, amount);
      audit(state, `${c.name}: Second Wind.`, [c.id], {
        label: 'Second Wind',
        dice: [roll],
        bonus: classLevel(c, 'fighter'),
        result: amount,
        mode: 'normal',
        formula: `1d10 + ${classLevel(c, 'fighter')}`,
        groups: [
          { label: 'Leczenie', sides: 10, dice: [roll], bonus: classLevel(c, 'fighter'), sign: 1 },
        ],
      });
    }
    if (r.id === 'action-surge') {
      if (domainPower(c, 'chargeStep')) c.turnUses.chargeStep = 'ready';
      const actor = state.combat.actors.find((a) => a.id === c.id);
      if (actor) {
        if (actor.action) throw new RuleError('Najpierw wykorzystaj obecną akcję.');
        actor.action = true;
        delete c.turnUses.incarnation;
        actor.attackAction = false;
        actor.attacks = c.attacksPerAction;
      }
    }
    if (r.id === 'elemental-gift') {
      c.flight = {
        active: true,
        expiresRound: state.combat.active ? state.combat.round + 100 : null,
      };
      r.active = true;
    }
    if (r.id === 'arcane-recovery' || r.id === 'natural-recovery') {
      if (state.combat.active || !input.recoverySlots)
        throw new RuleError('Wybierz odzyskiwane sloty po short rest.');
      const cost = input.recoverySlots.reduce((n, v, i) => n + v * (i + 1), 0);
      if (
        cost >
          Math.ceil(
            (r.id === 'natural-recovery'
              ? (domainPower(c, 'natureRest')?.rank ?? 0)
              : classLevel(c, 'wizard')) / 2,
          ) ||
        !cost ||
        input.recoverySlots.slice(5).some(Boolean)
      )
        throw new RuleError('Nieprawidłowe kręgi odzyskiwania.');
      if (r.id === 'natural-recovery') delete c.turnUses.naturalRecovery;
      input.recoverySlots.forEach((v, i) => {
        if (v > c.slots[i].max - c.slots[i].remaining)
          throw new RuleError('Odzyskiwanie przekracza maksimum slotów.');
        c.slots[i].remaining += v;
      });
    }
    if (r.id === 'superiority') {
      const sides = classLevel(c, 'fighter') >= 18 ? 12 : classLevel(c, 'fighter') >= 10 ? 10 : 8;
      const rolled = rollExpression(`1d${sides}`, die);
      audit(state, `${c.name}: kość manewru — efekt rozstrzyga DM.`, [c.id], {
        label: 'Superiority Die',
        mode: 'normal',
        ...rolled,
      });
    }
    c.revision++;
    state.combat.revision++;
    audit(state, `${c.name}: ${r.name} · pozostało ${r.remaining}/${r.max}.`, [c.id]);
    return;
  }
  if (input.kind === 'summon' || input.kind === 'calling') {
    if (b?.group.length) {
      const key = b.group[die(b.group.length) - 1];
      if (!Object.hasOwn(forms, key)) throw new RuleError('Nieznana forma.');
      profile = forms[key];
      template = profile.template;
    }
    const spent = b?.perCharge ? input.amount : 1;
    if (power && spent > power.remaining) throw new RuleError('Brak ładunków.');
    const number = b
      ? spent *
        Math.max(
          1,
          b.count +
            Array.from({ length: b.dice }, () => die(Number(b.sides))).reduce((a, v) => a + v, 0),
        )
      : 1;
    const data =
      template && power
        ? {
            name: template.name,
            hp: template.hp,
            ac: template.ac,
            speed: template.speed,
            attack: 0,
            damage: '1d4',
            mode: power.mode,
            expiresOn: 'dismiss' as const,
          }
        : power && beast
          ? {
              name: beast.name,
              hp: beast.hp,
              ac: beast.ac,
              speed: beast.fly || beast.speed,
              attack: beast.attack,
              damage: '1d4',
              mode: power.mode,
              expiresOn: 'dismiss' as const,
            }
          : input.summon;
    if (!data) throw new RuleError('Brak danych summona.');
    if (
      state.characters.length + number > 50 ||
      state.characters.filter((ch) => ch.summon?.parentId === c.id).length + number > (b ? 40 : 12)
    )
      throw new RuleError('Limit summonów lub kart.');
    const parsed = rollExpression(data.damage, () => 1);
    if (parsed.groups.length !== 1 || parsed.groups[0].sign !== 1 || parsed.groups[0].sides > 20)
      throw new RuleError('Użyj jednej puli obrażeń, np. 1d6+2.');
    let controller = c.ownerId;
    const dm = state.identities.find((x) => x.role === 'dm');
    const focusId = randomUUID();
    if (power && relic) {
      if (
        b?.bothActions &&
        state.combat.active &&
        !state.combat.actors.find((a) => a.id === c.id)?.bonus
      )
        throw new RuleError('Potrzebna także akcja dodatkowa.');
      consumeAction(state, c, b?.bothActions ? 'action' : power.cost);
      if (b?.bothActions) consumeAction(state, c, 'bonus');
      power.remaining -= spent;
      c.revision++;
      if (b) {
        if (b.control === 'focus' || b.control === 'release') focus(focusId);
        if (b.days) b.wait = b.days * 14400;
        if (b.control === 'bottle') {
          b.result ||= die(100);
          b.rolls++;
          audit(
            state,
            relic.name +
              ' · k100 = ' +
              b.result +
              ' · ' +
              (b.result <= 10
                ? 'atak na właściciela'
                : b.result > 90
                  ? '3 życzenia'
                  : b.rolls > 3
                    ? 'ucieczka'
                    : 'służba'),
            [c.id],
          );
          if (b.result <= 10 || b.result > 90 || b.rolls > 3) b.wait = 0;
          if (b.rolls > 3) return;
        }
        if (!bondTraining(c, b))
          audit(state, relic.name + ' · brak biegłości, przywołani są wrodzy i steruje nimi MG.', [
            c.id,
          ]);
        if (!bondTraining(c, b) || b.control === 'dm' || (b.control === 'bottle' && b.result <= 10))
          controller = dm?.id ?? controller;
        if (b.consume) {
          relic.quantity--;
          if (!relic.quantity) {
            relic.equipped = false;
            relic.attuned = false;
          } else power.remaining = power.max;
          b.progress = 0;
        }
      }
    }
    let first = '';
    for (let n = 0; n < number; n++) {
      const pet = blankCharacter(
        randomUUID(),
        controller,
        number > 1 ? data.name.slice(0, 55) + ' ' + (n + 1) : data.name,
      );
      first ||= pet.id;
      pet.summon = {
        controllerId: controller,
        parentId: c.id,
        initiativeMode: data.mode,
        expiresOn: data.expiresOn,
      };
      pet.hp = { current: data.hp, max: data.hp, temp: domainPower(c, 'durable') ? 30 : 0 };
      pet.speed = data.speed;
      pet.armor = { ...pet.armor, base: data.ac, addDex: false, label: 'Pancerz summona' };
      pet.className = 'Summon';
      pet.weapons = [
        {
          id: 'summon-attack',
          name: 'Atak summona',
          ability: 'str',
          proficient: false,
          equipped: true,
          attackBonus: data.attack,
          damage: {
            count: parsed.groups[0].dice.length,
            sides: String(parsed.groups[0].sides) as '6',
            bonus: parsed.bonus,
            type: 'Fizyczne',
          },
          range: '5 stóp',
        },
      ];
      if (power && beast && relic) {
        pet.summon.itemSource = relic.id;
        pet.summon.remainingRounds = power.minutes * 10;
        pet.creatureType = 'beast';
        pet.size = beast.size;
        pet.flight.active = !!beast.fly;
        pet.attacksPerAction = beast.attacks;
        Object.assign(pet.abilities, { str: beast.str, dex: beast.dex, con: beast.con });
        pet.weapons[0].ability = beast.ability;
        const mod = modifier(pet.abilities[beast.ability]);
        pet.weapons[0].attackBonus = beast.attack - mod;
        pet.weapons[0].damage = {
          count: beast.dice,
          sides: beast.sides,
          bonus: beast.damage - mod,
          type: beast.id === 'cat' ? 'slashing' : 'piercing',
        };
        pet.notes = beast.notes;
      }
      if (template && power && relic) {
        pet.summon.itemSource = relic.id;
        pet.summon.remainingRounds = power.minutes * 10;
        pet.creatureType =
          power.form === 'undead' || power.form === 'beast' || power.form === 'humanoid'
            ? power.form
            : 'other';
        pet.abilities = { ...template.abilities };
        pet.weapons = structuredClone(template.weapons);
        pet.notes = template.description;
        pet.features = [
          {
            id: 'template-resistances',
            name: 'Odporności przywołania',
            source: 'custom',
            enabled: true,
            description: 'Z kompendium',
            immuneConditions: [],
            advantageConditions: [],
            immuneTags: [],
            damageResistances: template.resistances,
            nonmagicalResistances: template.nonmagicalResistances,
          },
        ];
      }
      if (b && relic) {
        if (profile && template) pet.creatureType = profile.type;
        if (profile && template && pet.creatureType === 'elemental')
          pet.ancestry = b.group.length ? template.name : power!.form;
        pet.attacksPerAction = b.group.length && profile ? profile.multi : b.multi;
        if (template) pet.flight.active = b.group.length && profile ? profile.flight : b.flight;
        if (b.end !== 'time') delete pet.summon.remainingRounds;
        if (b.control === 'focus') pet.summon.expiresOn = 'concentration';
        if (b.control === 'release') pet.summon.itemSource = 'elemental:' + focusId;
        if (b.control === 'bottle' && b.result <= 10) pet.summon.remainingRounds = 5;
        if (b.control === 'focus' || b.control === 'release')
          state.combat.concentrations.find((x) => x.id === focusId)!.targetIds.push(pet.id);
      }
      pet.pinned = pet.weapons.map((w) => 'weapon:' + w.id);
      state.characters.push(pet);
      addToken(state, pet, 'creature', c.id);
      if (power || input.kind === 'summon') {
        const origin = state.scene.tokens.find((t) => t.id === c.id);
        const token = state.scene.tokens.at(-1)!;
        if (origin) {
          const size = state.scene.grid.size;
          outer: for (let radius = 1; radius <= 6; radius++)
            for (let dx = -radius; dx <= radius; dx++)
              for (let dy = -radius; dy <= radius; dy++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
                const point = snapPosition(
                  { x: origin.x + dx * size, y: origin.y + dy * size },
                  state.scene,
                );
                if (
                  !state.scene.tokens.some(
                    (t) => t !== token && Math.hypot(t.x - point.x, t.y - point.y) < size - 0.01,
                  )
                ) {
                  Object.assign(token, point);
                  break outer;
                }
              }
        }
      }
      if (state.combat.active) {
        const parent = state.combat.actors.find((a) => a.id === c.id);
        if (!parent) throw new RuleError('Właściciel musi uczestniczyć w walce.');
        const actor = {
          bonusSpell: false,
          incompatibleSpell: false,
          id: pet.id,
          initiative:
            data.mode === 'after-owner' ? parent.initiative : die(20) + modifier(pet.abilities.dex),
          action: true,
          bonus: true,
          reaction: true,
          attacks: pet.attacksPerAction,
          attackAction: false,
          moved: 0,
          turnStart: null,
        };
        const index = state.combat.actors.findIndex((a) => a.id === c.id);
        if (data.mode === 'after-owner') state.combat.actors.splice(index + 1, 0, actor);
        else {
          state.combat.actors.push(actor);
          state.combat.actors.sort((a, b) => b.initiative - a.initiative);
        }
        state.combat.revision++;
      }
      audit(state, `${c.name}: przywołano ${pet.name}.`, [c.id, pet.id]);
    }
    return first;
  }
  if (input.kind === 'dismiss') {
    const pet = state.characters.find(
      (p) => p.id === input.targetId && p.summon?.parentId === c.id,
    );
    if (!pet || (person.role !== 'dm' && pet.summon?.controllerId !== person.id))
      throw new RuleError('Nie kontrolujesz tego summona.');
    if (pet.summon?.projection) throw new RuleError('Odwołaj echo przez Manifest Echo.');
    if (state.combat.currentId === pet.id)
      throw new RuleError('Zakończ turę summona przed jego usunięciem.');
    const bond = c.inventory.find((i) => i.id === pet.summon?.itemSource)?.calling?.bond;
    if (bond?.bonusReturn) consumeAction(state, c, 'bonus');
    if (
      pet.summon?.expiresOn === 'concentration' ||
      pet.summon?.itemSource?.startsWith('elemental:')
    )
      endConcentration(state, c.id);
    if (state.characters.includes(pet)) removeSummon(state, pet.id);
    audit(state, `${c.name}: odwołano ${pet.name}.`, [c.id]);
    return;
  }
}
