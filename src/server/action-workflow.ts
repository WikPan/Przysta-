import { mirrorIntercept } from './origin-rules.js';
import { oaths } from '../shared/oaths.js';
import { attackResult } from './oath-rules.js';
import { music } from './origin-rules.js';
import { addCondition as returnAdvantage } from './combat-rules.js';
import { avoidHit } from './domain-powers.js';
import { guide } from './domain-powers.js';
import { windowFor } from './ward.js';
import { guardAC } from '../shared/ward-rules.js';
import { absorbOptions } from '../shared/charge-reactions.js';
import { itemSpell } from '../shared/magic-items.js';
import { beastForms } from '../shared/beast-forms.js';
import { finishOpportunityMovement } from './opportunity.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { armorClass } from '../shared/characters.js';
import { feetDistance } from '../shared/combat.js';
import type { Campaign, Identity, ChatEntry } from '../shared/model.js';
import {
  performAction,
  performDamage,
  sheetActionSchema,
  ownCharacter,
} from './character-actions.js';
import { combatCommand, combatCommandSchema } from './combat-actions.js';
import { resolveCheck, combatLog } from './combat-rules.js';
import { RuleError } from './errors.js';
import { manageCharacter, manageSchema, type ManageInput } from './character-management.js';
import { toggleFamiliar } from './familiars.js';
export const decisionSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum(['approve', 'reject', 'finish', 'cancel']),
  id: z.string().max(100),
  reason: z.string().max(300).default(''),
  cover: z.number().int().min(0).max(10).default(0),
});
type Input = z.infer<typeof sheetActionSchema>;
function enqueue(
  state: Campaign,
  person: Identity,
  actorId: string,
  label: string,
  id: string,
  input: Record<string, unknown>,
) {
  if (state.proposals.some((p) => p.actorId === actorId))
    throw new RuleError('Ta postać czeka już na decyzję DM-a.');
  if (state.proposals.length >= 40) throw new RuleError('Najpierw rozlicz oczekujące działania.');
  state.proposals.push({
    id,
    personId: person.id,
    actorId,
    label,
    at: new Date().toISOString(),
    input,
  });
}
export function submitCombat(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof combatCommandSchema>,
  d20: () => number,
  die: (sides: number) => number,
) {
  const power =
    input.kind === 'domain' && input.power
      ? oaths.find((v) => v.id === input.power!.key)
      : undefined;
  if (
    power &&
    person.role !== 'dm' &&
    state.settings.actionApproval !== false &&
    [
      'superiorityDice',
      'opportunist',
      'retaliate',
      'openTechnique',
      'palm',
      'disciplines',
      'intimidate',
      'spellThief',
      'shadowArts',
      'horde',
      'giantKiller',
      'soulStrike',
      'tide',
      'volley',
      'whirlwind',
      'companion',
    ].includes(power.id)
  ) {
    combatCommand(
      structuredClone(state),
      person,
      input,
      () => 10,
      () => 1,
    );
    enqueue(state, person, input.actorId, power.name, input.requestId, {
      event: 'oath',
      payload: input,
    });
    return;
  }
  combatCommand(state, person, input, d20, die);
}
export function submitManaged(
  state: Campaign,
  person: Identity,
  input: ManageInput,
  die: (s: number) => number,
) {
  if (
    person.role !== 'dm' &&
    state.settings.actionApproval !== false &&
    [
      'directPower',
      'absorb',
      'detonate',
      'resource',
      'wildShape',
      'calling',
      'transformation',
    ].includes(input.kind)
  ) {
    const c = ownCharacter(state, person, input.characterId);
    manageCharacter(structuredClone(state), person, input, () => 1);
    enqueue(
      state,
      person,
      c.id,
      input.kind === 'directPower'
        ? 'Sterowanie mocą'
        : input.kind === 'absorb'
          ? 'Pochłoń czar'
          : input.kind === 'detonate'
            ? 'Rozbij przedmiot · eksplozja'
            : input.kind === 'calling' || input.kind === 'transformation'
              ? (input.kind === 'calling' ? 'Przywołanie' : 'Przemiana') +
                ' · ' +
                c.inventory.find((i) => i.id === input.targetId)?.name
              : input.kind === 'wildShape'
                ? `Wild Shape · ${input.classId === 'revert' ? 'powrót' : (beastForms.find((f) => f.id === input.classId)?.name ?? input.classId)}`
                : (c.resources.find((r) => r.id === input.resourceId)?.name ?? input.resourceId),
      input.requestId,
      { event: 'character:manage', payload: input },
    );
    return;
  }
  return manageCharacter(state, person, input, die);
}
export function submitFamiliarToggle(
  state: Campaign,
  person: Identity,
  input: { requestId: string; id: string; show: boolean; point?: { x: number; y: number } },
) {
  if (person.role !== 'dm' && state.settings.actionApproval !== false) {
    toggleFamiliar(structuredClone(state), person, input.id, input.show, input.point);
    const f = state.characters.find((c) => c.id === input.id)!;
    enqueue(
      state,
      person,
      f.familiar!.parentId,
      `${input.show ? 'Wystaw' : 'Schowaj'}: ${f.name}`,
      input.requestId,
      { event: 'familiar:toggle', payload: input },
    );
    return;
  }
  toggleFamiliar(state, person, input.id, input.show, input.point);
}
export function submitAction(
  state: Campaign,
  person: Identity,
  input: Input,
  d20: () => number,
  die: (s: number) => number,
) {
  const c = ownCharacter(state, person, input.characterId);
  if (
    person.role !== 'dm' &&
    (state.settings.actionApproval !== false ||
      input.key === 'scene-stone' ||
      (input.key === 'animate-dead' && input.fictionalCorpse)) &&
    ['weapon', 'spell', 'special', 'item'].includes(input.kind)
  ) {
    if (state.proposals.some((p) => p.actorId === c.id))
      throw new RuleError('Ta postać czeka już na decyzję DM-a.');
    if (state.proposals.length >= 40) throw new RuleError('Najpierw rozlicz oczekujące działania.');
    // Validate on a disposable draft. This consumes no real resources or randomness.
    performAction(
      structuredClone(state),
      person,
      input,
      () => 10,
      () => 1,
    );
    state.proposals.push({
      id: input.requestId,
      personId: person.id,
      actorId: c.id,
      label:
        input.key === 'animate-dead' && input.fictionalCorpse
          ? `Animate Dead · ${input.undeadForm === 'zombie' ? 'Zombie' : 'Szkielet'} · fabularne zwłoki do potwierdzenia`
          : (itemSpell(
              c.inventory.find((i) => i.id === input.itemId),
              input.key,
            )?.name ??
            c.spells.find((s) => s.id === input.key)?.name ??
            c.weapons.find((w) => w.id === input.key)?.name ??
            c.inventory.find((i) => i.id === input.key)?.name ??
            (input.key === 'scene-stone'
              ? 'Rzut kamieniem z otoczenia'
              : input.key === 'fall'
                ? 'Upadek · ' + input.fallFeet + ' stóp'
                : input.key)),
      at: new Date().toISOString(),
      input,
    });
    return { pending: true };
  }
  performAction(state, person, input, d20, die);
  if (state.settings.autoResolve) markAutomatic(state, input.requestId);
  resumeAutomatic(state, d20, die);
  return { pending: false };
}
function markAutomatic(state: Campaign, id: string, cover = 0) {
  for (const e of state.chat)
    if (e.action && (e.id === id || e.action.castId === id)) {
      e.action.automatic = true;
      if (
        e.action.sourceType === 'spell' &&
        e.action.effect === 'utility' &&
        !e.action.condition &&
        e.action.targets?.length === 0
      )
        e.action.targets = [{ id: e.action.characterId, applied: false, checkId: null }];
      e.action.coverBonus = e.action.ignoreHalfCover && cover === 2 ? 0 : cover;
    }
}
function mayReact(state: Campaign, entry: ChatEntry) {
  const a = entry.action!,
    origin = state.scene.tokens.find((t) => t.id === a.characterId);
  if (!state.combat.active) return false;
  return state.characters.some((c) => {
    const actor = state.combat.actors.find((a) => a.id === c.id),
      token = state.scene.tokens.find((t) => t.id === c.id);
    if (
      state.combat.effects.some((e) => e.actorId === c.id && e.condition === 'shocked') ||
      !actor?.reaction ||
      !c.hp.current ||
      !token?.visible ||
      !origin ||
      c.id === a.characterId
    )
      return false;
    if (absorbOptions(c, entry).length) return true;
    const available = (level: number) =>
      c.slots.some((s, i) => i + 1 >= level && s.remaining > 0) ||
      (c.pactSlots.remaining > 0 && c.pactSlots.level >= level);
    if (
      a.sourceType === 'weapon' &&
      a.targets?.some((t) => t.id === c.id) &&
      c.resources.some(
        (r) => r.id === 'superiority' && r.remaining && r.selections.includes('Parry'),
      )
    ) {
      const attacker = state.characters.find((c) => c.id === a.characterId),
        w = attacker?.weapons.find((w) => w.id === a.sourceId);
      if (w && !w.ammunition && Number(w.range.match(/\d+/)?.[0] ?? 5) <= 10) return true;
    }
    return c.spells.some(
      (s) =>
        s.prepared &&
        ((s.id === 'shield' &&
          (a.resolution === 'attack' || a.sourceId === 'magic-missile') &&
          a.targets?.some((t) => t.id === c.id) &&
          available(1)) ||
          (s.id === 'counterspell' &&
            a.sourceType === 'spell' &&
            available(3) &&
            feetDistance(token, origin, state.scene.grid.size) <= 60)),
    );
  });
}
export function actionDecision(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof decisionSchema>,
  d20: () => number,
  die: (s: number) => number,
) {
  if (input.kind === 'cancel') {
    const p = state.proposals.find((p) => p.id === input.id);
    if (!p || (person.role !== 'dm' && p.personId !== person.id))
      throw new RuleError('Nie możesz wycofać tej propozycji.');
    state.proposals = state.proposals.filter((p) => p.id !== input.id);
    return;
  }
  if (person.role !== 'dm') throw new RuleError('Tylko DM zatwierdza działania.');
  if (input.kind === 'finish') {
    const entry = state.chat.find((e) => e.id === input.id);
    if (!entry?.action?.automatic) throw new RuleError('Nie ma takiego automatycznego działania.');
    if (state.proposals.some((p) => p.input.reactionTo === entry.id))
      throw new RuleError('Najpierw zatwierdź lub odrzuć zgłoszoną reakcję.');
    for (const e of state.chat)
      if (
        e.action &&
        (e.id === input.id || (e.action.castId === entry.action.castId && entry.action.castId))
      ) {
        delete e.action.wardWindow;
        e.action.waitingReactions = false;
        e.action.reactionOpen = false;
      }
    resumeAutomatic(state, d20, die);
    return;
  }
  const proposal = state.proposals.find((p) => p.id === input.id);
  if (!proposal) throw new RuleError('Propozycja została już rozliczona.');
  if (input.kind === 'reject') {
    const opportunity = state.combat.opportunities?.find(
      (o) => o.id === proposal.input.opportunityId,
    );
    if (opportunity)
      state.combat.opportunities = state.combat.opportunities?.filter(
        (o) => o.id !== opportunity.id,
      );
    state.proposals = state.proposals.filter((p) => p.id !== input.id);
    finishOpportunityMovement(state);
    combatLog(
      state,
      `DM odrzucił ${proposal.label}. ${input.reason || 'Możesz wybrać inne działanie.'} Zasoby nie zostały zużyte.`,
      [proposal.actorId],
    );
    return;
  }
  const owner = state.identities.find((p) => p.id === proposal.personId)!;
  if (proposal.input.event === 'oath') {
    const command = combatCommandSchema.parse(proposal.input.payload);
    if (command.kind !== 'domain' || command.actorId !== proposal.actorId)
      throw new RuleError('Nieprawidłowa moc.');
    combatCommand(state, owner, { ...command, revision: state.combat.revision }, d20, die);
    state.proposals = state.proposals.filter((p) => p.id !== input.id);
    combatLog(state, 'MG zaakceptował ' + proposal.label, [proposal.actorId]);
    return;
  }
  if (proposal.input.event === 'character:manage') {
    const resource = manageSchema.parse(proposal.input.payload);
    resource.revision = ownCharacter(state, owner, resource.characterId).revision;
    manageCharacter(state, owner, resource, die);
    state.proposals = state.proposals.filter((p) => p.id !== input.id);
    combatLog(state, `DM zaakceptował ${proposal.label}.`, [proposal.actorId]);
    return;
  }
  if (proposal.input.event === 'familiar:toggle') {
    const toggle = z
      .object({
        id: z.string(),
        show: z.boolean(),
        point: z.object({ x: z.number(), y: z.number() }).optional(),
      })
      .parse(proposal.input.payload);
    toggleFamiliar(state, owner, toggle.id, toggle.show, toggle.point);
    state.proposals = state.proposals.filter((p) => p.id !== input.id);
    combatLog(state, `DM zaakceptował ${proposal.label}.`, [proposal.actorId]);
    return;
  }
  const intent = sheetActionSchema.parse({
    ...proposal.input,
    combatRevision: state.combat.active ? state.combat.revision : undefined,
  });
  performAction(state, owner, intent, d20, die);
  state.proposals = state.proposals.filter((p) => p.id !== input.id);
  if (state.settings.autoResolve !== false) markAutomatic(state, intent.requestId, input.cover);
  combatLog(state, `DM zaakceptował ${proposal.label}.`, [proposal.actorId]);
  resumeAutomatic(state, d20, die);
}
export function resumeAutomatic(state: Campaign, d20: () => number, die: (s: number) => number) {
  const dm = state.identities.find((p) => p.role === 'dm')!;
  // A bounded pass handles Counterspell chains before their parent cast.
  for (const entry of [...state.chat].reverse()) {
    const action = entry.action;
    if (
      !action?.automatic ||
      action.cancelled ||
      !action.targets?.some((t) => !t.applied) ||
      entry.roll?.review?.status === 'pending'
    )
      continue;
    if (!action.waitingReactions && windowFor(state, entry, 'intercept')) continue;
    if (action.reactionOpen && action.waitingReactions === undefined && mayReact(state, entry)) {
      action.waitingReactions = true;
      continue;
    }
    if (action.waitingReactions) continue;
    if (
      state.chat.some(
        (e) =>
          e.action?.reactionTo === entry.id &&
          !e.action.cancelled &&
          e.action.targets?.some((t) => !t.applied),
      )
    )
      continue;
    for (const target of action.targets.filter((t) => !t.applied)) {
      let c = state.characters.find((c) => c.id === target.id);
      if (!c) continue;
      if (action.resolution === 'attack') {
        const natural = entry.roll?.review?.natural ?? entry.roll?.dice[0] ?? 0;
        if (mirrorIntercept(state, c, action.characterId, entry.roll?.result ?? 0, natural, d20)) {
          target.applied = true;
          action.outcome = 'miss';
          continue;
        }
        guide(
          state,
          entry,
          armorClass(c) +
            guardAC(state, c, action) +
            (action.ignoreCover ? 0 : (action.coverBonus ?? 0)),
          natural,
        );
        const defense =
          armorClass(c) +
          guardAC(state, c, action) +
          (action.ignoreCover ? 0 : (action.coverBonus ?? 0));
        const inspiration =
          natural > 1 && natural < 20 && (entry.roll?.result ?? 0) >= defense
            ? music(state, c, 'ac', die)
            : 0;
        const hit =
          natural !== 1 && (natural === 20 || (entry.roll?.result ?? 0) >= defense + inspiration);
        const landed = hit && !avoidHit(state, c);
        attackResult(state, action, c, landed);
        const martialActor = state.characters.find((v) => v.id === action.characterId);
        if (
          martialActor &&
          action.sourceType === 'weapon' &&
          action.melee &&
          landed &&
          (!action.maneuver || action.maneuver === 'none')
        ) {
          martialActor.turnUses.sweepTarget = c.id;
          martialActor.turnUses.sweepRoll = String(
            natural === 20 ? 999 : (entry.roll?.result ?? 0),
          );
          martialActor.turnUses.sweepType = action.parts[0]?.type ?? 'slashing';
        }
        if (!landed) {
          target.applied = true;
          if (action.entropic)
            returnAdvantage(
              state,
              action.characterId,
              'domain',
              'Entropic Ward',
              c.id,
              null,
              1,
              null,
              10,
              'end',
              ['entropic-return', 'strike-end'],
            );
          action.outcome = 'miss';
          combatLog(state, `${action.label} → ${c.name}: pudło.`, [action.characterId, c.id]);
          continue;
        }
        action.outcome = 'hit';
      }
      if (target.checkId) {
        const check = state.combat.checks.find((ch) => ch.id === target.checkId);
        if (check?.success === null) resolveCheck(state, dm, check.id, 'normal', 'roll', d20);
        if (action.reflected && check?.id !== target.checkId) {
          c = state.characters.find((x) => x.id === target.id);
          if (!c) continue;
          resolveCheck(state, dm, target.checkId!, 'normal', 'roll', d20);
        }
        if (
          state.chat.some(
            (e) => e.roll?.review?.checkId === target.checkId && e.roll.review.status === 'pending',
          )
        )
          continue;
      }
      if (target.checkId && windowFor(state, entry, 'rescue', c)) break;
      if (!action.resolved)
        performDamage(
          state,
          dm,
          { requestId: randomUUID(), characterId: action.characterId, entryId: entry.id },
          die,
        );
      if (windowFor(state, entry, 'snare', c)) break;
      try {
        combatCommand(
          state,
          dm,
          combatCommandSchema.parse({
            requestId: randomUUID(),
            revision: state.combat.revision,
            kind: 'apply',
            id: entry.id,
            targetId: target.id,
          }),
          d20,
          die,
        );
        action.outcome = 'applied';
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        // Pool ordering / pending reactions remain explicit decisions in the DM panel.
        action.waitingReactions = true;
        combatLog(state, `Dokończ ${action.label}: ${error.message}`, [action.characterId]);
        break;
      }
    }
    if (action.targets.every((t) => t.applied)) {
      action.reactionOpen = false;
      action.resolved = true;
    }
  }
  finishOpportunityMovement(state);
}
