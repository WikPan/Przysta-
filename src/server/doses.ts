import { hasTravel } from '../shared/travel-rules.js';
import { feather } from './travel.js';
import { airGear } from '../shared/travel-rules.js';
import { randomUUID, randomInt } from 'node:crypto';
import type { Campaign } from '../shared/model.js';
import { modifier, saveBonus, type Character } from '../shared/characters.js';
import { immunityReason, abilityScore, type InventoryItem } from '../shared/character-extras.js';
import { damageKey } from '../shared/progression-schema.js';
import { effects, type Mix } from '../shared/doses.js';
import { feetDistance, areaContains, type Condition } from '../shared/combat.js';
import { rollExpression } from '../shared/dice.js';
import { spendGear } from '../shared/equipment.js';
import { RuleError } from './errors.js';
import {
  addCondition,
  combatLog,
  consumeAction,
  receiveDamage,
  receiveHealing,
} from './combat-rules.js';
type Die = (n: number) => number;
type Effect = Campaign['combat']['effects'][number];
const token = (s: Campaign, id: string) => s.scene.tokens.find((t) => t.id === id);
const remove = (s: Campaign, e: Effect) => {
  s.combat.effects = s.combat.effects.filter((x) => x !== e);
};
function save(
  s: Campaign,
  c: Character,
  dc: number,
  die: Die,
  ability: 'dex' | 'con' | 'wis' = 'con',
) {
  const n = die(20) + saveBonus(c, ability);
  combatLog(s, c.name + ' · ' + ability.toUpperCase() + ' ' + n + ' / ST ' + dc, [c.id]);
  return n >= dc;
}
export function greaseCheck(
  s: Campaign,
  c: Character,
  at: { x: number; y: number; altitude?: number },
  die: Die = (n) => randomInt(1, n + 1),
) {
  if (
    c.flight.active ||
    c.creatureType === 'object' ||
    s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'prone')
  )
    return;
  const z = s.combat.zones.find(
    (z) => z.spellId === 'dose-grease' && areaContains(z.area, at, s.scene.grid.size),
  );
  if (z && !save(s, c, Number(z.label.split(' ').at(-1)) || 13, die, 'dex'))
    addCondition(s, c.id, 'prone', 'Poślizg', z.actorId);
}
export function useMix(
  s: Campaign,
  c: Character,
  item: InventoryItem,
  m: Mix,
  die: Die,
  targetId: string,
  choice: string,
) {
  const origin = token(s, c.id),
    target = s.characters.find((x) => x.id === (targetId || c.id));
  const spill = m.spill && choice === 'spill';
  if (
    !origin ||
    !target ||
    target.plane ||
    s.combat.effects.some((e) => e.actorId === c.id && e.dose?.kind === 'gas')
  )
    throw new RuleError('Wybierz cel na mapie.');
  if (m.prep && !spill && s.combat.active)
    throw new RuleError('Nałożenie wymaga ' + m.prep + ' min poza walką.');
  const near = (x: Character, r: number) => {
    const t = token(s, x.id);
    return !!t && !x.plane && feetDistance(origin, t, s.scene.grid.size) <= r + 0.01;
  };
  if (m.mode === 'touch' && (target.creatureType === 'object' || !near(target, 5)))
    throw new RuleError('Podejdź na 5 stóp.');
  const recipients =
    m.mode === 'area'
      ? s.characters.filter((x) => near(x, m.radius))
      : m.mode === 'touch'
        ? [target]
        : [c];
  const quantity =
    m.scalable && !spill && m.mode === 'touch'
      ? Math.max(1, ['medium', 'large', 'huge', 'gargantuan'].indexOf(target.size) + 1)
      : 1;
  if (item.quantity < quantity) throw new RuleError('Wymagane dawki · ' + quantity);
  const w = c.weapons.find((x) => x.id === choice);
  const ammo = c.inventory.find((i) => i.id === choice && i.ammo && i.quantity > 0);
  if (m.parts.some((p) => p.kind === 'coat') && m.mode !== 'gear')
    throw new RuleError('Pokrycie wymaga wyboru broni lub amunicji.');
  if (
    !spill &&
    m.parts.some((p) => p.kind === 'coat') &&
    (!choice ||
      (!w && !ammo) ||
      !['piercing', 'slashing'].includes(
        damageKey(
          w?.damage.type ??
            ammo?.ammo?.damageType ??
            (ammo?.ammo?.kind === 'bullets' ? 'bludgeoning' : 'piercing'),
        ),
      ))
  )
    throw new RuleError('Wskaż broń lub amunicję zadającą obrażenia cięte albo kłute.');
  if (
    m.parts.some((p) => p.kind === 'poison' && !/^([1-9]|[12]\d|30)d(4|6|8|10|12|20)$/.test(p.dice))
  )
    throw new RuleError('Użyj jednej puli, np. 3d6.');
  consumeAction(s, c, item.consumable!.cost);
  for (let n = 0; n < quantity; n++) spendGear(c, item);
  c.revision++;
  combatLog(s, item.name + ' · zużyto ' + quantity, [c.id]);
  if (spill) {
    const p = m.parts[0];
    s.combat.zones.push({
      id: randomUUID(),
      actorId: c.id,
      label: 'Śliski teren · ST ' + p.dc,
      spellId: 'dose-grease',
      area: { shape: 'cube', sizeFeet: 10, widthFeet: 10, angle: 0, x: origin.x, y: origin.y },
      expiresRound: s.combat.round + p.rounds,
    });
    for (const x of s.characters) {
      const t = token(s, x.id);
      if (t && near(x, 10)) greaseCheck(s, x, t, die);
    }
    return;
  }
  for (const p of m.parts) {
    const rounds =
      p.rounds * (p.durationDice === '1' ? 1 : rollExpression(p.durationDice, die).result);
    for (const x of recipients) {
      if (x.creatureType === 'object' && p.kind !== 'invisible') continue;
      x.revision++;
      if (p.kind === 'cleanse') {
        s.combat.effects = s.combat.effects.filter(
          (e) =>
            e.actorId !== x.id ||
            !(
              e.condition === 'poisoned' ||
              e.tags.includes('disease') ||
              e.tags.includes('dose-choke')
            ),
        );
        continue;
      }
      if (p.kind === 'healing') {
        const r = rollExpression(p.dice, die);
        receiveHealing(s, x, r.result);
        combatLog(s, item.name + ' · ' + x.name + ' +' + r.result + ' HP', [x.id], {
          ...r,
          mode: 'normal',
          label: item.name,
        });
        continue;
      }
      if (p.kind === 'temp' && x.hp.temp >= p.value) continue;

      if (p.kind === 'poison') {
        const n = rollExpression(p.dice, die).result;
        receiveDamage(s, x, n, () => die(20), p.damage);
        combatLog(s, x.name + ' · ' + n + ' ' + p.damage, [x.id]);
        if (save(s, x, p.dc, die)) continue;
      }
      if (
        p.kind === 'choke' &&
        (['undead', 'construct', 'elemental'].includes(x.creatureType) || save(s, x, p.dc, die))
      )
        continue;
      const condition: Condition =
        p.kind === 'poison'
          ? 'poisoned'
          : p.kind === 'choke'
            ? 'incapacitated'
            : [
                  'blessed',
                  'flying',
                  'haste',
                  'enlarged',
                  'reduced',
                  'invisible',
                  'resistance',
                ].includes(p.kind)
              ? (p.kind as Condition)
              : 'itemEffect';
      if (p.kind === 'score' && abilityScore(x, p.ability) >= p.value) continue;
      const duration = ['poison', 'choke'].includes(p.kind) ? 0 : rounds;
      const tags = [
        'potion',
        'magical',
        'dose-' + p.kind,
        ...(p.kind === 'resistance' ? ['resist-' + p.damage] : []),
        ...(p.kind === 'invisible' && p.breakOnAction ? ['break-action'] : []),
      ];
      if (
        !addCondition(
          s,
          x.id,
          condition,
          effects[p.kind] + ' · ' + item.name.slice(0, 55),
          c.id,
          null,
          duration,
          null,
          p.dc,
          'end',
          tags,
        )
      )
        continue;
      const e = s.combat.effects.at(-1)!;
      if (p.kind === 'temp') {
        x.hp.temp = p.value;
        x.hp.tempSource = e.id;
      }
      e.dose = {
        ...p,
        gear: p.kind === 'coat' ? choice : '',
        left:
          p.kind === 'choke'
            ? Math.max(1, modifier(abilityScore(x, 'con')))
            : p.kind === 'poison'
              ? Number(p.dice.split('d')[0])
              : ammo
                ? Math.min(ammo.quantity, 5)
                : 0,
        ammo: !!ammo,
      };
      if (
        p.kind === 'haste' &&
        !s.combat.effects.some((v) => v !== e && v.actorId === x.id && v.condition === 'haste')
      ) {
        const a = s.combat.actors.find((a) => a.id === x.id);
        if (a) a.hasteAction = true;
      }
      combatLog(
        s,
        x.name + ' · ' + effects[p.kind] + (duration ? ' · ' + duration + ' rund' : ''),
        [x.id],
      );
    }
  }
  s.combat.revision++;
}
export function doseStart(s: Campaign, c: Character, die: Die) {
  const under = s.combat.effects.find((e) => e.actorId === c.id && e.tags.includes('submerged'));
  if (under) {
    const mod = modifier(abilityScore(c, 'con'));
    const air = Math.max(5, (1 + mod) * 10);
    const safe =
      c.wildShape?.formId.startsWith('element-') ||
      hasTravel(c, 'air') ||
      s.combat.effects.some((e) => e.actorId === c.id && e.dose?.kind === 'water');
    const left = safe ? air : Number(under.tags[1] ?? air) - 1;
    under.tags[1] = String(left);
    under.label = safe ? 'Oddychanie wodą' : 'Pod wodą · oddech ' + Math.max(0, left) + ' rund';
    if (left < -Math.max(1, mod) && c.hp.current)
      receiveDamage(s, c, c.hp.current + c.hp.temp, () => die(20));
  }
  for (const e of [...s.combat.effects]) {
    const p = e.dose;
    if (!p || e.actorId !== c.id) continue;
    if (p.kind === 'poison') {
      const damage = rollExpression(p.left + 'd' + p.dice.split('d')[1], die).result;
      receiveDamage(s, c, damage, () => die(20), p.damage);
      combatLog(s, c.name + ' · ' + damage + ' ' + p.damage, [c.id]);
    }
    if (p.kind === 'choke' && --p.left < 0 && c.hp.current)
      receiveDamage(s, c, c.hp.current + c.hp.temp, () => die(20));
  }
}
export function doseEnd(s: Campaign, c: Character, die: Die) {
  const at = token(s, c.id);
  if (at) greaseCheck(s, c, at, die);
  for (const e of [...s.combat.effects]) {
    const p = e.dose;
    if (!p || e.actorId !== c.id) continue;
    if (p.kind === 'poison' && save(s, c, p.dc, die) && --p.left === 0) remove(s, e);
    if (p.kind === 'choke' && c.hp.current && save(s, c, p.dc, die)) remove(s, e);
  }
}
export function coating(s: Campaign, c: Character, weapon: string, ammo?: string) {
  let amount = 0;
  for (const e of s.combat.effects) {
    const p = e.dose;
    if (e.actorId !== c.id || p?.kind !== 'coat' || p.gear !== (p.ammo ? ammo : weapon)) continue;
    amount = Math.max(amount, p.value);
    if (p.ammo && --p.left <= 0) remove(s, e);
  }
  return amount;
}

export function dosePower(
  s: Campaign,
  c: Character,
  id: string,
  targetId: string | undefined,
  choice: string,
  die: Die,
) {
  const e = s.combat.effects.find((e) => e.id === id && e.actorId === c.id);
  const p = e?.dose;
  if (id === 'dive') {
    const submerged = s.combat.effects.find(
      (e) => e.actorId === c.id && e.tags.includes('submerged'),
    );
    if (submerged) remove(s, submerged);
    else
      addCondition(s, c.id, 'itemEffect', 'Pod wodą', c.id, null, 0, null, 10, 'end', [
        'submerged',
      ]);
    c.revision++;
    s.combat.revision++;
    return;
  }
  if (!e || !p) throw new RuleError('Efekt wygasł.');
  const x = s.characters.find((v) => v.id === targetId && !v.plane);
  const a = token(s, c.id),
    b = x && token(s, x.id);
  if (p.kind === 'gas' || p.kind === 'ethereal') {
    consumeAction(s, c, p.kind === 'gas' ? 'bonus' : 'action');
    remove(s, e);
  } else if (p.kind === 'sensor') {
    const [xx, yy] = choice.split(',').map(Number);
    if (
      !a ||
      ![xx, yy].every(Number.isFinite) ||
      xx < 0 ||
      yy < 0 ||
      xx > s.scene.width ||
      yy > s.scene.height ||
      feetDistance(a, { x: xx, y: yy }, s.scene.grid.size) > 5280
    )
      throw new RuleError('Wybierz punkt na mapie do jednej mili.');
    if (p.anchor) throw new RuleError('Zmysł ma już położenie.');
    p.anchor = { x: xx, y: yy };
    combatLog(s, 'Jasnowidzenie · punkt ' + choice, [c.id]);
  } else {
    if (!x || !a || !b || x === c || x.creatureType === 'object')
      throw new RuleError('Wskaż inną istotę.');
    const distance = feetDistance(a, b, s.scene.grid.size);
    if (p.kind === 'love') {
      addCondition(s, c.id, 'charmed', 'Zauroczenie · ' + x.name, x.id, null, 600);
      remove(s, e);
    } else if (p.kind === 'animal') {
      if (distance > 30.01 || x.creatureType !== 'beast' || abilityScore(x, 'int') >= 4)
        throw new RuleError('Wybierz bestię o INT do 3 w promieniu 30 stóp.');
      consumeAction(s, c, 'action');
      s.combat.effects = s.combat.effects.filter(
        (v) => v.actorId !== c.id || !v.tags.includes('break-action'),
      );
      if (!save(s, x, p.dc, die, 'wis'))
        addCondition(s, x.id, 'charmed', 'Przyjaźń zwierząt', c.id, null, 14400, null, 10, 'end', [
          'dose-animal-friend',
          'spell-effect',
        ]);
    } else if (p.kind === 'mind') {
      if (immunityReason(x, null, ['magical', 'mind-reading']))
        throw new RuleError('Cel jest chroniony przed odczytem myśli.');
      if (distance > 30.01 || abilityScore(x, 'int') <= 3)
        throw new RuleError('Wskaż istotę o INT powyżej 3 do 30 stóp.');
      consumeAction(s, c, 'action');
      if (choice === 'deep' && p.gear === x.id) {
        if (save(s, x, p.dc, die, 'wis')) remove(s, e);
        else
          combatLog(s, c.name + ' · głęboka sonda · ' + x.name + ' · MG opisuje motywy', [
            c.id,
            x.id,
          ]);
      } else {
        p.gear = x.id;
        combatLog(
          s,
          c.name + ' · odczyt myśli · ' + x.name + ' · MG opisuje myśli powierzchniowe',
          [c.id, x.id],
        );
      }
    } else throw new RuleError('Ta dawka nie wymaga sterowania.');
  }
  c.revision++;
  s.combat.revision++;
}

export function expiredFlight(s: Campaign, expired: Effect[], die: Die) {
  for (const id of new Set(
    expired
      .filter(
        (e) =>
          e.dose?.kind === 'flying' ||
          e.tags.includes('wild-flight') ||
          e.tags.includes('wild-levitate'),
      )
      .map((e) => e.actorId),
  )) {
    const c = s.characters.find((x) => x.id === id),
      t = token(s, id);
    if (
      !c ||
      !t?.altitude ||
      t.naturalFlight ||
      s.combat.effects.some(
        (e) =>
          e.actorId === id &&
          (e.condition === 'flying' ||
            e.dose?.kind === 'gas' ||
            e.dose?.kind === 'ethereal' ||
            e.tags.includes('power-wind-walk')),
      )
    )
      continue;
    const feet = t.altitude;
    if (expired.some((e) => e.actorId === id && e.tags.includes('wild-levitate'))) {
      t.altitude = 0;
      t.flying = false;
      t.revision++;
      continue;
    }
    if (airGear(c) || feather(s, c, feet)) continue;
    t.altitude = 0;
    t.revision++;
    const damage = Array.from({ length: Math.min(20, Math.floor(feet / 10)) }, () => die(6)).reduce(
      (x, y) => x + y,
      0,
    );
    combatLog(
      s,
      c.name + ' · koniec lotu · upadek z ' + feet + ' stóp · ' + damage + ' przed odpornościami',
      [id],
    );
    if (damage) {
      const before = c.hp.current + c.hp.temp;
      receiveDamage(s, c, damage, () => die(20), 'bludgeoning');
      if (c.lifeState !== 'dead' && before > c.hp.current + c.hp.temp)
        addCondition(s, id, 'prone', 'Upadek', id);
    }
  }
}
