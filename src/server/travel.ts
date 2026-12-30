import { weatherRules, sheltered } from '../shared/weather.js';
import { damageAdjustment } from './rules-runtime.js';
import type { z } from 'zod';
import type { Campaign } from '../shared/model.js';
import { type Character, saveBonus, skillBonus, modifier } from '../shared/characters.js';
import {
  type InventoryItem,
  itemActive,
  abilityScore,
  bonusTotal,
} from '../shared/character-extras.js';
import { journey, landscape, grounds, type travelInput } from '../shared/travel.js';
import { flightGear, airGear, modes, hasTravel } from '../shared/travel-rules.js';
import { RuleError } from './errors.js';
import { randomUUID } from 'node:crypto';
import {
  combatLog,
  consumeAction,
  endConcentration,
  receiveDamage,
  addCondition,
} from './combat-rules.js';
type Die = (n: number) => number;
const token = (s: Campaign, c: Character) => s.scene.tokens.find((t) => t.id === c.id);
export function descend(s: Campaign, c: Character, feet: number, rate: number) {
  const g = (c.terrain ??= landscape.parse({})),
    t = token(s, c);
  g.remaining = Math.max(0, feet - rate);
  g.descending = g.remaining ? rate : 0;
  if (t) {
    t.altitude = g.remaining;
    t.flying = !!g.remaining || c.flight.active || !!t.naturalFlight;
    t.revision++;
  }
  c.revision++;
  combatLog(s, c.name + ' · bezpieczne opadanie · ' + g.remaining + ' stóp nad ziemią', [c.id]);
}
export function feather(s: Campaign, c: Character, feet: number) {
  const rate = Math.max(
    0,
    ...modes(c)
      .filter((p) => !flightGear(p))
      .map((p) => p.descent),
  );
  if (rate) descend(s, c, feet, rate);
  return !!rate;
}
export function endLift(s: Campaign, c: Character) {
  for (const i of c.inventory)
    if (i.travel?.flags.includes('levitate') && i.journey?.on) {
      i.journey.on = false;
      i.journey.spent = 0;
      c.flight.active = false;
      descend(s, c, 0, 1);
    }
}
function stop(s: Campaign, c: Character, i: InventoryItem, die: Die) {
  const p = i.travel!,
    q = i.journey!;
  q.on = false;
  q.goal = q.length = 0;
  q.tied = q.knots = false;
  q.spent = Math.min(p.minutes * 10, q.spent + Math.max(0, p.minimum * 10 - q.elapsed));
  if (p.cooldownDie !== '0') q.wait = die(Number(p.cooldownDie)) * 600;
  if (!p.rest && !p.recharge) q.spent = 0;
  if (p.flags.includes('levitate')) endConcentration(s, c.id);
  const t = token(s, c);
  if (flightGear(p)) {
    c.flight.active =
      !!airGear(c) || s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'flying');
    if (t && !c.flight.active && !t.naturalFlight) {
      const feet = t.altitude ?? 0;
      t.flying = false;
      t.altitude = 0;
      t.revision++;
      if (feet && !p.flags.includes('levitate') && !feather(s, c, feet)) {
        if (p.descent) descend(s, c, feet, p.descent);
        else {
          let dmg = 0;
          for (let n = 0; n < Math.min(20, Math.floor(feet / 10)); n++) dmg += die(6);
          if (dmg) {
            receiveDamage(s, c, dmg, () => die(20), 'bludgeoning');
            if (c.lifeState !== 'dead') addCondition(s, c.id, 'prone', 'Upadek', c.id);
          }
          combatLog(s, c.name + ' · upadek z ' + feet + ' stóp · ' + dmg + ' przed odpornością', [
            c.id,
          ]);
        }
      }
    }
  }
  combatLog(s, i.name + ' · koniec działania', [c.id]);
}
function insulated(c: Character, depth: number, heavy = false) {
  return (
    damageAdjustment(c, 10, 'cold').amount < 10 ||
    modes(c).some((p) => p.cold >= depth || (heavy && p.clothing >= depth))
  );
}
function fatigue(s: Campaign, c: Character) {
  const level = Math.min(6, Number(c.domainTargets.fatigue || 0) + 1);
  c.domainTargets.fatigue = String(level);
  combatLog(
    s,
    c.name + ' · zmęczenie ' + level + (level === 6 ? ' · MG sprawdza skutki śmiertelne' : ''),
    [c.id],
  );
}
export function tickTravel(s: Campaign, c: Character, rounds: number, die: Die, long = false) {
  if (
    !weatherRules(s.combat.currentWeather).extremeCold ||
    c.plane ||
    !c.hp.current ||
    c.creatureType === 'object' ||
    !token(s, c) ||
    sheltered(s.combat, s.scene.grid.size, token(s, c)!) ||
    insulated(c, 1)
  ) {
    delete c.domainTargets.coldRounds;
  } else {
    const total = Number(c.domainTargets.coldRounds || 0) + rounds;
    c.domainTargets.coldRounds = String(total % 600);
    for (let h = 0; h < Math.floor(total / 600) && Number(c.domainTargets.fatigue || 0) < 6; h++) {
      const dice = Number(c.domainTargets.fatigue) >= 3 ? [die(20), die(20)] : [die(20)],
        bonus = saveBonus(c, 'con'),
        result = Math.min(...dice) + bonus;
      combatLog(s, c.name + ' · Mróz · KON ' + result + ' / ST 10', [c.id], {
        label: 'Mróz',
        bonus,
        result,
        dice,
        mode: dice.length === 1 ? 'normal' : 'disadvantage',
      });
      if (result < 10) fatigue(s, c);
    }
  }
  const g = c.terrain;
  if (g?.descending)
    descend(s, c, Math.max(0, g.remaining - (rounds - 1) * g.descending), g.descending);
  for (const i of c.inventory) {
    const p = i.travel,
      q = i.journey;
    if (!p || !q) continue;
    if (p.hp && p.repair && q.damage && q.damage < p.hp) {
      const period = p.repair * 10;
      q.repairTime += rounds;
      q.damage = Math.max(0, q.damage - Math.floor(q.repairTime / period));
      q.repairTime = q.damage ? q.repairTime % period : 0;
    }
    let idle = rounds;
    if (q.on) {
      const used = p.minutes ? Math.min(rounds, Math.max(0, p.minutes * 10 - q.spent)) : rounds;
      idle -= used;
      if (p.rope && !q.tied) q.length = Math.min(q.goal, q.length + p.step * used);
      if (p.minutes) {
        q.spent += used;
        q.elapsed += used;
      }
      if ((p.minutes && q.spent >= p.minutes * 10) || !itemActive(i) || long) {
        stop(s, c, i, die);
        if (idle && c.terrain?.descending)
          descend(
            s,
            c,
            Math.max(0, c.terrain.remaining - (idle - 1) * c.terrain.descending),
            c.terrain.descending,
          );
      }
    }
    q.wait = Math.max(0, q.wait - idle);
    if (p.idleHours && p.recharge) {
      const block = p.idleHours * 600;
      q.idle += idle;
      q.spent = Math.max(0, q.spent - Math.floor(q.idle / block) * p.recharge * 10);
      q.idle %= block;
    }
    if (long && p.rest) q.spent = 0;
    c.revision++;
  }
}
export function travelAction(s: Campaign, c: Character, a: z.infer<typeof travelInput>, die: Die) {
  if (s.combat.pendingMovement) throw new RuleError('Najpierw rozlicz ruch.');
  const g = (c.terrain ??= landscape.parse({}));
  const ps = modes(c);
  let msg = '';
  if (a.op === 'terrain') {
    if (ps.some((p) => p.limit && a.amount > p.limit)) throw new RuleError('Przekroczony udźwig.');
    g.surface = a.surface ?? 'ground';
    g.weight = a.amount;
    g.hooves = a.hooves;
    g.penalty = a.penalty;
    msg = grounds[g.surface] + ' · ' + g.weight + ' lb';
  } else if (a.op === 'damage') {
    const i = c.inventory.find((i) => i.id === a.id && itemActive(i));
    if (!i?.travel?.hp || !a.amount)
      throw new RuleError('Wybierz przedmiot z HP i podaj obrażenia.');
    const p = i.travel,
      q = (i.journey ??= journey.parse({}));
    if (q.damage >= p.hp) throw new RuleError('Przedmiot jest zniszczony.');
    q.damage = Math.min(p.hp, q.damage + a.amount);
    if (q.damage >= p.hp) {
      if (q.on) stop(s, c, i, die);
      i.equipped = false;
      i.attuned = false;
      i.quantity = 0;
    }
    msg =
      i.name +
      ' · ' +
      (p.hp - q.damage) +
      ' / ' +
      p.hp +
      ' HP' +
      (q.damage >= p.hp ? ' · zniszczono' : '');
  } else if (['toggle', 'extend', 'knots', 'tie'].includes(a.op)) {
    const i = c.inventory.find((i) => i.id === a.id && itemActive(i));
    if (!i?.travel) throw new RuleError('Wyposaż i dostrój przedmiot.');
    const p = i.travel,
      q = (i.journey ??= journey.parse({}));
    if (p.hp && q.damage >= p.hp) throw new RuleError('Przedmiot jest zniszczony.');
    if (p.cost === 'passive') throw new RuleError('Efekt stały.');
    msg = i.name;
    if (a.op === 'toggle') {
      if (q.on) {
        consumeAction(s, c, p.flags.includes('levitate') ? 'free' : p.cost);
        stop(s, c, i, die);
        msg = '';
      } else {
        if (q.wait || (p.minutes && q.spent >= 10 * p.minutes))
          throw new RuleError('Zdolność wymaga odnowy.');
        if (p.limit && g.weight > p.limit) throw new RuleError('Przekroczony udźwig.');
        if (flightGear(p) && (airGear(c) || g.descending))
          throw new RuleError('Najpierw zakończ lot.');
        consumeAction(s, c, p.cost);
        if (p.flags.includes('levitate')) {
          endConcentration(s, c.id);
          c.concentration = i.name;
          s.combat.concentrations.push({
            id: randomUUID(),
            actorId: c.id,
            label: i.name,
            spellId: 'levitate',
            tags: ['travel-levitate'],
            durationText: p.minutes + ' min',
            targetIds: [c.id],
            area: null,
            expiresRound: p.minutes ? s.combat.round + p.minutes * 10 : null,
          });
        }
        q.on = true;
        q.idle = q.elapsed = 0;
        if (flightGear(p)) {
          c.flight.active = true;
          const t = token(s, c);
          if (t) {
            t.flying = true;
            t.revision++;
          }
        }
      }
    } else {
      if (!q.on || !p.rope) throw new RuleError('Ożyw linę.');
      if (a.op === 'extend') {
        if (q.tied || a.amount > (q.knots ? Math.max(0, p.rope - p.shorter) : p.rope))
          throw new RuleError('Sprawdź długość i mocowanie liny.');
        consumeAction(s, c, 'bonus');
        q.goal = a.amount;
        q.length = Math.min(q.goal, q.length + p.step);
      } else if (a.op === 'knots') {
        q.knots = !q.knots;
        if (q.knots) {
          q.goal = Math.min(q.goal, Math.max(0, p.rope - p.shorter));
          q.length = Math.min(q.goal, q.length);
        }
      } else q.tied = !q.tied;
      msg += ' · ' + q.length + ' / ' + q.goal + ' stóp';
    }
  } else if (a.op === 'breath') {
    msg =
      hasTravel(c, 'allAir') ||
      (g.surface === 'water' &&
        (hasTravel(c, 'air') ||
          c.modifiers.some((m) => m.id === 'effect:water' || m.id === 'effect:alterSwim')))
        ? 'Oddychasz swobodnie'
        : 'Wstrzymanie oddechu · ' + Math.max(0.5, 1 + modifier(abilityScore(c, 'con'))) + ' min';
  } else if (a.op === 'jump') {
    const m =
      Math.max(
        1,
        bonusTotal(c, 'jumpMultiplier'),
        s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'jumpSpell') ? 3 : 1,
      ) * (s.combat.actors.find((x) => x.id === c.id)?.windStep ? 2 : 1);
    const n = Math.max(0, 3 + modifier(abilityScore(c, 'str'))) * m;
    msg = 'Skok wzwyż · z rozbiegu ' + n + ' stóp, z miejsca ' + n / 2;
  } else {
    const cold = a.op === 'cold',
      climb = a.op === 'climb',
      swim = a.op === 'swim',
      march = a.op === 'march';
    const hours = Math.max(8, ...ps.map((p) => p.march));
    const safe = Math.max(0, ...ps.map((p) => Math.max(p.cold, a.heavy ? p.clothing : 0)));
    const dc = march ? 10 + a.amount - hours : cold ? 10 : a.amount || 15;
    if (cold && insulated(c, Math.max(1, a.amount), a.heavy))
      msg = safe ? 'Ochrona przed mrozem do −' + safe + ' °F' : 'Odporność na zimno';
    else if (march && a.amount <= hours) msg = 'Marsz bez testu do ' + hours + ' h';
    else {
      const adv = climb
        ? c.inventory.some(
            (i) => itemActive(i) && i.journey?.on && i.journey.knots && i.journey.length > 0,
          )
        : a.op === 'gas' && hasTravel(c, 'gas');
      const rolls = adv ? [die(20), die(20)] : [die(20)];
      const bonus =
        climb || swim
          ? skillBonus(c, 'athletics') +
            Math.max(
              0,
              ...c.inventory
                .filter(itemActive)
                .flatMap((i) =>
                  i.bonuses
                    .filter(
                      (b) =>
                        b.enabled &&
                        b.target === 'skillPlus:athletics' &&
                        i.travel?.flags.includes(swim ? 'swimmer' : 'climber'),
                    )
                    .map((b) => b.value),
                ),
            )
          : saveBonus(c, 'con');
      const result = Math.max(...rolls) + bonus;
      if ((march || cold) && result < dc) fatigue(s, c);
      const label = swim
        ? 'Pływanie'
        : climb
          ? 'Wspinaczka'
          : cold
            ? 'Mróz'
            : march
              ? 'Marsz'
              : 'Gaz';
      combatLog(
        s,
        c.name +
          ' · ' +
          label +
          ' · ' +
          result +
          ' / ST ' +
          dc +
          (result >= dc ? ' · sukces' : ' · porażka'),
        [c.id],
        { label, mode: adv ? 'advantage' : 'normal', bonus, dice: rolls, result },
      );
    }
  }
  if (msg) combatLog(s, c.name + ' · ' + msg, [c.id]);
  c.revision++;
  s.combat.revision++;
}
