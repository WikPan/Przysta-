import { defensiveAura } from '../shared/ward-rules.js';
import type { Campaign, ChatEntry } from '../shared/model.js';
import { type Character, saveBonus, skillBonus } from '../shared/characters.js';
import {
  ancestryKey,
  itemActive,
  characterTags,
  type InventoryItem,
} from '../shared/character-extras.js';
import {
  chargeFormula,
  matchesStrike,
  requirements,
  type Strike,
  type strikeInput,
} from '../shared/strikes.js';

import { feetDistance } from '../shared/combat.js';
import { rollExpression } from '../shared/dice.js';
import { classLevel } from '../shared/rule-packs.js';
import { RuleError } from './errors.js';
import { damageAdjustment } from './rules-runtime.js';
import {
  addCondition,
  combatLog,
  consumeAction,
  receiveDamage,
  endConcentration,
} from './combat-rules.js';
import type { z } from 'zod';
type Die = (n: number) => number;
type Action = NonNullable<ChatEntry['action']>;
type Choice = z.infer<typeof strikeInput>;
const pos = (s: Campaign, id: string) => s.scene.tokens.find((t) => t.id === id);
const distance = (s: Campaign, a: string, b: string) => {
  const x = pos(s, a),
    y = pos(s, b);
  return x && y ? feetDistance(x, y, s.scene.grid.size) : Infinity;
};
const matches = (p: Strike, c: Character) => matchesStrike(p, c, characterTags(c));
function rollCharges(v: string, die: Die) {
  const parsed = chargeFormula(v);
  return typeof parsed === 'number' ? parsed : rollExpression(parsed, die).result;
}
export function pool(i: InventoryItem, die: Die) {
  const a = i.arsenal!;
  return (i.armState ??= {
    remaining: a.initial ? Math.max(0, Math.min(a.max, rollCharges(a.initial, die))) : a.max,
    days: 0,
    dances: 0,
  } as NonNullable<InventoryItem['armState']>);
}
export function armDawn(s: Campaign, c: Character, die: Die) {
  for (const i of c.inventory) {
    if (!i.arsenal || !i.armState || i.armState.broken) continue;
    const q = i.armState;
    if (i.arsenal.recovery)
      q.remaining = Math.min(
        i.arsenal.max,
        q.remaining + Math.max(0, rollCharges(i.arsenal.recovery, die)),
      );
    if (
      q.mark &&
      (--q.days <= 0 || !s.characters.some((x) => x.id === q.mark && x.lifeState !== 'dead'))
    ) {
      delete q.mark;
      q.days = 0;
    }
  }
}
function defend(s: Campaign, c: Character, p: Strike, die: Die) {
  if (p.save === 'none') return false;
  const a = die(20),
    n = (magicAura(s, c) ? Math.max(a, die(20)) : a) + saveBonus(c, p.save) + defensiveAura(s, c);
  combatLog(s, c.name + ' · ' + p.save.toUpperCase() + ' ' + n + ' / ST ' + p.dc, [c.id]);
  return n >= p.dc;
}
export function magicAura(s: Campaign, c: Character) {
  return s.characters.some(
    (x) =>
      !x.plane &&
      (x.ownerId === c.ownerId ||
        (pos(s, x.id)?.kind === 'hero' && pos(s, c.id)?.kind === 'hero')) &&
      x.inventory.some(
        (i) =>
          itemActive(i) &&
          i.arsenal?.rules.some(
            (p) =>
              p.kind === 'aura' &&
              distance(s, x.id, c.id) <=
                (classLevel(x, 'paladin') >= p.limit ? p.value : p.radius) + 0.01,
          ),
      ),
  );
}
export function armControl(s: Campaign, c: Character, key: string, id: string, die: Die) {
  const [kind, ...rest] = key.split(':');
  const itemId = rest.join(':');
  if (kind === 'treat') {
    const x = s.characters.find((x) => x.id === id);
    if (
      !x ||
      distance(s, c.id, x.id) > 5.01 ||
      !s.combat.effects.some((e) => e.actorId === x.id && e.wound)
    )
      throw new RuleError('Podejdź do rannej postaci.');
    consumeAction(s, c, 'action');
    const n = die(20) + skillBonus(c, 'medicine');
    s.combat.effects = s.combat.effects.filter((e) => e.actorId !== x.id || !e.wound || e.dc > n);
    combatLog(s, 'Medycyna · ' + n, [c.id, x.id]);
  } else {
    const item = c.inventory.find((i) => i.id === itemId && itemActive(i));
    if (!item?.arsenal) throw new RuleError('Wyposaż i dostrój przedmiot.');
    const q = pool(item, die);
    if (kind === 'recall' && q.dances && item.arsenal.rules.some((r) => r.kind === 'dance')) {
      consumeAction(s, c, 'bonus');
      q.dances = 0;
      delete q.x;
      delete q.y;
      c.revision++;
      s.combat.revision++;
      combatLog(s, item.name + ' · wraca do dłoni', [c.id]);
      return;
    }
    const p = item.arsenal.rules.find((r) =>
      kind === 'arm'
        ? r.trigger === 'armed'
        : kind === 'quench'
          ? r.kind === 'quench'
          : r.kind === 'beam',
    );
    if (!p || q.broken) throw new RuleError('Brak dostępnej zdolności.');
    const tag = kind + '-' + item.id;
    if (s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes(tag)))
      throw new RuleError('Efekt już aktywny.');
    if (kind === 'arm' || kind === 'quench') {
      if (kind === 'arm' && !q.remaining) throw new RuleError('Brak ładunków.');
      consumeAction(s, c, kind === 'arm' ? 'action' : 'free');
      if (kind === 'arm') q.remaining--;
      else
        s.combat.effects = s.combat.effects.filter(
          (e) =>
            e.condition !== 'burning' ||
            e.tags.includes('magical') ||
            e.tags.includes('spell-effect') ||
            distance(s, c.id, e.actorId) > p.radius + 0.01,
        );
      addCondition(
        s,
        c.id,
        'itemEffect',
        (kind === 'arm' ? 'Gotowe · ' : 'Odnowienie · ') + item.name,
        c.id,
        null,
        p.rounds,
        null,
        10,
        'end',
        [tag],
      );
    } else {
      const light = item.features.find((f) => f.light)?.light;
      if (!light || !item.lit || !['more', 'less'].includes(kind))
        throw new RuleError('Najpierw włącz ostrze.');
      const next = light.bright + (kind === 'more' ? 5 : -5);
      if (next < p.value || next > p.radius) throw new RuleError('Granica światła.');
      consumeAction(s, c, 'action');
      light.bright = light.dim = next;
    }
    combatLog(s, c.name + ' · ' + item.name, [c.id]);
  }
  c.revision++;
  s.combat.revision++;
}
export function planStrike(
  s: Campaign,
  c: Character,
  i: InventoryItem | undefined,
  id: string,
  o: Choice,
  die: Die,
) {
  const t = s.characters.find((t) => t.id === id);
  const stats = {
    bonus: 0,
    mark: false,
    dis: false,
    range: '',
    ranged: false,
    ram: undefined as Strike | undefined,
  };
  stats.dis = c.inventory.some(
    (v) =>
      v !== i &&
      v.armState?.mark &&
      s.characters.some((x) => x.id === v.armState?.mark && x.lifeState !== 'dead'),
  );
  if (!i?.arsenal || !itemActive(i) || i.armState?.broken) {
    if (o.mode !== 'normal' || o.spend) throw new RuleError('Brak aktywnego trybu broni.');
    return stats;
  }
  if (!t) throw new RuleError('Wybierz cel broni.');
  if (i.arsenal.ancestry && ancestryKey(c) !== i.arsenal.ancestry)
    throw new RuleError('Wymagane pochodzenie ' + i.arsenal.ancestry);
  if (!requirements(c, i.arsenal.requires)) throw new RuleError('Brak wymaganego wyposażenia.');
  const rules = i.arsenal.rules,
    q = pool(i, die),
    r = rules.find((p) => p.kind === o.mode);
  if (o.mode !== 'normal' && !r) throw new RuleError('Niedostępny tryb broni.');
  if (rules.some((p) => p.kind === 'beam') && !i.lit) throw new RuleError('Włącz ostrze.');
  if (q.dances && o.mode !== 'dance') throw new RuleError('Broń unosi się w powietrzu.');
  stats.bonus = rules
    .filter((p) => p.kind === 'enhance' && matches(p, t))
    .reduce((n, p) => n + p.value, 0);
  if (r?.kind === 'mark') {
    if (q.mark || t.creatureType === 'object')
      throw new RuleError('Przysięga jest już związana lub cel jest nieprawidłowy.');
    q.mark = id;
    q.days = r.value;
    c.revision++;
  }
  stats.mark = q.mark === id;
  if (
    o.spend &&
    (o.spend > q.remaining ||
      o.spend >
        (r?.kind === 'ram' ? r.limit : (rules.find((p) => p.trigger === 'spend')?.limit ?? 0)))
  )
    throw new RuleError('Niedostępny koszt uderzenia.');
  if (!r) return stats;
  const a = pos(s, c.id)!,
    b = pos(s, id)!;
  if (r.kind === 'dance') {
    const range = (r.radius * s.scene.grid.size) / 5;
    const from = q.dances ? { x: q.x!, y: q.y! } : a;
    const d = Math.hypot(b.x - a.x, b.y - a.y),
      f = Math.min(1, range / (d || 1));
    const spot = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    if (
      feetDistance(from, spot, s.scene.grid.size) > r.radius + 0.01 ||
      feetDistance(spot, b, s.scene.grid.size) > 5.01
    )
      throw new RuleError('Cel poza zasięgiem latającej broni.');
    q.x = spot.x;
    q.y = spot.y;
    if (++q.dances >= r.limit) {
      q.dances = 0;
      delete q.x;
      delete q.y;
      combatLog(s, i.name + ' · wraca do dłoni', [c.id]);
    }
    stats.range = String(r.radius + 5);
    c.revision++;
  }
  if (['throw', 'blast', 'line', 'ram'].includes(r.kind)) {
    stats.ranged = true;
    stats.range =
      r.kind === 'blast'
        ? r.value + '/' + r.value * 3
        : r.kind === 'throw'
          ? r.value + '/' + r.radius
          : String(r.radius);
    if (distance(s, c.id, id) > Number(stats.range.split('/').at(-1)) + 0.01)
      throw new RuleError('Poza zasięgiem.');
    if (r.kind === 'ram') {
      if (!o.spend) throw new RuleError('Wybierz ładunki.');
      stats.ram = r;
    }
    if (r.kind !== 'throw') {
      const cost = r.kind === 'ram' ? o.spend : 1;
      if (q.remaining < cost) throw new RuleError('Brak ładunków.');
      q.remaining -= cost;
      c.revision++;
    }
  }
  return stats;
}

function roll(p: Strike, n: number, die: Die) {
  return Array.from({ length: p.count * n }, () => die(Number(p.sides))).reduce((a, b) => a + b, 0);
}
export function lineStrike(s: Campaign, c: Character, id: string, p: Strike, die: Die) {
  const a = pos(s, c.id)!,
    b = pos(s, id)!,
    dx = b.x - a.x,
    dy = b.y - a.y,
    dz = (((b.altitude ?? 0) - (a.altitude ?? 0)) * s.scene.grid.size) / 5;
  const n = roll(p, 1, die);
  for (const x of [...s.characters]) {
    const t = pos(s, x.id);
    if (!t || x === c || x.id === id || x.plane || x.creatureType === 'object') continue;
    const z = (((t.altitude ?? 0) - (a.altitude ?? 0)) * s.scene.grid.size) / 5;
    const f = ((t.x - a.x) * dx + (t.y - a.y) * dy + z * dz) / (dx * dx + dy * dy + dz * dz);
    if (
      !(f > 0 && f < 1) ||
      Math.hypot(t.x - a.x - f * dx, t.y - a.y - f * dy, z - f * dz) > s.scene.grid.size / 2
    )
      continue;
    const dmg = defend(s, x, p, die) ? (p.half ? Math.floor(n / 2) : p.fullOnSave ? n : 0) : n;
    if (dmg) receiveDamage(s, x, dmg, () => die(20), p.damage, false, true);
  }
}
export function strikeHit(s: Campaign, a: Action, t: Character, natural: number, die: Die) {
  const c = s.characters.find((x) => x.id === a.characterId),
    o = a.strike;
  const finish: (() => void)[] = [];
  const bypass = new Set<string>();
  let lock = false;
  if (c && o && a.sourceType === 'weapon' && a.outcome !== 'miss') {
    const i = c.inventory.find(
      (v) => !o.inactive && v.id === a.sourceId && v.arsenal && !v.armState?.broken,
    );
    const q = i && pool(i, die);
    let spend = false;
    for (const p of [...(i?.arsenal?.rules ?? []), ...(o.ammo ?? [])]) {
      if (!matches(p, t)) continue;
      if (
        o.ammo?.includes(p) &&
        !(a.damageByType ?? []).some((d) => damageAdjustment(t, d.amount, d.type, true).amount > 0)
      )
        continue;
      if (p.ignoreResistance) bypass.add(p.damage);
      if (
        (p.trigger === 'twenty' && natural !== 20) ||
        (p.trigger === 'critical' && !a.critical) ||
        (p.trigger === 'thrown' && o.mode !== 'throw') ||
        (p.trigger === 'spend' && !o.spend)
      )
        continue;
      if (p.trigger === 'armed') {
        const e = s.combat.effects.find(
          (e) => e.actorId === c.id && e.tags.includes('arm-' + i?.id),
        );
        if (!e) continue;
        finish.push(() => {
          s.combat.effects = s.combat.effects.filter((v) => v !== e);
        });
      }
      if (p.trigger === 'spend' && !spend) {
        if (!q || !i || q.remaining < o.spend) throw new RuleError('Za mało ładunków.');
        spend = true;
        q.remaining -= o.spend;
        c.revision++;
        if (!q.remaining && i.arsenal?.burnout && die(20) === 1) {
          q.broken = true;
          const w = c.weapons.find((w) => w.id === i.id);
          if (w) {
            w.damage.bonus -= w.attackBonus;
            w.attackBonus = 0;
            w.magical = false;
          }
          combatLog(s, i.name + ' · utrata magii', [c.id]);
        }
      }
      if (p.kind === 'blast' && o.mode === 'blast') {
        for (const x of [...s.characters])
          if (
            !x.plane &&
            x.creatureType !== 'object' &&
            distance(s, t.id, x.id) <= p.radius + 0.01 &&
            !defend(s, x, p, die)
          )
            condition(s, c, x, p);
        continue;
      }
      if (p.kind === 'wound') {
        lock = true;
        const actor = s.combat.actors.find((x) => x.id === c.id),
          k = 'wound-' + i?.id;
        if (!o.wound || actor?.usedItemRules?.includes(k) || t.creatureType === 'object') continue;
        if (actor) (actor.usedItemRules ??= []).push(k);
        const prior = s.combat.effects.find(
          (e) => e.actorId === t.id && e.sourceId === c.id && e.wound && e.tags.includes(k),
        );
        if (prior?.wound) {
          prior.wound.stacks++;
          prior.label = 'Rany ×' + prior.wound.stacks;
        } else if (
          addCondition(s, t.id, 'itemEffect', 'Rany ×1', c.id, null, 0, null, p.dc, 'start', [k])
        )
          s.combat.effects.at(-1)!.wound = { rule: p, stacks: 1 };
        continue;
      }
      if ((p.kind === 'mark' && q?.mark !== t.id) || (p.kind === 'line' && o.mode !== 'line'))
        continue;
      if (p.kind === 'sever' && t.creatureType === 'object') continue;
      const protectedHead =
        o.immune ||
        ['headless', 'legendary-actions', 'no-head', 'survives-decapitation'].some((v) =>
          characterTags(t).includes(v),
        ) ||
        damageAdjustment(t, 10, 'slashing', true).amount === 0;
      if (p.kind === 'slay' || (p.kind === 'sever' && !protectedHead)) {
        if (
          (!p.after && p.threshold && t.hp.current > p.threshold) ||
          (p.consumeKill && !q?.remaining) ||
          t.creatureType === 'object'
        )
          continue;
        finish.push(() => {
          if (t.lifeState === 'dead' || (p.after && p.threshold && t.hp.current > p.threshold))
            return;
          if (defend(s, t, p, die)) {
            if (p.fear)
              addCondition(s, t.id, 'frightened', a.label, c.id, null, p.rounds, null, 10, 'end', [
                'strike-end',
              ]);
            return;
          }
          t.lifeState = 'dead';
          t.hp.current = 0;
          t.hp.temp = 0;
          endConcentration(s, t.id, 'śmierć');
          if (p.consumeKill && q) {
            q.remaining--;
            c.revision++;
          }
          combatLog(
            s,
            a.label + ' · ' + t.name + ' · ' + (p.kind === 'sever' ? 'ścięcie' : 'zniszczenie'),
            [c.id, t.id],
          );
        });
        continue;
      }
      if (!['sever', 'damage', 'line', 'mark', 'drain'].includes(p.kind)) continue;
      const pass = p.kind !== 'line' && defend(s, t, p, die);
      if (!pass && p.status !== 'none') condition(s, c, t, p);
      if (pass && !p.half && !p.fullOnSave) continue;
      const crit =
        a.critical &&
        p.trigger !== 'twenty' &&
        (p.save === 'none' || p.fullOnSave || p.kind === 'line')
          ? 2
          : 1;
      const raw = roll(p, crit * (p.trigger === 'spend' ? o.spend : 1), die);
      const amount = pass && p.half ? Math.floor(raw / 2) : raw;
      if (p.kind === 'drain') {
        const hp = damageAdjustment(t, amount, p.damage, true).amount;
        if (hp > c.hp.temp) {
          delete c.hp.tempSource;
          c.hp.temp = hp;
          c.revision++;
        }
      }
      (a.damageByType ??= []).push({ type: p.damage, amount });
      a.damageTotal = (a.damageTotal ?? 0) + amount;
      combatLog(s, a.label + ' · +' + amount + ' ' + p.damage, [c.id, t.id]);
    }
  }
  const before = t.hp.current;
  return {
    bypass,
    after: () => {
      if (lock) t.hp.restOnly = (t.hp.restOnly ?? 0) + Math.max(0, before - t.hp.current);
      for (const cb of finish) cb();
    },
  };
}
function condition(s: Campaign, c: Character, t: Character, p: Strike) {
  if (p.status === 'none') return;
  addCondition(
    s,
    t.id,
    p.status === 'weak' ? 'itemEffect' : p.status,
    p.status === 'weak' ? 'Utrudnienie · SIŁ i KON' : 'Efekt broni',
    c.id,
    null,
    p.rounds,
    null,
    p.dc,
    'end',
    ['magical', 'strike-' + p.status, ...(p.kind === 'blast' ? ['strike-end'] : [])],
  );
}
export function woundStart(s: Campaign, c: Character, die: Die) {
  const wounds = s.combat.effects.filter((e) => e.actorId === c.id && e.wound);
  if (!wounds.length) return;
  for (const e of wounds) {
    const w = e.wound!,
      hp = c.hp.current,
      n = roll(w.rule, w.stacks, die);
    receiveDamage(s, c, n, () => die(20), w.rule.damage, false, true);
    c.hp.restOnly = (c.hp.restOnly ?? 0) + Math.max(0, hp - c.hp.current);
    combatLog(s, c.name + ' · rany ×' + w.stacks + ' · ' + n, [c.id]);
  }
  if (defend(s, c, wounds[0].wound!.rule, die))
    s.combat.effects = s.combat.effects.filter((e) => e.actorId !== c.id || !e.wound);
}
