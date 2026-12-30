import { confusedTurn } from './confusion.js';
import { callGuests } from './wild-guests.js';
import { randomUUID } from 'node:crypto';
import { enterForm } from './wild-shape.js';
import { wildForms } from '../shared/beast-forms.js';
import { inspirationDie } from '../shared/traditions.js';
import { domainPower, domainDistance } from '../shared/domain-powers.js';
import { surgeName } from '../shared/origins.js';
import { damageKey } from '../shared/progression-schema.js';
import { saveBonus, modifier, proficiency, type Character as C } from '../shared/characters.js';
import { abilityScore, immunityReason } from '../shared/character-extras.js';
import type { Campaign as S } from '../shared/model.js';
import {
  addCondition,
  combatLog,
  consumeAction,
  receiveDamage,
  receiveHealing,
  isIncapacitated,
} from './combat-rules.js';
import { shiftPlane } from './charge-reactions.js';
import { RuleError } from './errors.js';
import { crossesWall } from '../shared/utility-powers.js';
import { drawD20 } from './rules-runtime.js';
import { hasEffect } from '../shared/effects.js';
type Die = (n: number) => number;
export function armed(c: C, id: string) {
  return c.autoTraits[id] === 'on' && domainPower(c, id);
}
export function trigger(s: S, c: C, id: string, reaction = false, sp = 0) {
  const x = armed(c, id);
  if (!x || !c.hp.current || c.plane || isIncapacitated(s, c.id)) return false;
  const pool = c.resources.find((r) => r.id === (sp ? 'sorcery-points' : x.pool));
  if ((sp || x.pool) && (!pool || pool.remaining < (sp || 1))) return false;
  if (reaction) {
    if (!s.combat.active) return false;
    try {
      consumeAction(s, c, 'reaction');
    } catch (e) {
      if (e instanceof RuleError) return false;
      throw e;
    }
  }
  if (pool) pool.remaining -= sp || 1;
  c.revision++;
  combatLog(s, c.name + ' · ' + x.name, [c.id]);
  return true;
}
export function rollMode(
  s: S,
  c: C,
  mode: 'normal' | 'advantage' | 'disadvantage',
  target?: string,
) {
  const riposte =
    target &&
    s.combat.effects.find(
      (e) => e.sourceId === c.id && e.actorId === target && e.tags.includes('entropic-return'),
    );
  if (riposte) s.combat.effects = s.combat.effects.filter((e) => e !== riposte);
  if (
    !riposte &&
    (mode === 'advantage' ||
      s.replacements.some((v) => v.targetId === c.id) ||
      !trigger(s, c, 'tides'))
  )
    return mode;
  return mode === 'disadvantage' ? ('normal' as const) : ('advantage' as const);
}
function rollPower(c: C, id: string, die: Die, count: number, sides: number) {
  const x = domainPower(c, id);
  return Array.from({ length: x?.count ?? count }, () => die(x?.sides ?? sides)).reduce(
    (sum, v) => sum + v,
    0,
  );
}
export function music(s: S, c: C, kind: string, die: Die, weapon = true) {
  let value = 0;
  const effect = s.combat.effects.find(
    (e) =>
      e.actorId === c.id && e.tags.includes('domain-inspire') && e.tags.includes('music-' + kind),
  );
  if (effect && (kind !== 'damage' || weapon)) {
    let ok = true;
    if (kind === 'ac') {
      try {
        consumeAction(s, c, 'reaction');
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        ok = false;
      }
    }
    if (ok) {
      const read = (key: string, max: number) =>
        Math.min(max, Number(effect.tags.find((t) => t.startsWith(key))?.slice(key.length)) || 1);
      for (let i = 0; i < read('count-', 10); i++) value += die(read('die-', 12));
      s.combat.effects = s.combat.effects.filter((e) => e !== effect);
      combatLog(s, c.name + ' · ' + effect.label + ' +' + value, [c.id]);
    }
  }
  if (kind === 'check' && trigger(s, c, 'peerless'))
    value += rollPower(c, 'peerless', die, 1, inspirationDie(domainPower(c, 'peerless')!.rank));
  if (['attack', 'damage', 'check'].includes(kind))
    for (const bard of s.characters) {
      if (bard.domainTargets.cutWords !== c.id || bard.domainTargets.cutMode !== kind) continue;
      const x = armed(bard, 'cutWords'),
        a = s.scene.tokens.find((t) => t.id === bard.id),
        b = s.scene.tokens.find((t) => t.id === c.id);
      if (
        !x ||
        !a ||
        !b ||
        domainDistance(s, bard.id, c.id) > x.range ||
        crossesWall(s, a, b) ||
        hasEffect(s.combat, c.id, 'deafened', c) ||
        hasEffect(s.combat, c.id, 'invisible', c) ||
        hasEffect(s.combat, bard.id, 'blinded', bard) ||
        immunityReason(c, 'charmed') ||
        !trigger(s, bard, 'cutWords', true)
      )
        continue;
      value -= rollPower(bard, 'cutWords', die, 1, inspirationDie(x.rank));
      break;
    }
  return value;
}
export function sanctuary(s: S, attacker: C, target: C, d20: () => number, die: Die) {
  if (
    !domainPower(target, 'sanctuaryLand') ||
    !['beast', 'plant'].includes(attacker.creatureType) ||
    s.combat.effects.some(
      (e) =>
        e.actorId === attacker.id &&
        e.sourceId === target.id &&
        e.tags.includes('domain-land-pass'),
    )
  )
    return false;
  const dc = 8 + proficiency(target) + modifier(abilityScore(target, 'wis')) + target.spellBonus;
  const roll =
    drawD20(s, attacker, 'save', d20, 1, 'normal').natural +
    saveBonus(attacker, 'wis') +
    luckBonus(s, attacker, false, die);
  combatLog(
    s,
    attacker.name +
      ' · Nature’s Sanctuary · WIS ' +
      roll +
      ' / ST ' +
      dc +
      (roll < dc ? ' · atak utracony' : ' · odporność 24 h'),
    [attacker.id, target.id],
  );
  if (roll >= dc)
    addCondition(
      s,
      attacker.id,
      'domain',
      'Nature’s Sanctuary · odporność',
      target.id,
      null,
      14400,
      null,
      10,
      'end',
      ['domain-land-pass'],
    );
  return roll < dc;
}
export function luckBonus(s: S, c: C, attack: boolean, die: Die, check = false) {
  let n = !attack && trigger(s, c, 'ownLuck') ? rollPower(c, 'ownLuck', die, 1, 10) : 0;
  n += music(s, c, attack ? 'attack' : check ? 'check' : 'save', die);
  for (const a of s.characters) {
    if (a === c || a.domainTargets.bend !== c.id) continue;
    const x = armed(a, 'bend'),
      src = s.scene.tokens.find((t) => t.id === a.id),
      t = s.scene.tokens.find((t) => t.id === c.id);
    if (
      !x ||
      !src ||
      !t ||
      domainDistance(s, a.id, c.id) > x.range ||
      crossesWall(s, src, t) ||
      hasEffect(s.combat, a.id, 'blinded', a) ||
      hasEffect(s.combat, c.id, 'invisible', c) ||
      !trigger(s, a, 'bend', true, 2)
    )
      continue;
    n += (a.domainTargets.bendSign === 'minus' ? -1 : 1) * rollPower(a, 'bend', die, 1, 4);
  }
  if (n) combatLog(s, c.name + ' · korekta rzutu ' + (n > 0 ? '+' : '') + n, [c.id]);
  return n;
}
export function chaSave(s: S, c: C, t: C, d20: () => number, condition: string) {
  if (immunityReason(t, condition as 'charmed')) return true;
  const dc = 8 + proficiency(c) + modifier(abilityScore(c, 'cha')) + c.spellBonus;
  const mode = rollMode(
    s,
    t,
    t.features.some((f) => f.enabled && f.advantageConditions?.includes(condition as 'charmed'))
      ? 'advantage'
      : 'normal',
  );
  const v =
    drawD20(s, t, 'save', d20, mode === 'normal' ? 1 : 2, mode).natural +
    saveBonus(t, 'wis') +
    luckBonus(s, t, false, (n) => 1 + Math.floor(((d20() - 1) * n) / 20));
  combatLog(s, t.name + ' · WIS ' + v + ' / ST ' + dc, [c.id, t.id]);
  return v >= dc;
}
export function reflectCharm(s: S, c: C, t: C, d20: () => number) {
  if (c !== t && trigger(s, c, 'beguiling', true) && !chaSave(s, c, t, d20, 'charmed'))
    addCondition(
      s,
      t.id,
      'charmed',
      'Beguiling Defenses',
      c.id,
      null,
      domainPower(c, 'beguiling')?.rounds ?? 10,
      null,
      10,
      'end',
      ['domain-beguiling'],
    );
}
export function wildVulnerability(s: S, c: C, type: string) {
  return s.combat.effects.some(
    (e) =>
      e.actorId === c.id &&
      (e.tags.includes('plant') ||
        (damageKey(type) === 'piercing' && e.tags.includes('wild-pierce'))),
  );
}
export function resistOrigin(s: S, c: C, type: string, bypass = false) {
  return (
    (!bypass && !!c.arcana.resist && c.arcana.resist === damageKey(type)) ||
    s.combat.effects.some(
      (e) =>
        e.actorId === c.id &&
        (e.tags.includes('wild-all') || e.tags.includes('affinity-' + damageKey(type))),
    )
  );
}
export function afterDamage(s: S, c: C, a: C, psychic: number, hit: boolean, d20: () => number) {
  if (a === c) return;
  if (psychic && domainPower(c, 'thoughtShield')) {
    combatLog(s, c.name + ' · Thought Shield → ' + a.name + ' · ' + psychic, [c.id, a.id]);
    receiveDamage(s, a, psychic, d20, 'psychic', false, true);
  }
  if (
    hit &&
    s.combat.active &&
    c.hp.current &&
    !c.plane &&
    c.creatureType !== 'object' &&
    trigger(s, a, 'hell')
  ) {
    c.arcana.hell = a.id;
    delete c.turnUses.hellReady;
    shiftPlane(s, c, 'Hurl Through Hell');
  }
}
export function finishHell(s: S, id: string, die: Die, d20: () => number, force = false) {
  for (const t of s.characters)
    if (t.arcana.hell === id && (force || t.turnUses.hellReady)) {
      delete t.turnUses.hellReady;
      delete t.arcana.hell;
      if (t.plane?.name === 'Wild Magic · Astral') {
        shiftPlane(s, t, '');
        continue;
      }
      if (t.plane?.name !== 'Hurl Through Hell') continue;
      shiftPlane(s, t, '');
      if (t.creatureType === 'fiend') continue;
      const caster = s.characters.find((v) => v.id === id);
      const n = rollPower(caster ?? t, 'hell', die, 10, 10);
      combatLog(s, t.name + ' · Hurl Through Hell · ' + n, [id, t.id]);
      receiveDamage(s, t, n, d20, 'psychic', false, true);
    }
}
export function vesselExit(s: S, c: C) {
  for (const t of s.characters)
    if (t.arcana.vessel === c.id || t === c) {
      delete t.arcana.vessel;
      delete t.arcana.minutes;
      if (t.plane?.name === 'Genie’s Vessel') shiftPlane(s, t, '');
    }
}
export function originTurn(s: S, c: C, d20: () => number, die: Die) {
  delete c.turnUses.extraAction;
  for (const light of s.combat.effects.filter(
    (e) => e.tags.includes('wild-glow') && e.actorId !== c.id,
  )) {
    if (domainDistance(s, light.actorId, c.id) <= 5.01)
      addCondition(s, c.id, 'blinded', 'Poświata', c.id, null, 1, null, 10, 'end', ['strike-end']);
  }
  const confusion = s.combat.effects.find(
    (e) => e.actorId === c.id && e.tags.some((t) => t.startsWith('confusion-')),
  );
  if (confusion) {
    const roll = die(10),
      a = s.combat.actors.find((v) => v.id === c.id);
    if (a) {
      confusedTurn(s, c, roll, d20, die);
      a.reaction = false;
      if (roll < 9) {
        a.action = a.bonus = false;
        a.hasteAction = false;
        a.attackAction = false;
        a.attacks = 0;
        addCondition(s, c.id, 'domain', 'Confusion', c.id, null, 1, null, 10, 'end', [
          'strike-end',
          'confused-still',
        ]);
      }
    }
    combatLog(
      s,
      c.name +
        ' · Confusion ' +
        roll +
        ' · ' +
        (roll === 1
          ? 'losowy kierunek ruchu'
          : roll <= 6
            ? 'bez akcji i ruchu'
            : roll <= 8
              ? 'atak na losowy cel w zasięgu'
              : 'normalna tura'),
      [c.id],
    );
  }
  if (c.arcana.vessel === c.id && c.arcana.minutes !== undefined && (c.arcana.minutes -= 0.1) <= 0)
    vesselExit(s, c);
  for (const a of s.characters) {
    delete a.turnUses.bombard;
    if (a.arcana.hell === c.id) a.turnUses.hellReady = 'yes';
  }
  for (const e of [...s.combat.effects]) {
    if (e.actorId !== c.id) continue;
    if (e.tags.includes('wild-heal') && c.hp.current) receiveHealing(s, c, 5);
    if (e.tags.includes('wild-loop') && !c.arcana.surge) rollSurge(s, c, die, d20, true);
    if (!e.tags.includes('aura-check') || e.tags.includes('aura-tested')) continue;
    const a = s.characters.find((v) => v.id === e.sourceId),
      x = a && domainPower(a, 'dragonAura');
    if (!a || !x || c.plane || domainDistance(s, c.id, a.id) > x.range) continue;
    const cond = e.tags.includes('awe') ? 'charmed' : 'frightened';
    e.tags.push('aura-tested');
    if (chaSave(s, a, c, d20, cond)) {
      addCondition(
        s,
        c.id,
        'domain',
        'Odporność · Draconic Presence',
        a.id,
        null,
        14400,
        null,
        10,
        'end',
        ['domain-dragonImmune'],
      );
      continue;
    }
    addCondition(s, c.id, cond, x.name, a.id, e.concentrationId, x.rounds ?? 10, null, 10, 'end', [
      'domain-dragonAura',
    ]);
  }
}
export function rollSurge(s: S, c: C, die: Die, d20: () => number, loop = false) {
  const results = Array.from({ length: domainPower(c, 'controlChaos') ? 2 : 1 }, () => die(100));
  combatLog(s, c.name + ' · Wild Magic · ' + results.map(surgeName).join(' / '), [c.id]);
  if (results.length === 2) {
    c.arcana.surge = results;
    c.revision++;
    return;
  }
  if (!loop || results[0] > 2) applySurge(s, c, results[0], die, d20);
}
export function checkSurge(s: S, c: C, die: Die, d20: () => number) {
  if (!armed(c, 'surge') || c.arcana.surge) return;
  const pool = c.resources.find((r) => r.id === 'tides');
  if (pool && !pool.remaining) {
    pool.remaining = 1;
    combatLog(s, 'Tides of Chaos · odnowienie', [c.id]);
  } else {
    const n = d20();
    combatLog(s, c.name + ' · Wild Magic k20 · ' + n, [c.id]);
    if (n !== 1) return;
  }
  rollSurge(s, c, die, d20);
}

export function applySurge(s: S, c: C, n: number, die: Die, d20: () => number) {
  delete c.arcana.surge;
  c.revision++;
  const key = n % 2 ? n : n - 1,
    label = surgeName(n);
  const mark = (
    t: C,
    tag: string,
    rounds = 10,
    condition:
      | 'domain'
      | 'invisible'
      | 'frightened'
      | 'poisoned'
      | 'prone'
      | 'incapacitated'
      | 'flying' = 'domain',
  ) => {
    addCondition(s, t.id, condition, label, c.id, null, rounds, null, 10, 'end', [
      'domain-wild',
      tag,
    ]);
  };
  const nearby = (r: number) =>
    s.characters.filter(
      (t) =>
        !t.plane &&
        t.lifeState !== 'dead' &&
        t.creatureType !== 'object' &&
        domainDistance(s, c.id, t.id) <= r + 0.01,
    );
  const toss = (count: number, sides: number) =>
    Array.from({ length: count }, () => die(sides)).reduce((a, b) => a + b, 0);
  const tags: Record<number, string> = {
    1: 'wild-loop',
    3: 'see-invisibility',
    15: 'wild-heal',
    25: 'wild-eye',
    43: 'wild-step',
    21: 'wild-save',
    27: 'wild-quick',
    33: 'wild-max',
    49: 'wild-silent',
    51: 'wild-shield',
    71: 'wild-all',
  };
  const log = (msg: string) => combatLog(s, c.name + ' · ' + label + ' · ' + msg, [c.id]);
  if (tags[key]) {
    if (
      key === 1 &&
      s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('wild-loop'))
    )
      return;
    mark(c, tags[key]);
    log('10 rund');
    return;
  }
  const dc = 8 + proficiency(c) + modifier(abilityScore(c, 'cha')) + c.spellBonus;
  const zone = (id: string, sizeFeet: number, rounds: number) => {
    const b = s.scene.tokens.find((t) => t.id === c.id);
    if (!b) return;
    s.combat.zones.push({
      id: randomUUID(),
      actorId: c.id,
      spellId: id,
      label: id === 'dose-grease' ? 'Grease · ST ' + dc : label,
      expiresRound: s.combat.round + rounds,
      area: {
        shape: id === 'dose-grease' ? 'cube' : 'circle',
        sizeFeet,
        widthFeet: sizeFeet,
        angle: 0,
        x: b.x,
        y: b.y,
      },
    });
  };
  switch (key) {
    case 9:
      mark(c, 'wild-missiles', 1);
      log('W panelu rozbłysku rozdziel 7 pocisków.');
      break;
    case 13:
      for (const t of nearby(10)) if (d20() + saveBonus(t, 'wis') < dc) mark(t, 'confusion-' + dc);
      break;
    case 45:
    case 87: {
      const list = key === 45 ? [c] : nearby(60);
      if (!list.length) break;
      const t = list[die(list.length) - 1];
      if (!t) break;
      const duration = 100;
      addCondition(s, t.id, 'flying', label, t.id, null, duration, null, 10, 'end', [
        'domain-wild',
        key === 45 ? 'wild-levitate' : 'wild-flight',
      ]);
      if (!t.flight.active) t.flight = { active: true, expiresRound: s.combat.round + duration };
      const b = s.scene.tokens.find((v) => v.id === t.id);
      if (b) {
        b.flying = true;
        if (key === 45) b.altitude = Math.max(20, b.altitude ?? 0);
        b.revision++;
      }
      t.revision++;
      log(t.name);
      break;
    }
    case 63:
      zone('wild-fog', 20, 600);
      break;
    case 75:
      mark(c, 'wild-glow');
      break;
    case 77: {
      if (d20() + saveBonus(c, 'wis') >= dc) {
        log('Udana obrona MĄD');
        break;
      }
      const sheep = wildForms.find((f) => f.id === 'sheep')!;
      enterForm(s, c, sheep, 60, 'poly:wild');
      break;
    }
    case 85: {
      s.combat.effects = s.combat.effects.filter(
        (e) => e.actorId !== c.id || !e.tags.includes('mirror'),
      );
      for (let i = 0; i < 3; i++) mark(c, 'mirror');
      break;
    }
    case 93:
      addCondition(s, c.id, 'enlarged', label, c.id, null, 10);
      break;
    case 7: {
      const raw = toss(8, 6),
        dc = 8 + proficiency(c) + modifier(abilityScore(c, 'cha')) + c.spellBonus;
      for (const t of nearby(20)) {
        const v = d20() + saveBonus(t, 'dex');
        const dmg = v >= dc ? Math.floor(raw / 2) : raw;
        combatLog(s, t.name + ' · Fireball · ZR ' + v + ' / ' + dc + ' · ' + dmg, [t.id, c.id]);
        receiveDamage(s, t, dmg, d20, 'fire', false, true);
      }
      break;
    }
    case 5:
    case 37:
    case 47: {
      callGuests(s, c.id, key, key === 37 ? die(6) : 1);
      break;
    }
    case 17:
    case 23:
    case 55:
    case 53:
    case 57:
    case 61:
    case 79:
    case 91:
    case 97: {
      mark(
        c,
        'wild-story',
        ({ 17: 0, 23: 0, 55: 14400, 53: 8400, 79: 1 } as Record<number, number>)[key] ?? 10,
      );
      log('efekt fabularny · MG');
      break;
    }
    case 29:
      mark(c, 'wild-jump', 1);
      break;
    case 31:
      if (s.combat.active && !c.plane) {
        c.arcana.hell = c.id;
        delete c.turnUses.hellReady;
        shiftPlane(s, c, 'Wild Magic · Astral');
      } else log('MG rozlicza chwilowe zniknięcie');
      break;
    case 65:
      mark(c, 'wild-lightning', 1);
      break;
    case 95:
      for (const t of nearby(30)) mark(t, 'wild-pierce');
      break;
    case 11:
    case 35: {
      const v = die(10);
      log((v % 2 ? '-' : '+') + v + (key === 11 ? ' cali' : ' lat'));
      break;
    }
    case 19:
      for (const t of nearby(5))
        if (!t.flight.active && d20() + saveBonus(t, 'dex') < dc) mark(t, 'grease', 0, 'prone');
      zone('dose-grease', 10, 10);
      break;
    case 39: {
      const hp = toss(2, 10);
      receiveHealing(s, c, hp);
      log('+' + hp + ' PŻ');
      break;
    }
    case 41:
      mark(c, 'plant', 1, 'incapacitated');
      log('Bezwład i podatność na wszystkie obrażenia.');
      break;
    case 59: {
      const slot = c.slots.find((v) => v.remaining < v.max);
      if (slot) slot.remaining++;
      log(slot ? 'odzyskano slot' : 'brak zużytych slotów');
      break;
    }
    case 67: {
      const t = nearby(10000)
        .filter((t) => t !== c)
        .sort((a, b) => domainDistance(s, c.id, a.id) - domainDistance(s, c.id, b.id))[0];
      if (t) addCondition(s, c.id, 'frightened', label, t.id, null, 1);
      break;
    }
    case 69:
      for (const t of nearby(30)) mark(t, 'break-action', 10, 'invisible');
      break;
    case 73: {
      const list = nearby(60);
      if (list.length) mark(list[die(list.length) - 1], 'poison', die(4) * 600, 'poisoned');
      break;
    }
    case 81: {
      const a = s.combat.actors.find((a) => a.id === c.id);
      if (a) {
        if (a.action || (a.attackAction && a.attacks)) c.turnUses.extraAction = 'ready';
        else {
          a.action = true;
          a.attackAction = false;
          a.attacks = c.attacksPerAction;
        }
      }
      log('Dodatkowa akcja w bieżącej turze');
      break;
    }
    case 83: {
      let total = 0;
      for (const t of nearby(30)) {
        const before = t.hp.current + t.hp.temp;
        receiveDamage(s, t, die(10), d20, 'necrotic', false, true);
        total += before - t.hp.current - t.hp.temp;
      }
      if (c.lifeState !== 'dead') receiveHealing(s, c, total);
      log('+' + total + ' PŻ');
      break;
    }
    case 89:
      mark(c, 'break-action', 10, 'invisible');
      break;
    case 99: {
      const r = c.resources.find((r) => r.id === 'sorcery-points');
      if (r) r.remaining = r.max;
      log('odnowiono SP');
      break;
    }
    default:
      log('rozlicza MG');
  }
}

export function endConfusion(s: S, c: C, d20: () => number) {
  s.combat.effects = s.combat.effects.filter((e) => {
    if (e.actorId !== c.id) return true;
    const tag = e.tags.find((t) => t.startsWith('confusion-'));
    return !tag || d20() + saveBonus(c, 'wis') < Number(tag.split('-')[1]);
  });
}
export function mirrorIntercept(
  s: S,
  target: C,
  attacker: string,
  roll: number,
  natural: number,
  d20: () => number,
) {
  const copies = s.combat.effects.filter(
    (e) => e.actorId === target.id && e.tags.includes('mirror'),
  );
  const source = s.characters.find((v) => v.id === attacker);
  if (
    source &&
    (domainPower(source, 'trueVision')?.range ?? -1) >= domainDistance(s, attacker, target.id)
  )
    return false;
  if (
    !copies.length ||
    hasEffect(s.combat, attacker, 'blinded') ||
    d20() < (copies.length >= 3 ? 6 : copies.length === 2 ? 8 : 11)
  )
    return false;
  const hit =
    natural === 20 || (natural !== 1 && roll >= 10 + modifier(abilityScore(target, 'dex')));
  if (hit) s.combat.effects = s.combat.effects.filter((e) => e !== copies[0]);
  combatLog(s, 'Mirror Image · ' + (hit ? 'zniszczono kopię' : 'pudło w kopię'), [
    target.id,
    attacker,
  ]);
  return true;
}
