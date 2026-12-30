import { actorPowers } from '../shared/domain-powers.js';
import { contextActions } from '../shared/creature-powers.js';
import { useCreaturePower } from './creature-actions.js';
import { effectiveFeatures } from '../shared/character-extras.js';
import { useProjection } from './projections.js';
import { martial } from '../shared/martial.js';
import { useMartial } from './martial-rules.js';
import { oaths, indirectRange } from '../shared/oaths.js';
import { useOath } from './oath-rules.js';
import { inspirationDie } from '../shared/traditions.js';
import { applySurge, chaSave, vesselExit, reflectCharm } from './origin-rules.js';
import { damageTypes } from '../shared/progression-schema.js';
import { shiftPlane } from './charge-reactions.js';
import { mentalWardReason } from '../shared/mind-ward.js';
import { spellLibrary } from '../shared/characters.js';
import type { powerInput } from './power-input.js';
import { copyChoices } from '../shared/domain-powers.js';
import { beastForms } from '../shared/beast-forms.js';
import { referenceSpell } from '../shared/spell-reference.js';
import { catalog } from './development.js';
import { enterForm } from './wild-shape.js';
import { defensiveAura } from '../shared/ward-rules.js';
import { advantageReason, magicalSaveAdvantage } from '../shared/character-extras.js';
import { specialAction } from './activities.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { domainDistance, domainPower, type Power } from '../shared/domain-powers.js';
import { feetDistance } from '../shared/combat.js';
import { crossesWall } from '../shared/utility-powers.js';
import { abilityScore, bonusTotal, immunityReason } from '../shared/character-extras.js';
import { modifier, proficiency, saveBonus, skills, type Character } from '../shared/characters.js';
import { snapPosition, type Campaign, type Identity, type ChatEntry } from '../shared/model.js';
import { playerSees } from './vision.js';
import { damageKey } from '../shared/progression-schema.js';
import { skilledToolChoices } from '../shared/development.js';
import { RuleError } from './errors.js';
import {
  addCondition,
  characterAccess,
  combatLog,
  consumeAction,
  endConcentration,
  isIncapacitated,
  receiveDamage,
  receiveHealing,
  applyMovementZones,
} from './combat-rules.js';
import { hasEffect } from '../shared/effects.js';
type Actor = Character;
type Cost = 'free' | 'reaction' | 'action' | 'bonus';
type Die = (n: number) => number;
const wis = (c: Actor) => modifier(abilityScore(c, 'wis'));
function canSee(s: Campaign, a: Actor, b: Actor) {
  const x = s.scene.tokens.find((t) => t.id === a.id),
    y = s.scene.tokens.find((t) => t.id === b.id);
  return (
    !!x &&
    !!y &&
    !crossesWall(s, x, y) &&
    !hasEffect(s.combat, a.id, 'blinded', a) &&
    (!hasEffect(s.combat, b.id, 'invisible', b) ||
      a === b ||
      (a.arcana.eye === 'see' && domainDistance(s, a.id, b.id) <= 10.01))
  );
}
function pay(s: Campaign, c: Actor, x: Power, cost: Cost, auto = false) {
  const r = c.resources.find((r) => r.id === x.pool);
  if (x.pool && !r?.remaining) {
    if (auto) return false;
    throw new RuleError('Brak użyć · ' + x.name);
  }
  try {
    consumeAction(s, c, cost);
  } catch (err) {
    if (auto && err instanceof RuleError) return false;
    throw err;
  }
  if (r) r.remaining--;
  c.revision++;
  combatLog(s, c.name + ' · ' + x.name + (r ? ' · ' + r.remaining + '/' + r.max : ''), [c.id]);
  return true;
}
function enabled(s: Campaign, c: Actor, key: string) {
  if (
    !s.combat.active ||
    !c.autoTraits[key] ||
    c.autoTraits[key] === 'off' ||
    !c.hp.current ||
    c.lifeState === 'dead' ||
    isIncapacitated(s, c.id) ||
    !s.combat.actors.some((a) => a.id === c.id)
  )
    return;
  return domainPower(c, key);
}
function save(
  s: Campaign,
  c: Actor,
  t: Actor,
  attr: 'con' | 'wis' | 'dex' | 'cha' | 'int',
  d20: () => number,
  arcane = false,
) {
  const dc =
    8 +
    proficiency(c) +
    (arcane ? modifier(abilityScore(c, 'int')) : wis(c)) +
    c.spellBonus +
    bonusTotal(c, 'spellDC');
  const adv =
    magicalSaveAdvantage(t, attr, true) ||
    (attr === 'cha' && abilityScore(t, 'int') >= 8) ||
    (attr === 'wis' && advantageReason(t, 'charmed')) ||
    (attr === 'dex' && hasEffect(s.combat, t.id, 'dodging', t));
  const dis = attr === 'dex' && hasEffect(s.combat, t.id, 'restrained', t);
  const first = d20();
  const n =
    (!!adv === !!dis ? first : adv ? Math.max(first, d20()) : Math.min(first, d20())) +
    saveBonus(t, attr) +
    defensiveAura(s, t);
  const ok =
    !(
      attr === 'dex' &&
      s.combat.effects.some(
        (e) =>
          e.actorId === t.id &&
          ['stunned', 'petrified', 'unconscious', 'paralyzed'].includes(e.condition),
      )
    ) && n >= dc;
  combatLog(
    s,
    t.name +
      ' · ' +
      attr.toUpperCase() +
      ' ' +
      n +
      ' / ST ' +
      dc +
      ' · ' +
      (ok ? 'sukces' : 'porażka'),
    [t.id, c.id],
  );
  return ok;
}
export function flare(s: Campaign, attacker: Actor, target?: string) {
  if (
    !target ||
    immunityReason(attacker, 'blinded') ||
    hasEffect(s.combat, attacker.id, 'blinded', attacker)
  )
    return false;
  return s.characters.some((c) => {
    const x = enabled(s, c, 'flare');
    return (
      !!x &&
      c !== attacker &&
      (c.id === target || (x.rank >= 6 && c.domainTargets.flare === target)) &&
      domainDistance(s, c.id, attacker.id) <= x.range &&
      canSee(s, c, attacker) &&
      pay(s, c, x, 'reaction', true)
    );
  });
}
export function guide(s: Campaign, e: ChatEntry, ac: number, natural: number) {
  const roll = e.roll,
    attacker = s.characters.find((c) => c.id === e.action?.characterId);
  if (
    !roll ||
    !attacker ||
    natural === 1 ||
    natural === 20 ||
    roll.result >= ac ||
    roll.result + 10 < ac
  )
    return;
  for (const c of [attacker, ...s.characters.filter((t) => t !== attacker)]) {
    const self = c === attacker,
      x = enabled(s, c, self ? 'guide' : 'warBless');
    if (
      !x ||
      (!self &&
        (c.domainTargets.warBless !== attacker.id ||
          domainDistance(s, c.id, attacker.id) > x.range ||
          !canSee(s, c, attacker)))
    )
      continue;
    if (!pay(s, c, x, self ? 'free' : 'reaction', true)) continue;
    roll.result += 10;
    roll.bonus = (roll.bonus ?? 0) + 10;
    roll.detail = (roll.detail ?? '') + ' · ' + x.name + ' +10';
    roll.formula = (roll.formula ?? '1d20') + ' +10';
    roll.groups?.push({ label: x.name, dice: [], sides: 20, bonus: 10, sign: 1 });
    return;
  }
}
export function dampen(s: Campaign, t: Actor, type: string) {
  if (!['acid', 'fire', 'lightning', 'cold', 'thunder'].includes(damageKey(type))) return false;
  return s.characters.some((c) => {
    const x = enabled(s, c, 'dampen');
    return (
      !!x &&
      (c === t || c.domainTargets.dampen === t.id) &&
      domainDistance(s, c.id, t.id) <= x.range &&
      canSee(s, c, t) &&
      pay(s, c, x, 'reaction', true)
    );
  });
}
export function maximise(s: Campaign, c: Actor) {
  const x = enabled(s, c, 'maximise');
  if (!x || !pay(s, c, x, 'free', true)) return false;
  c.autoTraits.maximise = 'off';
  return true;
}
export function priest(s: Campaign, c: Actor) {
  const x = enabled(s, c, 'priest'),
    a = s.combat.actors.find((a) => a.id === c.id);
  return !!(x && a?.attackAction && !a.attacks && a.bonus && pay(s, c, x, 'bonus', true));
}
export function lightningPush(s: Campaign, c: Actor, t: Actor) {
  const x = enabled(s, c, 'bolt'),
    a = s.scene.tokens.find((z) => z.id === c.id),
    b = s.scene.tokens.find((z) => z.id === t.id);
  if (!a || !b || !x || !t.hp.current || !['tiny', 'small', 'medium', 'large'].includes(t.size))
    return;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  if (!len) return;
  const p = snapPosition(
    {
      x: b.x + ((dx / len) * x.range * s.scene.grid.size) / 5,
      y: b.y + ((dy / len) * x.range * s.scene.grid.size) / 5,
    },
    s.scene,
    b.footprint,
  );
  if (crossesWall(s, b, p)) return;
  applyMovementZones(s, b.id, b, p, !!b.flying);
  Object.assign(b, p, { revision: b.revision + 1 });
  combatLog(s, x.name + ' · ' + t.name + ' · do ' + x.range + ' stóp', [c.id, t.id]);
}
export function wrath(s: Campaign, c: Actor, t: Actor, d20: () => number, die: Die) {
  const x = enabled(s, c, 'wrath');
  if (
    !x ||
    c === t ||
    !t.hp.current ||
    domainDistance(s, c.id, t.id) > x.range ||
    !canSee(s, c, t) ||
    !pay(s, c, x, 'reaction', true)
  )
    return;
  const type = c.autoTraits.wrath === 'thunder' ? 'thunder' : 'lightning';
  const sides = x.sides ?? 8,
    count = x.count ?? 2;
  const raw = maximise(s, c)
      ? count * sides
      : Array.from({ length: count }, () => die(sides)).reduce((a, b) => a + b, 0),
    n = save(s, c, t, 'dex', d20) ? Math.floor(raw / 2) : raw;
  const before = t.hp.current + t.hp.temp;
  receiveDamage(s, t, n, d20, type, false, true);
  const actual = before - t.hp.current - t.hp.temp;
  combatLog(s, x.name + ' · ' + t.name + ' −' + actual + ' PŻ · ' + type, [t.id, c.id]);
  if (actual > 0 && type === 'lightning') lightningPush(s, c, t);
}
export function corona(s: Campaign, id: string, type: string) {
  return (
    ['fire', 'radiant'].includes(damageKey(type)) &&
    s.combat.effects.some(
      (e) =>
        e.tags.includes('domain-corona') &&
        e.recipients?.includes(id) &&
        domainDistance(s, e.actorId, id) <= (e.radius ?? 60),
    )
  );
}

export function resolveOrders(s: Campaign, c: Actor, d20: () => number) {
  for (const e of s.combat.effects.filter(
    (e) => e.actorId === c.id && e.tags.includes('domain-charm'),
  )) {
    const tag = e.tags.find((t) => t.startsWith('order-'));
    if (!tag) continue;
    e.tags = e.tags.filter((t) => t !== tag);
    if (!['order-dodge', 'order-dash', 'order-disengage'].includes(tag)) continue;
    try {
      specialAction(s, c, tag.slice(6), 'action', [], d20);
    } catch (err) {
      if (!(err instanceof RuleError)) throw err;
      combatLog(s, 'Rozkaz pominięty · ' + err.message, [c.id]);
    }
  }
}
export function usePower(
  s: Campaign,
  person: Identity,
  id: string,
  input: z.infer<typeof powerInput>,
  d20: () => number,
  die: Die,
) {
  const c = characterAccess(s, person, id),
    x = actorPowers(c, contextActions(s.combat, c)).find((p) => p.id === input.key),
    combat = s.combat;
  if (!x) throw new RuleError('Ta moc nie jest dostępna na tym poziomie.');
  const { key, targets, choice, points, mode } = input;
  const token = s.scene.tokens.find((t) => t.id === id);
  if (!token) throw new RuleError('Brak postaci na mapie.');
  if (key === 'projection' || key === 'projectionSight')
    return useProjection(s, c, x, choice, points);
  const existing = combat.effects.filter(
    (e) => e.sourceId === id && e.tags.includes('domain-' + key),
  );
  const chosen = targets.map(({ id: tid }) => {
    const t = s.characters.find((v) => v.id === tid),
      b = s.scene.tokens.find((v) => v.id === tid);
    if (
      !t ||
      !b ||
      (t.plane && t !== c) ||
      (key === 'panacea' && choice === 'life' ? t.lifeState !== 'dead' : t.lifeState === 'dead') ||
      t.creatureType === 'object' ||
      (person.role !== 'dm' &&
        t.ownerId !== person.id &&
        (!b.visible || !playerSees(s, person.id, b)))
    )
      throw new RuleError('Wybierz dostępny cel na mapie.');
    if (
      !x.auto &&
      !indirectRange.includes(key) &&
      key !== 'companion' &&
      key !== 'alterMemory' &&
      key !== 'corona' &&
      key !== 'master' &&
      (domainDistance(s, id, tid) > x.range + 0.01 || crossesWall(s, token, b))
    )
      throw new RuleError('Cel poza zasięgiem lub za ścianą.');
    return t;
  });
  if (new Set(chosen).size !== chosen.length) throw new RuleError('Powtórzony cel.');
  const t = chosen[0];
  if (x.branch === 'creatures') {
    const protect = [...new Set(input.protectedIds)];
    if (
      protect.some(
        (pid) =>
          !s.scene.tokens.some(
            (b) =>
              b.id === pid &&
              (person.role === 'dm' ||
                b.ownerId === person.id ||
                (b.visible && playerSees(s, person.id, b))),
          ),
      )
    )
      throw new RuleError('Niedostępny cel obojętności.');
    return useCreaturePower(s, c, x, chosen, choice, points, d20, die, protect);
  }
  if (key === 'thought' && t && domainPower(t, 'telepathicVeil'))
    throw new RuleError('Osłona umysłu blokuje odczyt myśli.');
  const wildAction =
    key === 'surge' && choice.startsWith('wild-')
      ? combat.effects.find((e) => e.actorId === id && e.tags.includes(choice))
      : undefined;
  if (wildAction && choice === 'wild-missiles') {
    if (
      !chosen.length ||
      targets.some((v) => !v.amount) ||
      targets.reduce((n, v) => n + v.amount, 0) !== 7 ||
      chosen.some(
        (t) =>
          domainDistance(s, id, t.id) > 120.01 ||
          crossesWall(
            s,
            token,
            s.scene.tokens.find((b) => b.id === t.id)!,
          ),
      )
    )
      throw new RuleError('Rozdziel 7 pocisków między cele w zasięgu 120 stóp.');
    combat.effects = combat.effects.filter((e) => e !== wildAction);
    const dmg = die(4) + 1;
    chosen.forEach((v, i) => {
      const blocked =
        combat.effects.some((e) => e.actorId === v.id && e.tags.includes('wild-shield')) ||
        v.modifiers.some((m) => m.id === 'reaction-shield') ||
        effectiveFeatures(v).some((f) => f.magicMissileImmunity);
      if (!blocked)
        for (let k = 0; k < targets[i].amount; k++)
          receiveDamage(s, v, dmg, d20, 'force', false, true);
      combatLog(
        s,
        'Magic Missile V · ' +
          v.name +
          ' · ' +
          (blocked ? 'tarcza' : targets[i].amount + ' × ' + dmg),
        [id, v.id],
      );
    });
    return;
  }
  if (wildAction && choice === 'wild-lightning') {
    if (chosen.length > 3 || !chosen.length || chosen.some((t) => domainDistance(s, id, t.id) > 30))
      throw new RuleError('Wskaż do trzech celów w promieniu 30 stóp.');
    combat.effects = combat.effects.filter((e) => e !== wildAction);
    const amount = die(10) + die(10) + die(10) + die(10);
    for (const a of chosen) receiveDamage(s, a, amount, d20, 'lightning', false, true);
    combatLog(s, 'Wild Magic · błyskawice · ' + amount, [id, ...chosen.map((t) => t.id)]);
    return;
  }
  const wildMove = wildAction && ['wild-step', 'wild-jump'].includes(choice);
  if (key === 'surge' && choice && !wildMove) {
    if (!c.arcana.surge?.includes(Number(choice))) throw new RuleError('Wybierz wylosowany efekt.');
    applySurge(s, c, Number(choice), die, d20);
    return;
  }
  if (key === 'cutWords' && mode === 'on') {
    if (chosen.length !== 1 || t === c || !['', 'attack', 'check', 'damage'].includes(choice))
      throw new RuleError('Wskaż inną istotę i rodzaj rzutu.');
    c.domainTargets.cutMode = choice || c.domainTargets.cutMode || 'attack';
  }
  if (key === 'bend' && mode === 'on') {
    if (!t || t === c || !['', 'minus', 'plus'].includes(choice))
      throw new RuleError('Wybierz inną istotę.');
    c.domainTargets.bendSign = choice || c.domainTargets.bendSign || 'plus';
  }
  if (key === 'superiorityDice' && choice === 'Riposte') {
    const w = c.weapons.find((w) => w.equipped && !w.ranged && !w.ammunition);
    if (
      !w ||
      !c.resources.some(
        (r) => r.id === 'superiority' && r.remaining && r.selections.includes(choice),
      )
    )
      throw new RuleError('Wymagana broń wręcz i znany manewr.');
    return useOath(
      s,
      person,
      c,
      { ...x, id: 'riposte', name: choice, range: 5 },
      [],
      w.id,
      points,
      d20,
      die,
      (cost) => {
        pay(s, c, x, cost);
      },
    );
  }
  if (x.auto && !wildMove) {
    if (mode === 'off') {
      c.autoTraits[key] = 'off';
      c.revision++;
      return;
    }
    if (!mode || (!['on', 'off'].includes(mode) && key !== 'wrath'))
      throw new RuleError('Nieprawidłowy tryb.');
    if (['ambush', 'projectionGuard', 'magicAmbush'].includes(key) && (!t || t === c))
      throw new RuleError('Wskaż przeciwnika.');
    c.autoTraits[key] = mode;
    c.domainTargets[key] = t?.id ?? id;
    c.revision++;
    return;
  }
  const check = (ok: unknown, msg = 'Wybierz właściwy cel.') => {
    if (!ok) throw new RuleError(msg);
  };
  const clear = () => {
    combat.effects = combat.effects.filter((e) => !existing.includes(e));
  };
  const mark = (
    target: Actor,
    rounds: number,
    label = x.name,
    tag = '',
    con: string | null = null,
    condition: 'domain' | 'charmed' | 'invisible' | 'incapacitated' | 'frightened' = 'domain',
  ) => {
    if (
      !addCondition(
        s,
        target.id,
        condition,
        label.slice(0, 100),
        id,
        con,
        tag === 'suggestion' ? rounds : (x.rounds ?? rounds),
        null,
        10,
        'end',
        ['domain-' + key, ...(tag ? [tag] : [])],
      )
    )
      return;
    return combat.effects.at(-1)!;
  };
  const focus = (label: string, rounds: number) => {
    endConcentration(s, id);
    const cid = randomUUID();
    c.concentration = label;
    combat.concentrations.push({
      id: cid,
      actorId: id,
      label,
      spellId: 'domain-' + key,
      targetIds: chosen.map((y) => y.id),
      area: null,
      expiresRound: combat.round + rounds,
      durationText: rounds + ' rund',
      tags: ['domain-' + key],
    });
    return cid;
  };
  if (
    martial.some((v) => v.id === key) &&
    !x.passive &&
    !['retaliate', 'opportunist'].includes(key)
  )
    return useMartial(s, c, x, chosen, choice, points, d20, die);
  if (oaths.some((v) => v.id === key) && !x.passive)
    return useOath(s, person, c, x, chosen, choice, points, d20, die, (cost) => {
      pay(s, c, x, cost);
    });
  if (key === 'inspire') {
    const kind = choice || 'attack';
    check(
      chosen.length === 1 && t !== c && !hasEffect(combat, t.id, 'deafened', t),
      'Wskaż inną istotę, która cię słyszy.',
    );
    check(
      !combat.effects.some((e) => e.actorId === t.id && e.tags.includes('domain-inspire')),
      'Cel już ma kość inspiracji.',
    );
    check(
      ['attack', 'check', 'save'].includes(kind) ||
        (['damage', 'ac'].includes(kind) && domainPower(c, 'valorDie')),
      'Wymagana Combat Inspiration.',
    );
    pay(s, c, x, 'bonus');
    const sides = x.sides ?? inspirationDie(x.rank);
    mark(
      t,
      100,
      x.name + ' · ' + (x.count ?? 1) + 'k' + sides + ' · ' + kind,
      'music-' + kind,
    )?.tags.push('die-' + sides, 'count-' + (x.count ?? 1));
    return;
  }
  if (key === 'elements') {
    check(
      (c.wildShape?.formId === 'element-air' || x.forged) && !c.turnUses.vortex,
      'Wymagana forma powietrza z gotowym wirem.',
    );
    const inReach = s.characters.filter(
      (v) =>
        v !== c &&
        v.creatureType !== 'object' &&
        v.hp.current &&
        !v.plane &&
        domainDistance(s, id, v.id) <= x.range + 0.01 &&
        s.scene.tokens.some((b) => b.id === v.id && !crossesWall(s, token, b)),
    );
    check(inReach.length, 'Brak celów wiru.');
    pay(s, c, x, 'action');
    c.turnUses.vortex = 'spent';
    const raw = Array.from({ length: x.count ?? 3 }, () => die(x.sides ?? 8)).reduce(
      (n, v) => n + v,
      2,
    );
    for (const victim of inReach) {
      const saved = d20() + saveBonus(victim, 'str') >= 13;
      receiveDamage(s, victim, saved ? Math.floor(raw / 2) : raw, d20, 'bludgeoning');
      if (!saved && victim.hp.current) {
        const b = s.scene.tokens.find((o) => o.id === victim.id)!,
          start = { x: b.x, y: b.y },
          g = s.scene.grid.size;
        const angle = ((die(8) - 3) * Math.PI) / 4;
        for (let step = 1; step <= 4; step++) {
          const p = snapPosition(
            { x: start.x + step * g * Math.cos(angle), y: start.y + step * g * Math.sin(angle) },
            s.scene,
          );
          if (p.x === b.x && p.y === b.y) continue;
          const hit = s.scene.tokens.find((o) => o !== b && o.x === p.x && o.y === p.y);
          if (hit || crossesWall(s, b, p)) {
            const other = s.characters.find((o) => o.id === hit?.id),
              n = Math.floor(Math.hypot(p.x - start.x, p.y - start.y) / (2 * g));
            const amount = Array.from({ length: n }, () => die(6)).reduce((a, v) => a + v, 0);
            if (amount && (!other || other.creatureType === 'object'))
              receiveDamage(s, victim, amount, d20, 'bludgeoning');
            else if (amount && other && d20() + saveBonus(other, 'dex') < 13)
              receiveDamage(s, other, amount, d20, 'bludgeoning');
            break;
          }
          applyMovementZones(s, victim.id, b, p, !!b.flying);
          Object.assign(b, p);
          b.revision++;
          if (!victim.hp.current) break;
        }
        addCondition(s, victim.id, 'prone', 'Wir', id);
      }
      combatLog(s, 'Wir · ' + victim.name + (saved ? ' · obrona' : ' · odepchnięcie'), [
        id,
        victim.id,
      ]);
    }
    return;
  }
  if (key === 'moonShift') {
    const level = Number(choice),
      slot = c.slots[level - 1];
    check(
      c.wildShape &&
        !c.wildShape.itemSource &&
        slot?.remaining &&
        c.wildShape.hp < c.wildShape.maxHP,
      'Wybierz dostępny slot i ranną formę Wild Shape.',
    );
    pay(s, c, x, 'bonus');
    slot.remaining--;
    const amount = Array.from({ length: level * (x.count ?? 1) }, () => die(x.sides ?? 8)).reduce(
      (a, b) => a + b,
      0,
    );
    receiveHealing(s, c, amount);
    combatLog(s, c.name + ' · leczenie formy +' + amount, [id]);
    return;
  }
  if (key === 'thousand') {
    check(
      ['water', 'claws', 'appearance'].includes(choice) &&
        !c.rage.active &&
        (!c.wildShape || x.rank >= 18),
      'Wybierz dozwolony wariant Alter Self.',
    );
    pay(s, c, x, 'action');
    const cid = focus('Alter Self', x.rounds ?? 600);
    mark(c, 600, 'Alter Self · ' + choice, 'alter-' + choice, cid);
    return;
  }
  if (key === 'fiendRes') {
    check(
      !c.arcana.resistLocked && damageTypes.some((v) => v === choice),
      'Wybierz typ po odpoczynku.',
    );
    pay(s, c, x, 'free');
    c.arcana.resist = choice;
    c.arcana.resistLocked = true;
    return;
  }
  if (['feyPresence', 'dragonAura', 'delirium'].includes(key)) {
    check(
      chosen.length > 0 &&
        chosen.every((a) => a !== c && canSee(s, c, a)) &&
        (key !== 'delirium' || chosen.length === 1),
    );
    const cond = choice === 'fear' ? 'frightened' : 'charmed';
    const aura = key === 'dragonAura',
      sp = c.resources.find((r) => r.id === 'sorcery-points');
    if (aura) check(sp && sp.remaining >= 5, 'Potrzeba 5 SP.');
    pay(s, c, x, 'action');
    if (aura) sp!.remaining -= 5;
    const con = key === 'feyPresence' ? null : focus(x.name, x.rounds ?? 10);
    for (const a of chosen) {
      if (aura) {
        if (
          !combat.effects.some(
            (e) =>
              e.actorId === a.id && e.sourceId === id && e.tags.includes('domain-dragonImmune'),
          )
        ) {
          const e = mark(a, 10, x.name, 'aura-check', con);
          if (cond === 'charmed') e?.tags.push('awe');
        }
        continue;
      }
      if (cond === 'charmed') reflectCharm(s, a, c, d20);
      if (!chaSave(s, c, a, d20, cond))
        mark(
          a,
          key === 'feyPresence' ? 1 : 10,
          x.name,
          key === 'feyPresence' ? 'strike-end' : '',
          con,
          cond,
        );
      else if (con) endConcentration(s, id);
    }
    return;
  }
  if (key === 'awaken') {
    check(
      chosen.length === 1 &&
        t !== c &&
        choice &&
        canSee(s, c, t) &&
        !mentalWardReason(t, 'telepathy', id),
      'Wybierz widoczny cel bez osłony i wpisz wiadomość.',
    );
    pay(s, c, x, 'free');
    combatLog(s, c.name + ' → ' + t.name + ' · ' + choice, [id, t.id]);
    s.chat.at(-1)!.readers = [c.ownerId, t.ownerId];
    return;
  }
  if (key === 'thrall') {
    check(
      chosen.length === 1 &&
        t !== c &&
        t.creatureType === 'humanoid' &&
        isIncapacitated(s, t.id) &&
        !immunityReason(t, 'charmed'),
      'Wymagany obezwładniony humanoid.',
    );
    pay(s, c, x, 'action');
    clear();
    mark(t, 0, x.name, '', null, 'charmed');
    return;
  }
  if (key === 'wish') {
    const ref = spellLibrary.find((v) => v.id === choice && v.level <= 6 && v.cost === 'action');
    if (!ref || c.arcana.wish || !c.resources.some((r) => r.id === 'wish' && r.remaining))
      throw new RuleError('Niedostępne życzenie.');
    c.spells = c.spells.filter((v) => v.id !== 'limited-wish');
    c.spells.unshift({
      ...structuredClone(ref),
      id: 'limited-wish',
      canonicalId: ref.id,
      prepared: true,
      components: '',
      materials: [],
      castingAbility: 'cha',
      name: ('Życzenie · ' + ref.name).slice(0, 60),
    });
    c.revision++;
    combatLog(s, 'Limited Wish · wybierz czar w panelu ataków. Koszt dopiero przy rzuceniu.', [id]);
    return;
  }
  if (key === 'vessel') {
    if (c.arcana.vessel === id) {
      const plane = c.plane;
      delete c.plane;
      try {
        consumeAction(s, c, 'bonus');
      } finally {
        c.plane = plane;
      }
      vesselExit(s, c);
      return;
    }
    check(
      !c.plane &&
        chosen.length <= (domainPower(c, 'sanctuary') ? 5 : 0) &&
        chosen.every(
          (a) =>
            a !== c &&
            !a.plane &&
            canSee(s, c, a) &&
            (a.ownerId === c.ownerId || person.role === 'dm'),
        ),
      'Zabranie cudzych postaci wymaga MG i ich zgody.',
    );
    pay(s, c, x, 'action');
    for (const a of [c, ...chosen]) {
      a.arcana.vessel = id;
      a.arcana.minutes = 120 * proficiency(c);
      shiftPlane(s, a, 'Genie’s Vessel');
    }
    return;
  }
  if (x.passive) throw new RuleError('Moc pasywna.');
  if (key.startsWith('scribe')) {
    const ref = catalog.find((v) => v.id === choice);
    if (
      !ref ||
      combat.active ||
      !copyChoices(c, x).some((v) => v.id === choice) ||
      c.money.gp < ref.level * 25
    )
      throw new RuleError('Wymagany nowy czar szkoły, złoto i czas poza walką.');
    const learned = referenceSpell(ref);
    c.money.gp -= 25 * ref.level;
    c.spells.push({
      ...learned,
      canonicalId: choice,
      castingClass: 'wizard',
      castingAbility: 'int',
      prepared: false,
    });
    c.revision++;
    combatLog(
      s,
      c.name + ' · ' + ref.name + ' · −' + 25 * ref.level + ' gp · ' + ref.level + ' godz.',
      [id],
    );
    return;
  }
  if (key === 'shapeSelf') {
    const form = beastForms.find((f) => f.id === choice && f.cr <= 1);
    if (!form || c.wildShape) throw new RuleError('Wybierz dostępną formę do CR 1.');
    pay(s, c, x, 'action');
    const cid = focus('Polymorph', 600);
    const bond = 'poly:' + cid;
    combat.concentrations.at(-1)!.tags = ['bond:' + bond];
    enterForm(s, c, form, 60, bond);
    if (c.arcana.stone) c.arcana.change = true;
    return;
  }
  if (key === 'reality') {
    check(
      choice &&
        combat.concentrations.some((k) => k.actorId === id && k.tags?.includes('illusion-spell')),
      'Potrzeba trwającej iluzji od I kręgu i opisu.',
    );
    pay(s, c, x, 'bonus');
    mark(c, 10, choice);
    return;
  }
  if (key === 'alterMemory') {
    const e = combat.effects.find(
      (e) =>
        e.sourceId === id &&
        e.actorId === t?.id &&
        e.condition === 'charmed' &&
        e.tags.includes('enchantment-spell') &&
        !e.tags.includes('memory-tested'),
    );
    if (!e || chosen.length !== 1)
      throw new RuleError('Wybierz cel swojego aktywnego zaklęcia zauroczenia.');
    pay(s, c, x, 'action');
    e.tags.push('memory-tested');
    if (!save(s, c, t, 'int', d20, true))
      combatLog(
        s,
        t.name +
          ' · niepamięć do ' +
          Math.max(1, 1 + modifier(abilityScore(c, 'cha'))) +
          ' godz., maksymalnie czas zauroczenia.',
        [id, t.id],
      );
    return;
  }
  if (wildMove || key === 'transpose' || key === 'mistEscape') {
    if (key === 'mistEscape')
      check(
        combat.active && c.arcana.escape === combat.round + ':' + combat.currentId,
        'Reakcja wymaga otrzymania obrażeń w tej turze.',
      );
    const dest = points[0];
    check(points.length === 1, 'Wybierz pole.');
    const p = snapPosition(dest, s.scene, token.footprint);
    check(
      feetDistance(token, { ...token, ...p }, s.scene.grid.size) <=
        (wildMove ? (choice === 'wild-jump' ? 60 : 20) : x.range) + 0.01 &&
        !crossesWall(s, token, p) &&
        !s.scene.tokens.some(
          (a) =>
            Math.abs(a.x - p.x) <
              (s.scene.grid.size * ((a.footprint ?? 1) + (token.footprint ?? 1))) / 2 &&
            Math.abs(a.y - p.y) <
              (s.scene.grid.size * ((a.footprint ?? 1) + (token.footprint ?? 1))) / 2,
        ),
      'Pole zajęte, za ścianą lub poza zasięgiem.',
    );
    pay(
      s,
      c,
      x,
      wildMove
        ? choice === 'wild-step'
          ? 'bonus'
          : 'free'
        : key === 'mistEscape'
          ? 'reaction'
          : 'action',
    );
    if (wildMove && choice === 'wild-jump')
      combat.effects = combat.effects.filter((e) => e !== wildAction);
    if (key === 'mistEscape') {
      delete c.arcana.escape;
      const e = mark(c, 1, x.name, 'break-action', null, 'invisible');
      if (e)
        e.expiresRound =
          combat.round +
          (combat.actors.findIndex((a) => a.id === id) >
          combat.actors.findIndex((a) => a.id === combat.currentId)
            ? 0
            : 1);
    }
    Object.assign(token, p, { revision: token.revision + 1 });
    return;
  }
  if (key === 'thirdEye') {
    const eye = z.enum(['dark', 'ether', 'read', 'see']).safeParse(choice);
    if (!eye.success) throw new RuleError('Wybierz zmysł.');
    pay(s, c, x, 'action');
    c.arcana.eye = eye.data;
    return;
  }
  if (key === 'transStone') {
    const stone = z
      .enum(['dark', 'speed', 'con', 'acid', 'cold', 'fire', 'lightning', 'thunder'])
      .safeParse(choice);
    if (!stone.success) throw new RuleError('Wybierz właściwość.');
    check(
      !c.resources.some((r) => r.id === 'panacea' && !r.remaining) &&
        (c.arcana.stone ? c.arcana.change : !combat.active),
      'Przygotuj kamień poza walką. Zmiana wymaga czaru przemian.',
    );
    pay(s, c, x, 'free');
    c.arcana.stone = stone.data;
    c.arcana.change = false;
    return;
  }
  if (key === 'panacea') {
    check(c.arcana.stone && chosen.length === 1, 'Potrzeba kamienia i jednego celu.');
    check(['', 'life', 'change', 'youth'].includes(choice));
    if (choice === 'life')
      check(
        person.role === 'dm' && !combat.active && t.creatureType !== 'undead',
        'MG potwierdza wymogi Raise Dead poza walką.',
      );
    if (choice === 'change') check(!combat.active && t === c, 'Wskaż siebie poza walką.');
    pay(s, c, x, 'action');
    delete c.arcana.stone;
    if (choice === 'change') {
      combatLog(s, 'Major Transformation · 10 minut pracy. MG rozlicza przemianę przedmiotu.', [
        id,
      ]);
      return;
    }
    if (choice === 'youth') {
      combatLog(
        s,
        t.name + ' · wygląd młodszy o ' + (die(10) + die(10) + die(10)) + ' lat, minimum 13 lat.',
        [id, t.id],
      );
      return;
    }
    if (choice === 'life') {
      t.lifeState = 'alive';
      t.hp.current = 1;
      t.deathSaves = { successes: 0, failures: 0, stable: false, lastTurn: '' };
      t.revision++;
      combat.effects = combat.effects.filter((e) => e.actorId !== t.id || e.label !== '0 HP');
      t.recoveryPenalty = 4;
      combatLog(s, t.name + ' · Raise Dead · 1 PŻ. Kara −4 maleje po długim odpoczynku.', [
        id,
        t.id,
      ]);
      return;
    }
    combat.effects = combat.effects.filter(
      (e) =>
        e.actorId !== t.id ||
        (e.condition !== 'poisoned' &&
          !e.tags.some((k) => ['curse', 'disease', 'poison'].includes(k))),
    );
    receiveHealing(s, t, t.hp.max);
    return;
  }
  if (key === 'gaze') {
    check(chosen.length === 1 && c !== t && canSee(s, c, t) && !immunityReason(t, 'charmed'));
    const maintain = existing.some((e) => e.actorId === t.id);
    check(
      maintain || !c.arcana.gazed.includes(t.id),
      'Ten cel jest odporny do długiego odpoczynku.',
    );
    pay(s, c, x, 'action');
    clear();
    if (!maintain) {
      c.arcana.gazed.push(t.id);
      if (save(s, c, t, 'wis', d20, true)) return;
    }
    mark(t, 1, x.name, 'strike-end', null, 'charmed');
    mark(t, 1, x.name, 'strike-end', null, 'incapacitated');
    endConcentration(s, t.id);
    return;
  }
  if (key === 'commandDead') {
    check(
      chosen.length === 1 &&
        t !== c &&
        t.creatureType === 'undead' &&
        canSee(s, c, t) &&
        !c.arcana.resisted.includes(t.id),
      'Wskaż nieumarłego, który jeszcze się nie oparł.',
    );
    check(
      person.role === 'dm' ||
        t.ownerId === c.ownerId ||
        s.identities.some((p) => p.id === t.ownerId && p.role === 'dm'),
      'Przejęcie postaci innego gracza wymaga MG.',
    );
    check(!t.summon?.itemSource && !t.commanded, 'Jednostka związana z innym efektem.');
    pay(s, c, x, 'action');
    for (const prev of s.characters) if (prev.commanded?.caster === id) releaseCommand(prev);
    if (save(s, c, t, 'cha', d20, true)) {
      c.arcana.resisted.push(t.id);
      return;
    }
    t.commanded = {
      owner: t.undeadControl ? s.identities.find((v) => v.role === 'dm')!.id : t.ownerId,
      caster: id,
      minutes: 0,
    };
    t.ownerId = c.ownerId;
    t.summon = {
      parentId: c.id,
      controllerId: c.ownerId,
      initiativeMode: 'own',
      expiresOn: 'dismiss',
    };
    t.undeadControl = null;
    t.revision++;
    combatLog(s, t.name + ' · pod kontrolą ' + c.name, [id, t.id]);
    return;
  }
  if (['minorImage', 'conjureObject', 'alchemy', 'reshape'].includes(key)) {
    check(choice.length > 0, 'Wpisz opis.');
    if (key === 'reshape') {
      const e = combat.effects.find(
        (e) => e.sourceId === id && e.tags.includes('domain-minorImage'),
      );
      if (!e) throw new RuleError('Brak aktywnej iluzji.');
      pay(s, c, x, 'action');
      e.label = choice.slice(0, 100);
      return;
    }
    pay(s, c, x, 'action');
    clear();
    mark(
      c,
      key === 'minorImage' ? 10 : 600,
      choice,
      '',
      key === 'alchemy' ? focus(choice.slice(0, 60), 600) : null,
    );
    return;
  }
  if (key === 'preserve') {
    const sum = targets.reduce((a, b) => a + b.amount, 0);
    check(sum > 0 && sum <= 5 * x.rank, 'Przekroczona pula lub brak przydzielonych PŻ.');
    chosen.forEach((v, i) =>
      check(
        !['construct', 'undead'].includes(v.creatureType) &&
          targets[i].amount > 0 &&
          v.hp.current + targets[i].amount <= Math.floor(v.hp.max / 2),
        'Leczenie tylko do połowy PŻ. Wyklucz konstrukty i nieumarłych.',
      ),
    );
    pay(s, c, x, 'action');
    chosen.forEach((v, i) => {
      const hp = v.hp.current;
      receiveHealing(s, v, targets[i].amount);
      combatLog(s, v.name + ' · +' + (v.hp.current - hp) + ' PŻ', [id, v.id]);
    });
  } else if (key === 'ages') {
    check(
      Object.hasOwn(skills, choice) || skilledToolChoices.includes(choice),
      'Wybierz umiejętność lub narzędzie.',
    );
    pay(s, c, x, 'action');
    mark(c, 100, x.name + ' · ' + choice, 'training-' + choice);
  } else if (key === 'blessing') {
    check(chosen.length === 1 && t !== c);
    pay(s, c, x, 'action');
    clear();
    mark(t, 600);
  } else if (key === 'cloak') {
    pay(s, c, x, 'action');
    clear();
    mark(c, 1, x.name, 'strike-end', null, 'invisible');
  } else if (key === 'corona') {
    if (existing.length) {
      consumeAction(s, c, 'action');
      clear();
      return;
    }
    pay(s, c, x, 'action');
    const e = mark(c, 10);
    if (e) {
      e.radius = x.range;
      e.recipients = chosen.filter((a) => a !== c).map((a) => a.id);
    }
  } else if (key === 'dawn' || key === 'charm') {
    const dawn = key === 'dawn';
    if (dawn) check(!chosen.includes(c), 'Wybierz wrogów.');
    if (!dawn)
      check(
        chosen.length &&
          chosen.every(
            (a) =>
              ['plant', 'beast'].includes(a.creatureType) &&
              !hasEffect(combat, a.id, 'deafened', a) &&
              canSee(s, a, c),
          ),
        'Wybierz bestie lub rośliny, które cię widzą i słyszą.',
      );
    pay(s, c, x, 'action');
    if (dawn) {
      for (const z of [...combat.concentrations])
        if (
          z.spellId === 'darkness' &&
          z.area &&
          feetDistance(token, z.area, s.scene.grid.size) <= x.range
        )
          endConcentration(s, z.actorId, 'rozproszona ciemność');
      const raw = Array.from({ length: x.count ?? 2 }, () => die(x.sides ?? 10)).reduce(
        (a, b) => a + b,
        x.rank,
      );
      for (const a of chosen) {
        const n = save(s, c, a, 'con', d20) ? Math.floor(raw / 2) : raw;
        receiveDamage(s, a, n, d20, 'radiant', false, true);
        combatLog(s, a.name + ' · ' + n + ' promienistych przed odpornością', [id, a.id]);
      }
    } else
      for (const a of chosen)
        if (!save(s, c, a, 'wis', d20)) mark(a, 10, x.name, '', null, 'charmed');
  } else if (key === 'master') {
    const followers = combat.effects.filter(
      (e) => e.sourceId === id && e.tags.includes('domain-charm'),
    );
    check(followers.length && choice, 'Brak zauroczonych stworzeń lub rozkazu.');
    pay(s, c, x, 'bonus');
    for (const e of followers) {
      e.label = ('Rozkaz · ' + choice).slice(0, 100);
      e.tags = e.tags.filter((k) => !k.startsWith('order-'));
      const command = new Map([
        ['Unik', 'dodge'],
        ['Sprint', 'dash'],
        ['Odskok', 'disengage'],
      ]).get(choice);
      if (command) e.tags.push('order-' + command);
    }
    combatLog(s, c.name + ' · rozkaz grupie · ' + choice, [id, ...followers.map((e) => e.actorId)]);
  } else if (key === 'thought') {
    if (t && mentalWardReason(t, 'mind-reading', id)) throw new RuleError('Osłona umysłu.');
    check(chosen.length === 1 && t !== c && canSee(s, c, t));
    if (choice) {
      check(
        existing.some((e) => e.actorId === t.id && !e.tags.includes('suggestion')),
        'Najpierw odczytaj myśli tego celu.',
      );
      consumeAction(s, c, 'action');
      combat.effects = combat.effects.filter((e) => !(e.actorId === t.id && existing.includes(e)));
      if (!immunityReason(t, 'charmed')) {
        const cid = focus('Suggestion', 4800);
        mark(t, 4800, 'Suggestion · ' + choice, 'suggestion', cid);
        combatLog(s, 'Suggestion · ' + choice, [id, t.id]);
      }
    } else {
      check(
        !combat.effects.some(
          (e) => e.actorId === t.id && e.sourceId === id && e.tags.includes('thought-lock'),
        ),
        'Cel obronił się. Odczekaj do długiego odpoczynku.',
      );
      pay(s, c, x, 'action');
      if (save(s, c, t, 'wis', d20))
        addCondition(
          s,
          t.id,
          'domain',
          'Read Thoughts · blokada do odpoczynku',
          id,
          null,
          0,
          null,
          10,
          'end',
          ['thought-lock'],
        );
      else mark(t, 10, x.name + ' · powierzchowne myśli');
    }
  } else if (key === 'vision') {
    check(!!choice, 'Opisz badane miejsce albo trzymany przedmiot.');
    pay(s, c, x, 'free');
    const n = Math.max(1, abilityScore(c, 'wis'));
    const cid = focus(x.name, n * 10);
    mark(c, n * 10, x.name + ' · ' + choice, '', cid);
    combatLog(
      s,
      x.name +
        ' · ' +
        choice +
        ' · do ' +
        n +
        ' min, wstecz do ' +
        n +
        ' dni. Po każdej minucie MG ujawnia jedno wydarzenie albo właściciela.',
      [id],
    );
  } else if (key === 'sky' || key === 'wings') {
    const off = existing.length > 0;
    check(!off || !token.altitude, 'Najpierw wyląduj.');
    check(
      key === 'wings' || off || choice === 'outside',
      'Potwierdź otwartą przestrzeń poza podziemiami.',
    );
    pay(s, c, x, key === 'wings' ? 'bonus' : 'free');
    clear();
    if (!off) mark(c, 0, x.name, token.naturalFlight ? 'had-flight' : '');
    token.naturalFlight = !off || existing.some((e) => e.tags.includes('had-flight'));
    token.flying = token.naturalFlight || c.flight.active;
    token.revision++;
  } else if (key === 'copy') {
    const moving = existing.length > 0;
    check(
      points.length > 0 &&
        (moving ? points.length === existing.length : points.length <= (x.rank >= 17 ? 4 : 1)),
      'Wybierz pozycje iluzji.',
    );
    points.forEach((v, i) => {
      check(
        v.x >= 0 &&
          v.y >= 0 &&
          v.x <= s.scene.width &&
          v.y <= s.scene.height &&
          feetDistance(token, v, s.scene.grid.size) <= (moving ? 120 : x.range) + 0.01 &&
          !crossesWall(s, token, v) &&
          (!moving || feetDistance(existing[i].position!, v, s.scene.grid.size) <= 30.01),
        'Iluzja poza mapą, za ścianą lub za daleko.',
      );
    });
    if (!moving)
      check(
        new Set(points.map((v) => v.x + ',' + v.y)).size === points.length &&
          !points.some((v) =>
            s.scene.tokens.some((a) => feetDistance(a, v, s.scene.grid.size) < 5),
          ),
        'Wybierz wolne pola.',
      );
    if (moving) {
      consumeAction(s, c, 'bonus');
      existing.forEach((e, i) => (e.position = points[i]));
    } else {
      pay(s, c, x, 'action');
      const cid = focus(x.name, x.rounds ?? 10);
      points.forEach((v, i) => {
        const e = mark(c, 10, x.name + ' ' + (i + 1), '', cid);
        if (e) e.position = v;
      });
    }
  }
}

export function absorbWard(s: Campaign, t: Actor, damage: number) {
  if (damage <= 0) return damage;
  for (const c of [t, ...s.characters.filter((a) => a !== t)]) {
    if (!c.arcana.ward || !domainPower(c, 'arcaneWard')) continue;
    if (c !== t) {
      const x = enabled(s, c, 'projectWard');
      if (
        !x ||
        c.domainTargets.projectWard !== t.id ||
        domainDistance(s, c.id, t.id) > x.range ||
        !canSee(s, c, t) ||
        !pay(s, c, x, 'reaction', true)
      )
        continue;
    }
    const n = Math.min(damage, c.arcana.ward);
    c.arcana.ward -= n;
    damage -= n;
    c.revision++;
    combatLog(s, c.name + ' · Arcane Ward −' + n + ' · pozostało ' + c.arcana.ward, [c.id, t.id]);
    if (!damage) break;
  }
  return damage;
}
export function avoidHit(s: Campaign, c: Actor) {
  const x = enabled(s, c, 'falseSelf');
  return !!x && pay(s, c, x, 'reaction', true);
}
export function schoolCast(s: Campaign, c: Actor, school: string, level: number, spent: boolean) {
  if (!level) return;
  const ward = domainPower(c, 'arcaneWard');
  if (school === 'abjuration' && ward) {
    const max = Math.max(1, 2 * ward.rank + modifier(abilityScore(c, 'int')));
    c.arcana.ward = c.arcana.ward === null ? max : Math.min(max, c.arcana.ward + 2 * level);
    combatLog(s, c.name + ' · Arcane Ward ' + c.arcana.ward + '/' + max, [c.id]);
  }
  if (school === 'conjuration' && domainPower(c, 'transpose')) {
    const r = c.resources.find((r) => r.id === 'transpose');
    if (r) r.remaining = r.max;
  }
  if (school === 'transmutation' && c.arcana.stone) c.arcana.change = true;
  if (school === 'divination' && spent && domainPower(c, 'expertDiv')) {
    for (let i = Math.min(5, level - 1) - 1; i >= 0; i--) {
      const slot = c.slots[i];
      if (slot && slot.remaining < slot.max) {
        slot.remaining++;
        combatLog(s, c.name + ' · Expert Divination +1 · krąg ' + (i + 1), [c.id]);
        break;
      }
    }
  }
}

function releaseCommand(t: Actor) {
  if (!t.commanded) return;
  t.ownerId = t.commanded.owner;
  t.summon = null;
  delete t.commanded;
  t.revision++;
}
export function advanceCommands(s: Campaign, minutes: number, die: Die) {
  for (const t of s.characters) {
    const bond = t.commanded;
    if (!bond) continue;
    const c = s.characters.find((v) => v.id === bond.caster);
    if (!c) {
      releaseCommand(t);
      continue;
    }
    if (abilityScore(t, 'int') < 12) continue;
    bond.minutes += minutes;
    while (bond.minutes >= 60) {
      bond.minutes -= 60;
      if (save(s, c, t, 'cha', () => die(20), true)) {
        c.arcana.resisted.push(t.id);
        c.revision++;
        releaseCommand(t);
        break;
      }
    }
  }
}
export function redirectCharm(
  s: Campaign,
  a: Actor,
  action: NonNullable<ChatEntry['action']>,
  d20: () => number,
) {
  const hit = action.targets?.[0],
    c = s.characters.find((v) => v.id === hit?.id);
  if (!hit || !c || c === a || action.targets?.length !== 1) return;
  const x = enabled(s, c, 'instinct');
  if (
    !x ||
    domainDistance(s, a.id, c.id) > x.range ||
    !canSee(s, c, a) ||
    c.arcana.immuneCharm.includes(a.id)
  )
    return;
  const weapon = a.weapons.find((w) => w.id === action.sourceId);
  const range = weapon
    ? Number(weapon.range.match(/\d+/g)?.at(-1) ?? 5)
    : a.spells.find((q) => (q.canonicalId ?? q.id) === action.sourceId)?.targeting.rangeFeet;
  if (!range) return;
  const t = s.characters
    .filter(
      (v) =>
        v !== a &&
        v !== c &&
        v.creatureType !== 'object' &&
        v.lifeState !== 'dead' &&
        s.scene.tokens.some((p) => p.id === v.id && p.visible) &&
        canSee(s, a, v) &&
        domainDistance(s, a.id, v.id) <= range + 0.01,
    )
    .sort((u, v) => domainDistance(s, a.id, u.id) - domainDistance(s, a.id, v.id))[0];
  if (!t || !pay(s, c, x, 'reaction', true)) return;
  if (save(s, c, a, 'wis', d20, true)) {
    c.arcana.immuneCharm.push(a.id);
    return;
  }
  hit.id = t.id;
  combatLog(s, x.name + ' → ' + t.name, [a.id, c.id, t.id]);
}
