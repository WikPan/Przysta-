import { offerOpportunity } from './opportunity.js';
import { maneuverDie } from './maneuvers.js';
import { equipmentErrors } from '../shared/equipment.js';
import { randomUUID } from 'node:crypto';
import { domainPower, domainDistance as dist, type Power } from '../shared/domain-powers.js';
import { martialOptions, disciplines } from '../shared/martial.js';
import { abilityScore } from '../shared/character-extras.js';
import {
  type Character as C,
  modifier,
  armorClass,
  skillBonus,
  saveBonus,
  proficiency,
  spellCastingAbility,
} from '../shared/characters.js';
import { type Campaign as S, snapPosition } from '../shared/model.js';
import { crossesWall } from '../shared/utility-powers.js';
import { defensiveAura } from '../shared/ward-rules.js';
import { effectiveSpeed } from '../shared/effects.js';
import {
  addCondition,
  combatLog,
  consumeAction,
  endConcentration,
  isIncapacitated,
  receiveDamage,
  receiveHealing,
  applyMovementZones,
} from './combat-rules.js';
import { drawD20 } from './rules-runtime.js';
import { RuleError } from './errors.js';
import { friend } from './oath-rules.js';
function need(ok: unknown, msg = 'Wybierz prawidłowy wariant i cel.'): asserts ok {
  if (!ok) throw new RuleError(msg);
}
const score = (c: C, k: C['spellAbility']) => modifier(abilityScore(c, k));
const token = (s: S, c: C) => s.scene.tokens.find((t) => t.id === c.id)!;
export function martialSave(
  s: S,
  c: C,
  t: C,
  stat: C['spellAbility'],
  dcStat: C['spellAbility'],
  d20: () => number,
  adv = false,
) {
  const dc = 8 + proficiency(c) + score(c, dcStat);
  const result =
    drawD20(s, t, 'save', d20, adv ? 2 : 1, adv ? 'advantage' : 'normal').natural +
    saveBonus(t, stat) +
    defensiveAura(s, t);
  combatLog(
    s,
    t.name +
      ' · ' +
      stat.toUpperCase() +
      ' ' +
      result +
      ' / ST ' +
      dc +
      (result >= dc ? ' · sukces' : ' · porażka'),
    [t.id, c.id],
  );
  return result >= dc;
}
export function push(s: S, c: C, t: C, feet: number) {
  const a = token(s, c),
    b = token(s, t),
    g = s.scene.grid.size;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (!d) return;
  const v = { x: b.x - a.x, y: b.y - a.y };
  const start = { x: b.x, y: b.y };
  for (let n = 5; n <= Math.abs(feet); n += 5) {
    const k = (Math.sign(feet) * g * n) / 5 / d;
    const p = snapPosition({ x: start.x + v.x * k, y: start.y + v.y * k }, s.scene);
    if (crossesWall(s, b, p) || s.scene.tokens.some((q) => q !== b && q.x === p.x && q.y === p.y))
      break;
    applyMovementZones(s, t.id, b, p, !!b.flying);
    Object.assign(b, p);
    b.revision++;
    if (!t.hp.current) break;
  }
}
export function useMartial(
  s: S,
  c: C,
  x: Power & { rank: number },
  targets: C[],
  choice: string,
  points: { x: number; y: number }[],
  d20: () => number,
  die: (sides: number) => number,
) {
  const key = x.id,
    id = c.id,
    t = targets[0],
    actor = s.combat.actors.find((a) => a.id === id),
    data = c.domainTargets,
    uses = c.turnUses,
    active = s.combat.active;
  need(c.hp.current && !c.plane && !isIncapacitated(s, id), 'Postać nie może działać.');
  const pay = (cost: 'action' | 'bonus' | 'free', ki = 0) => {
    const r = c.resources.find((r) => r.id === (ki ? 'ki' : x.pool));
    const amount = ki || (x.pool && x.pool !== 'ki' ? 1 : 0);
    need(!amount || (r && r.remaining >= amount), 'Brak zasobu · ' + x.name);
    consumeAction(s, c, cost);
    if (r) r.remaining -= amount;
    c.revision++;
    combatLog(
      s,
      c.name + ' · ' + x.name + (choice ? ' · ' + choice : '') + (ki ? ' · −' + ki + ' Ki' : ''),
      [id, ...targets.map((t) => t.id)],
    );
  };
  const status = (
    a: C,
    condition: Parameters<typeof addCondition>[2],
    rounds: number,
    tag = key,
    con: string | null = null,
  ) =>
    addCondition(
      s,
      a.id,
      condition,
      x.name + (choice ? ' · ' + choice : ''),
      id,
      con,
      x.rounds ?? rounds,
      null,
      10,
      'end',
      ['domain-' + tag],
    );
  const focus = (rounds: number, list: C[]) => {
    endConcentration(s, id);
    const cid = randomUUID();
    c.concentration = x.name + ' ' + choice;
    s.combat.concentrations.push({
      id: cid,
      actorId: id,
      label: c.concentration,
      spellId: 'domain-' + key,
      targetIds: list.map((y) => y.id),
      area: null,
      expiresRound: s.combat.round + rounds,
      durationText: rounds + ' rund',
      tags: ['domain-' + key],
    });
    return cid;
  };
  const save = (a: C, k: C['spellAbility']) => martialSave(s, c, a, k, 'wis', d20);
  const hit = (a: C, n: number, type: string) => receiveDamage(s, a, n, d20, type, false, true);
  const dice = (n: number, sides: number) =>
    Array.from({ length: n }, () => die(sides)).reduce((a, b) => a + b, 0);
  const own = () => need(!active || s.combat.currentId === id, 'Poczekaj na swoją turę.');
  if (key === 'superiorityDice') {
    need(active && actor, 'Manewry wymagają walki.');
    own();
    const pool = c.resources.find((r) => r.id === 'superiority');
    need(pool?.selections.includes(choice), 'Wybierz znany manewr.');
    if (choice === 'Evasive Footwork') {
      need(!uses.footwork, 'Premia już aktywna.');
      uses.footwork = String(maneuverDie(c, choice, die).roll());
      combatLog(s, 'Evasive Footwork · +' + uses.footwork + ' KP przeciw atakom okazyjnym', [id]);
      return;
    }
    need(targets.length === 1 && t !== c && !!t.hp.current);
    if (choice === 'Sweeping Attack') {
      need(
        uses.sweepTarget &&
          uses.sweepTarget !== t.id &&
          dist(s, t.id, uses.sweepTarget) <= 5.01 &&
          dist(s, c.id, t.id) <= 5.01 &&
          Number(uses.sweepRoll) >= armorClass(t),
        'Traf wręcz i wybierz sąsiedni cel o odpowiedniej KP.',
      );
      const n = maneuverDie(c, choice, die).roll();
      receiveDamage(s, t, n, d20, uses.sweepType);
      delete uses.sweepTarget;
      combatLog(s, 'Sweeping Attack · ' + n, [id, t.id]);
      return;
    }
    const ally = s.combat.actors.find((a) => a.id === t.id);
    need(
      friend(s, c, t) && ally?.reaction && !isIncapacitated(s, t.id),
      'Wskaż sojusznika z reakcją.',
    );
    if (choice === 'Commander’s Strike') {
      need(pool?.remaining && actor.bonus && !t.turnUses.commandDie);
      consumeAction(s, c, 'weapon');
      consumeAction(s, c, 'bonus');
      t.turnUses.commandDie = maneuverDie(c, choice, die).sides;
      t.revision++;
      combatLog(s, t.name + ' · możesz teraz zaatakować bronią za reakcję', [id, t.id]);
      return;
    }
    need(
      choice === 'Maneuvering Attack' && uses.maneuverStep && points.length === 1,
      'Traf z Maneuvering Attack i wybierz pole dla sojusznika.',
    );
    const b = token(s, t),
      p = snapPosition(points[0], s.scene);
    need(
      !crossesWall(s, b, p) &&
        (Math.hypot(p.x - b.x, p.y - b.y) * 5) / s.scene.grid.size <=
          effectiveSpeed(t, s.combat) / 2 + 0.01 &&
        !s.scene.tokens.some((a) => a.x === p.x && a.y === p.y),
      'Niedostępne pole.',
    );
    if (s.combat.pendingMovement) throw new RuleError('Dokończ poprzedni ruch.');
    consumeAction(s, t, 'reaction');
    const exempt = uses.maneuverStep;
    delete uses.maneuverStep;
    if (offerOpportunity(s, t.id, b, { ...p, altitude: b.altitude }, 0, !!b.flying, exempt)) return;
    applyMovementZones(s, t.id, b, p, !!b.flying);
    Object.assign(b, p);
    b.revision++;
    delete uses.maneuverStep;
    return;
  }
  if (['totem', 'attuneSpirit', 'aspect', 'extraStyle', 'artisanStudy'].includes(key)) {
    if (active) {
      need(actor && c.rage.active, 'Wybieraj poza walką. W walce wymagany szał.');
      if (key === 'totem' && data.totem === 'Orzeł') {
        pay('bonus');
        actor.extraMovement = (actor.extraMovement ?? 0) + effectiveSpeed(c, s.combat);
        return;
      }
      if (key === 'attuneSpirit' && data.attuneSpirit === 'Wilk') {
        const foe = s.characters.find((v) => v.id === uses.wolfHit);
        need(foe && dist(s, id, foe.id) <= x.range + 0.01, 'Najpierw traf cel wręcz.');
        pay('bonus');
        status(foe, 'prone', 0);
        delete uses.wolfHit;
        return;
      }
      throw new RuleError('Ten wariant działa pasywnie.');
    }
    need(martialOptions[key].includes(choice));
    pay('free');
    data[key] = choice;
    return;
  }
  if (martialOptions[key]) need(martialOptions[key].includes(choice));
  switch (key) {
    case 'wholeBody':
      pay('action');
      receiveHealing(s, c, 3 * x.rank);
      return;
    case 'intimidate': {
      need(t && t !== c && targets.length === 1);
      const same = s.combat.effects.find(
        (e) => e.sourceId === id && e.actorId === t.id && e.tags.includes('domain-intimidate'),
      );
      need(
        !s.combat.effects.some(
          (e) => e.sourceId === id && e.actorId === t.id && e.tags.includes('domain-fearImmune'),
        ),
        'Ten cel już się obronił.',
      );
      pay('action');
      if (same) same.expiresRound = s.combat.round + 2;
      else if (martialSave(s, c, t, 'wis', 'cha', d20, !!domainPower(t, 'steelWill')))
        status(t, 'domain', 14400, 'fearImmune');
      else status(t, 'frightened', 2);
      return;
    }
    case 'bondWeapon': {
      const w = c.weapons.find((w) => w.id === choice);
      need(w, 'Wskaż broń.');
      const linked = [data.firstBond, data.secondBond].includes(choice);
      if (active) {
        need(linked, 'Najpierw wykonaj rytuał poza walką.');
        const item = c.inventory.find((i) => i.id === choice);
        if (item) {
          need(item.quantity > 0, 'Nie masz tej broni.');
          const gear = {
            ...item,
            equipped: true,
            location: 'equipment' as const,
            stowedAt: undefined,
          };
          const errors = equipmentErrors({
            ...c,
            inventory: c.inventory.map((i) => (i === item ? gear : i)),
          });
          need(!errors.length, errors[0]);
          pay('bonus');
          Object.assign(item, gear);
        } else pay('bonus');
        w.equipped = true;
      } else {
        pay('free');
        if (linked) {
          if (data.firstBond === choice) delete data.firstBond;
          else delete data.secondBond;
        } else {
          need(!data.firstBond || !data.secondBond, 'Rozłącz jedną z dwóch broni.');
          data[data.firstBond ? 'secondBond' : 'firstBond'] = choice;
        }
      }
      return;
    }
    case 'knowEnemy': {
      need(!active && t && t !== c && targets.length === 1);
      const vals = (a: C) =>
        choice.startsWith('Siła')
          ? [abilityScore(a, 'str'), abilityScore(a, 'dex')]
          : choice.startsWith('Kon')
            ? [abilityScore(a, 'con'), armorClass(a)]
            : [a.hp.current, a.level];
      pay('free');
      combatLog(
        s,
        t.name +
          ' · ' +
          choice +
          ' · ' +
          vals(t)
            .map((v, i) => (v === vals(c)[i] ? 'równe' : v > vals(c)[i] ? 'wyższe' : 'niższe'))
            .join(' / '),
        [id, t.id],
      );
      return;
    }
    case 'openTechnique': {
      const foe = s.characters.find((v) => v.id === uses.openTechnique);
      need(foe && foe.hp.current, 'Najpierw traf ciosem Flurry.');
      own();
      pay('free');
      delete uses.openTechnique;
      if (choice === 'Bez reakcji') status(foe, 'shocked', 1);
      else if (choice === 'Przewróć') {
        if (!save(foe, 'dex')) status(foe, 'prone', 0);
      } else if (!save(foe, 'str')) push(s, c, foe, x.range);
      return;
    }
    case 'palm': {
      const old = s.combat.effects.find((e) => e.sourceId === id && e.tags.includes('domain-palm'));
      const foe = s.characters.find((v) => v.id === (old?.actorId ?? uses.palmHit));
      need(foe && foe.hp.current && !foe.plane, 'Najpierw traf bez broni.');
      if (!old) {
        pay('free', 3);
        status(foe, 'domain', x.rank * 14400);
        delete uses.palmHit;
      } else {
        pay('action');
        s.combat.effects = s.combat.effects.filter((e) => e !== old);
        if (save(foe, 'con')) hit(foe, dice(x.count ?? 10, x.sides ?? 10), 'necrotic');
        else receiveDamage(s, foe, foe.hp.current + foe.hp.temp, d20);
      }
      return;
    }
    case 'shadowStep':
    case 'chargeStep':
    case 'legerdemain': {
      const a = token(s, c);
      need(points.length === 1);
      const p = snapPosition(points[0], s.scene);
      need(
        !crossesWall(s, a, p) &&
          (Math.hypot(p.x - a.x, p.y - a.y) * 5) / s.scene.grid.size <= x.range + 0.01,
        'Pole poza zasięgiem.',
      );
      if (key === 'legerdemain') {
        pay('bonus');
        data.handX = String(p.x);
        data.handY = String(p.y);
        combatLog(s, 'Mage Hand · Zwinne dłonie ' + (d20() + skillBonus(c, 'sleightOfHand')), [id]);
        return;
      }
      need(p.x !== a.x || p.y !== a.y, 'Wskaż inne pole.');
      need(!s.scene.tokens.some((q) => q !== a && q.x === p.x && q.y === p.y), 'Pole zajęte.');
      if (key === 'chargeStep') {
        need(uses.chargeStep, 'Najpierw użyj Action Surge.');
        own();
        pay('free');
        delete uses.chargeStep;
      } else {
        pay('bonus');
        uses.shadowStep = 'ready';
      }
      Object.assign(a, p);
      a.revision++;
      return;
    }
    case 'trickHand': {
      need(t && t !== c && targets.length === 1);
      const b = token(s, t);
      need(
        Math.hypot(b.x - Number(data.handX), b.y - Number(data.handY)) <= s.scene.grid.size + 0.01,
        'Umieść rękę obok celu.',
      );
      pay('bonus');
      uses.trickHand = t.id;
      return;
    }
    case 'fastHands':
      pay('bonus');
      combatLog(
        s,
        choice +
          ' · ' +
          (d20() +
            (choice === 'Zręczne dłonie'
              ? skillBonus(c, 'sleightOfHand')
              : score(c, 'dex') + proficiency(c))),
        [id],
      );
      return;
    case 'identity':
      need(!active && c.money.gp >= 25, 'Potrzeba 25 gp i 7 dni poza walką.');
      pay('free');
      c.money.gp -= 25;
      data.identity = String(Number(data.identity || 0) + 1);
      return;
    case 'spiritWalk':
    case 'spiritSeeker':
      need(!active, 'Rytuał wykonaj poza walką.');
      pay('free');
      status(c, 'domain', 100);
      return;
    case 'cloakShadow':
      if (choice === 'Zakończ') {
        s.combat.effects = s.combat.effects.filter(
          (e) => e.sourceId !== id || !e.tags.includes('domain-cloakShadow'),
        );
      } else {
        pay('action');
        status(c, 'invisible', 0);
      }
      return;
    case 'shadowArts': {
      need(!c.rage.active);
      const a = t ?? c;
      need(targets.length <= 1);
      pay('action', choice === 'Minor Illusion' ? 0 : 2);
      if (choice === 'Darkvision') status(a, 'domain', 4800, 'nightSight');
      else if (choice === 'Minor Illusion') status(a, 'domain', 10, 'illusion');
      else {
        const rounds = choice === 'Darkness' ? 100 : choice === 'Silence' ? 100 : 600;
        status(
          a,
          'domain',
          rounds,
          choice === 'Silence' ? 'quiet' : choice === 'Darkness' ? 'darkField' : 'stealthField',
          focus(rounds, [a]),
        );
      }
      return;
    }
    case 'disciplines': {
      if (!choice || choice === 'attune') {
        pay('action');
        combatLog(s, 'Elemental Attunement · drobna zmiana otoczenia do uzgodnienia z MG.', [id]);
        return;
      }
      need(!c.rage.active, 'Szał blokuje dyscypliny magiczne.');
      const pulling = choice === 'pull';
      if (pulling) {
        choice = 'whip';
      }
      const row = disciplines.find((v) => v[0] === choice && v[2] <= x.rank);
      need(row);
      const known = data.elements?.split(',').filter(Boolean) ?? [];
      if (!active) {
        need(
          known.includes(choice) || known.length < [3, 6, 11, 17].filter((l) => x.rank >= l).length,
          'Odznacz inną technikę.',
        );
        data.elements = (
          known.includes(choice) ? known.filter((v) => v !== choice) : [...known, choice]
        ).join(',');
        c.revision++;
        return;
      }
      need(known.includes(choice), 'Naucz się tej techniki poza walką.');
      const [, name, , cost, range, type, count] = row;
      if (type === 'fangs') {
        own();
        need(!uses.fangs);
        pay('free', cost);
        uses.fangs = 'active';
        return;
      }
      if (['stone', 'fly', 'mist'].includes(type)) {
        pay('action', cost);
        status(
          c,
          type === 'fly' ? 'flying' : 'domain',
          type === 'fly' ? 100 : 600,
          type,
          focus(type === 'fly' ? 100 : 600, [c]),
        );
        if (type === 'fly') c.flight.active = true;
        return;
      }
      if (['ice', 'rock'].includes(type)) {
        pay('action', cost);
        status(c, 'domain', 100, type);
        combatLog(s, name + ' · MG wyznacza przeszkodę na mapie.', [id]);
        return;
      }
      need(
        targets.length > 0 && targets.every((a) => a !== c && dist(s, c.id, a.id) <= range + 0.01),
      );
      if (['air', 'whip', 'hold'].includes(choice)) need(targets.length === 1);
      pay('action', cost);
      const cid =
        type === 'hold' || choice === 'wall' || type === 'wind' ? focus(10, targets) : null;
      for (const a of targets) {
        const ok = save(
          a,
          choice === 'air' || choice === 'wave' || choice === 'shatter' || choice === 'cone'
            ? choice === 'air'
              ? 'str'
              : 'con'
            : type === 'hold'
              ? 'wis'
              : type === 'wind'
                ? 'str'
                : 'dex',
        );
        if (type === 'hold') {
          if (!ok)
            addCondition(
              s,
              a.id,
              'paralyzed',
              name,
              id,
              cid,
              10,
              'wis',
              8 + proficiency(c) + score(c, 'wis'),
              'end',
              ['domain-hold'],
            );
          continue;
        }
        if (count) {
          const n = dice(
            count,
            ['air', 'whip'].includes(choice)
              ? 10
              : choice === 'wave' || choice === 'shatter' || choice === 'cone' || choice === 'wall'
                ? 8
                : 6,
          );
          hit(a, ok ? Math.floor(n / 2) : n, type);
        }
        if (!ok && a.hp.current) {
          if (choice === 'whip' && pulling) push(s, c, a, -25);
          else if (['air', 'whip'].includes(choice)) status(a, 'prone', 0, 'elementProne');
          if (['air', 'wave', 'wind'].includes(choice))
            push(s, c, a, choice === 'air' ? 20 : choice === 'wave' ? 10 : 15);
        }
      }
      return;
    }
    default:
      throw new RuleError('Moc pasywna.');
  }
}

export function endRage(c: C) {
  c.rage.active = false;
  if (c.domainTargets.frenzyStart) {
    delete c.domainTargets.frenzyStart;
    c.domainTargets.fatigue = String(Math.min(6, Number(c.domainTargets.fatigue || 0) + 1));
  }
  if (c.domainTargets.totemFlight) {
    c.flight.active = false;
    delete c.domainTargets.totemFlight;
  }
}
export function martialAdv(s: S, c: C, t: C, melee: boolean) {
  return !!(
    (melee &&
      c.wildShape?.formId === 'giant-shark' &&
      (t.wildShape ? t.wildShape.hp < t.wildShape.maxHP : t.hp.current < t.hp.max)) ||
    (s.combat.active && s.combat.round === 1 && domainPower(c, 'ambush') && !t.turnUses.tookTurn) ||
    c.turnUses.trickHand === t.id ||
    (melee &&
      (c.turnUses.shadowStep ||
        s.characters.some(
          (a) =>
            a !== c &&
            a !== t &&
            friend(s, a, c) &&
            !friend(s, a, t) &&
            a.rage.active &&
            a.domainTargets.totem === 'Wilk' &&
            domainPower(a, 'totem') &&
            dist(s, a.id, t.id) <= domainPower(a, 'totem')!.range + 0.01,
        )))
  );
}
export function martialDis(s: S, c: C, t: C, opportunity: boolean) {
  return !!(
    (opportunity &&
      t.rage.active &&
      domainPower(t, 'totem') &&
      t.domainTargets.totem === 'Orzeł') ||
    s.characters.some(
      (a) =>
        a !== c &&
        a !== t &&
        a.rage.active &&
        a.domainTargets.attuneSpirit === 'Niedźwiedź' &&
        domainPower(a, 'attuneSpirit') &&
        dist(s, a.id, c.id) <= domainPower(a, 'attuneSpirit')!.range + 0.01 &&
        !['huge', 'gargantuan'].includes(c.size),
    )
  );
}
export function surprise(s: S, c: C, t: C) {
  return !!(
    s.combat.active &&
    s.combat.round === 1 &&
    !t.turnUses.tookTurn &&
    c.domainTargets.ambush === t.id &&
    c.autoTraits.ambush === 'on' &&
    domainPower(c, 'ambush')
  );
}
export function spellDis(s: S, c: C, id: string) {
  const mark = s.combat.effects.find(
    (e) => e.sourceId === c.id && e.actorId === id && e.tags.includes('eld-strike'),
  );
  if (mark) s.combat.effects = s.combat.effects.filter((e) => e !== mark);
  return (
    !!mark ||
    !!(
      c.domainTargets.magicAmbush === id &&
      c.autoTraits.magicAmbush === 'on' &&
      domainPower(c, 'magicAmbush') &&
      s.combat.currentId === c.id
    )
  );
}
export function thiefTurn(s: S, idx: number) {
  const { combat } = s;
  if (combat.round !== 1) return;
  const current = combat.actors[idx],
    a = s.characters.find((v) => v.id === current.id)!;
  const init = current.initiative - (a.turnUses.reflexDone ? 10 : 0);
  const next = combat.actors.find(
    (v) =>
      v.initiative <= init &&
      s.characters.some(
        (b) =>
          b.id === v.id && !b.turnUses.tookTurn && b.lifeState !== 'dead' && !b.familiar?.dismissed,
      ),
  );
  const extra = combat.actors.find((v) => {
    const p = s.characters.find((b) => b.id === v.id);
    return (
      p?.hp.current &&
      p.lifeState !== 'dead' &&
      p.turnUses.tookTurn &&
      !p.turnUses.reflexDone &&
      domainPower(p, 'reflexes') &&
      v.initiative - 10 >= (next?.initiative ?? -Infinity)
    );
  });
  if (extra) {
    s.characters.find((v) => v.id === extra.id)!.turnUses.reflexDone = 'yes';
    return { extra: extra.id };
  }
  if (a.turnUses.reflexDone) return { index: next ? combat.actors.indexOf(next) : 0 };
}
export function stealSpell(s: S, c: C, t: C, spell: C['spells'][number], d20: () => number) {
  const a = s.combat.actors.find((v) => v.id === t.id),
    r = t.resources.find((r) => r.id === 'spellThief');
  if (
    !s.combat.active ||
    c === t ||
    t.domainTargets.stolenMinutes ||
    !a?.reaction ||
    !r?.remaining ||
    !domainPower(t, 'spellThief') ||
    t.autoTraits.spellThief !== 'on' ||
    isIncapacitated(s, t.id)
  )
    return false;
  try {
    consumeAction(s, t, 'reaction');
  } catch (e) {
    if (e instanceof RuleError) return false;
    throw e;
  }
  r.remaining--;
  t.revision++;
  if (martialSave(s, t, c, spellCastingAbility(c, spell), 'int', d20)) return false;
  combatLog(s, 'Spell Thief · ' + t.name + ' blokuje ' + spell.name, [c.id, t.id]);
  if (!spell.level || t.slots[spell.level - 1]?.max) {
    c.domainTargets.blockedSpell = spell.id;
    c.domainTargets.stolenMinutes = '480';
    t.domainTargets.stolenMinutes = '480';
    if (!t.spells.some((v) => v.id === spell.id)) {
      t.domainTargets.stolenSpell = spell.id;
      t.spells.push({ ...structuredClone(spell), prepared: true });
    }
  }
  return true;
}

export function advanceTheft(c: C, minutes: number) {
  if (!c.domainTargets.stolenMinutes) return;
  const left = Number(c.domainTargets.stolenMinutes) - minutes;
  if (left > 0) {
    c.domainTargets.stolenMinutes = String(left);
    return;
  }
  if (c.domainTargets.stolenSpell)
    c.spells = c.spells.filter((sp) => sp.id !== c.domainTargets.stolenSpell);
  delete c.domainTargets.stolenSpell;
  delete c.domainTargets.blockedSpell;
  delete c.domainTargets.stolenMinutes;
  c.revision++;
}
