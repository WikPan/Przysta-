import { weatherRules, sheltered } from '../shared/weather.js';
import { checkHostility } from './attitudes.js';
import { attacked, friends } from './attitudes.js';
import { gallon, supply, takeWater, waterStock } from '../shared/water.js';
import { attackConditions } from '../shared/attack-conditions.js';
import { movementTrace } from '../shared/movement.js';
import { areaContains, feetDistance, type Area } from '../shared/combat.js';
import { shiftPlane } from './charge-reactions.js';
import { abilityScore, characterTags, magicalSaveAdvantage } from '../shared/character-extras.js';
import { randomUUID } from 'node:crypto';
import { modifier, saveBonus, armorClass, type Character } from '../shared/characters.js';
import { domainDistance, domainPower, type Power } from '../shared/domain-powers.js';
import { creatureMenus } from '../shared/creature-powers.js';
import { snapPosition, type Campaign } from '../shared/model.js';
import { crossesWall } from '../shared/utility-powers.js';
import {
  addCondition,
  combatLog,
  consumeAction,
  receiveDamage,
  receiveHealing,
  isIncapacitated,
  endConcentration,
} from './combat-rules.js';
import { RuleError } from './errors.js';
type Point = { x: number; y: number };
type Die = (n: number) => number;
function ensure(ok: unknown, msg = 'Wybierz prawidłowy cel i wariant.'): asserts ok {
  if (!ok) throw new RuleError(msg);
}
function nearby(s: Campaign, c: Character, ft: number) {
  const a = s.scene.tokens.find((t) => t.id === c.id);
  return s.characters.filter(
    (v) =>
      v !== c &&
      v.creatureType !== 'object' &&
      v.hp.current &&
      !v.plane &&
      domainDistance(s, c.id, v.id) <= ft + 0.01 &&
      a &&
      s.scene.tokens.some((b) => b.id === v.id && !crossesWall(s, a, b)),
  );
}
function clear(s: Campaign, id: string, tag: string) {
  s.combat.effects = s.combat.effects.filter((e) => e.actorId !== id || !e.tags.includes(tag));
}
function cleanse(s: Campaign, t: Character) {
  s.combat.effects = s.combat.effects.filter(
    (e) =>
      e.actorId !== t.id ||
      !(
        e.condition === 'poisoned' ||
        e.tags.some((k) => ['disease', 'acid-touch', 'stench'].includes(k))
      ),
  );
}
export function useCreaturePower(
  s: Campaign,
  c: Character,
  x: Power,
  chosen: Character[],
  choice: string,
  points: Point[],
  d20: () => number,
  die: Die,
  protectedIds: string[] = [],
) {
  const id = c.id,
    k = x.id,
    t = chosen[0],
    combat = s.combat,
    a = s.scene.tokens.find((v) => v.id === id)!;
  ensure(
    !x.passive && !isIncapacitated(s, id) && c.hp.current && !c.plane,
    'Nie możesz teraz użyć tej mocy.',
  );
  const pay = (pool = x.pool, n = 1) => {
    const p = c.resources.find((r) => r.id === pool);
    if (pool) ensure(p && p.remaining >= n, 'Brak użyć.');
    if (k !== 'legendary') consumeAction(s, c, 'action');
    if (p) p.remaining -= n;
    combatLog(s, c.name + ' · ' + x.name + ' ' + (creatureMenus[k]?.[choice] ?? ''), [
      id,
      ...chosen.map((v) => v.id),
    ]);
  };
  const dc = x.powerDC ?? (k === 'engulf' ? 15 : k === 'stench' ? 10 : 14);
  const meleeRoll = (target: Character) => {
    const mode = attackConditions(s, id, target.id, 'normal', true).mode;
    const r = d20();
    return mode === 'normal' ? r : mode === 'advantage' ? Math.max(r, d20()) : Math.min(r, d20());
  };
  const ac = (v: Character) =>
    armorClass(v) +
    (combat.effects.some((e) => e.actorId === v.id && e.tags.includes('shimmer')) ? 2 : 0);
  const roll = (plus: number) =>
    Array.from({ length: x.count ?? 2 }, () => die(x.sides ?? 8)).reduce((n, v) => n + v, plus);
  if (k === 'escapeRoots') {
    const root = combat.effects.find((e) => e.actorId === id && e.tags.includes('roots'));
    ensure(root, 'Nie jesteś spętany.');
    pay();
    const result = d20() + modifier(abilityScore(c, 'str'));
    if (result >= root.dc) combat.effects = combat.effects.filter((e) => e.id !== root.id);
    combatLog(
      s,
      'Siła ' +
        result +
        ' / ' +
        root.dc +
        (result >= root.dc ? ' · uwolnienie' : ' · nadal spętany'),
      [id],
    );
    return;
  }
  if (k === 'refill' || k === 'splash' || k === 'douseFire') {
    const stock = waterStock(c);
    ensure(stock.capacity && !c.wildShape, 'Potrzebujesz pojemnika na wodę.');
    if (k === 'douseFire') {
      ensure(points.length === 1 && !chosen.length, 'Wskaż ognisko.');
      const pos = snapPosition(points[0], s.scene);
      const fire = combat.zones.find(
        (z) => z.spellId === 'small-fire' && z.area.x === pos.x && z.area.y === pos.y,
      );
      ensure(
        fire &&
          feetDistance(a, pos, s.scene.grid.size) <= x.range + 0.01 &&
          !crossesWall(s, a, pos),
        'Wskaż dostępne ognisko w zasięgu.',
      );
      ensure(stock.remaining >= gallon / 2, 'Potrzeba pół galona wody.');
      pay();
      takeWater(c, gallon / 2);
      combat.zones = combat.zones.filter((z) => z !== fire);
      return;
    }
    if (k === 'refill') {
      ensure(stock.remaining < stock.capacity, 'Wszystkie pojemniki są pełne.');
      ensure(
        !a.altitude &&
          (c.terrain?.surface === 'water' ||
            combat.zones.some((z) => {
              if (z.spellId !== 'terrain-water') return false;
              const g = s.scene.grid.size,
                r = (z.area.sizeFeet * g) / 10;
              const q = {
                x: Math.min(z.area.x + r, Math.max(a.x, z.area.x - r)),
                y: Math.min(z.area.y + r, Math.max(a.y, z.area.y - r)),
              };
              return feetDistance(a, q, g) <= x.range + 0.01 && !crossesWall(s, a, q);
            })),
        'Podejdź do źródła wody.',
      );
      pay();
      for (const item of c.inventory) {
        const { capacity } = supply(item);
        if (capacity) item.waterPints = capacity;
      }
      c.revision++;
      return;
    }
    ensure(chosen.length === 1 && Object.hasOwn(creatureMenus.splash, choice));
    const pints = Number(choice) * gallon;
    ensure(stock.remaining >= pints, 'Za mało wody. Napełnij zbiorniki.');
    if (domainPower(t, 'burnBody') && pints >= gallon) checkHostility(s, id, t.id);
    pay();
    takeWater(c, pints);
    combat.effects = combat.effects.filter((e) => e.actorId !== t.id || e.condition !== 'burning');
    if (domainPower(t, 'burnBody') && pints >= gallon)
      receiveDamage(s, t, Math.floor(pints / gallon), d20, 'cold');
    return;
  }
  if (k === 'putOut' || k === 'pullFree') {
    ensure(
      chosen.length === 1 &&
        combat.effects.some(
          (e) =>
            e.actorId === t.id &&
            (k === 'putOut' ? e.condition === 'burning' : e.tags.includes('whelm')),
        ),
    );
    pay();
    if (k === 'putOut')
      combat.effects = combat.effects.filter(
        (e) => e.actorId !== t.id || e.condition !== 'burning',
      );
    else {
      const result = d20() + modifier(c.abilities.str);
      const escapeDC =
        combat.effects.find(
          (e) => e.actorId === t.id && e.condition === 'restrained' && e.tags.includes('whelm'),
        )?.dc ?? 14;
      if (result >= escapeDC) clear(s, t.id, 'whelm');
      combatLog(
        s,
        'SIŁ ' +
          result +
          ' / ' +
          escapeDC +
          ' · ' +
          (result >= escapeDC ? 'uwolniono' : 'niepowodzenie'),
        [id, t.id],
      );
    }
    return;
  }
  if (k === 'engulf') {
    ensure(!c.turnUses.engulf, 'Pochłonięcie wymaga odnowienia.');
    const victims = nearby(s, c, x.range).filter(
      (v) => !combat.effects.some((e) => e.actorId === v.id && e.tags.includes('whelm')),
    );
    ensure(victims.length, 'Brak celów w zasięgu.');
    pay();
    c.turnUses.engulf = 'spent';
    let capacity =
      2 -
      combat.effects
        .filter(
          (e) => e.sourceId === id && e.condition === 'restrained' && e.tags.includes('whelm'),
        )
        .reduce(
          (n, e) => n + (s.characters.find((v) => v.id === e.actorId)?.size === 'large' ? 2 : 1),
          0,
        );
    for (const v of victims) {
      const result = d20() + saveBonus(v, 'str');
      combatLog(s, v.name + ' · SIŁ ' + result + ' / ' + dc, [id, v.id]);
      if (result >= dc) continue;
      receiveDamage(s, v, roll(4), d20, 'bludgeoning');
      const cost = v.size === 'large' ? 2 : 1;
      if (!v.hp.current || capacity < cost || ['huge', 'gargantuan'].includes(v.size)) continue;
      if (
        addCondition(s, v.id, 'restrained', x.name, id, null, 0, null, Math.max(1, dc - 1), 'end', [
          'whelm',
        ])
      ) {
        capacity -= cost;
        addCondition(s, v.id, 'grappled', x.name, id, null, 0, null, 10, 'end', ['whelm']);
        addCondition(s, v.id, 'itemEffect', 'Pod wodą', id, null, 0, null, 10, 'end', [
          'submerged',
          String(Math.max(5, 10 * (1 + modifier(v.abilities.con)))),
          'whelm',
        ]);
      }
    }
    return;
  }
  if (k === 'purifyTouch') {
    ensure(chosen.length === 1 && t !== c);
    pay();
    cleanse(s, t);
    receiveHealing(s, t, roll(2));
    return;
  }
  if (k === 'groupJump') {
    ensure(
      chosen.length <= 3 &&
        !chosen.includes(c) &&
        chosen.every((v) => domainDistance(s, id, v.id) <= 5.01) &&
        points.length === 1,
      'Wybierz do 3 chętnych istot w promieniu 5 stóp i miejsce docelowe.',
    );
    const p = snapPosition(points[0], s.scene),
      g = s.scene.grid.size;
    ensure((Math.hypot(p.x - a.x, p.y - a.y) * 5) / g <= x.range + 0.01);
    const team = s.scene.tokens.filter((b) => [c, ...chosen].some((v) => v.id === b.id));
    const moves = team.map((b) => {
      const dest = { x: b.x + p.x - a.x, y: b.y + p.y - a.y },
        q = snapPosition(dest, s.scene);
      ensure(
        q.x === dest.x &&
          q.y === dest.y &&
          !combat.zones.some(
            (z) =>
              ['terrain-stone', 'terrain-gap'].includes(z.spellId ?? '') &&
              areaContains(z.area, dest, g),
          ) &&
          !s.scene.tokens.some((o) => !team.includes(o) && o.x === dest.x && o.y === dest.y),
        'Brak miejsca dla grupy.',
      );
      return { b, dest };
    });
    pay();
    for (const { b, dest } of moves) Object.assign(b, dest, { revision: b.revision + 1 });
    return;
  }
  if (k === 'stench') {
    ensure(chosen.length === 1 && t !== c);
    const b = s.scene.tokens.find((v) => v.id === t.id)!,
      dx = b.x - a.x,
      dy = b.y - a.y;
    ensure(dx || dy);
    pay();
    for (const v of nearby(s, c, x.range)) {
      const o = s.scene.tokens.find((y) => y.id === v.id)!,
        u = o.x - a.x,
        w = o.y - a.y;
      if (2 * Math.abs(dx * w - dy * u) <= dx * u + dy * w && d20() + saveBonus(v, 'dex') < dc)
        addCondition(s, v.id, 'poisoned', 'Odór', v.id, null, die(4) * 600, null, 10, 'end', [
          'stench',
        ]);
    }
    spread(s);
    return;
  }
  if (k === 'legendary') {
    ensure(
      combat.actors.some((v) => v.id === id) &&
        combat.active &&
        combat.legendaryPause &&
        combat.currentId !== id &&
        c.turnUses.legendWindow === combat.currentId,
      'Wymagany koniec cudzej tury.',
    );
    if (choice === 'pass') {
      delete c.turnUses.legendWindow;
      return;
    }
    if (choice === 'heal') {
      ensure(!chosen.length);
      pay(k, 3);
      receiveHealing(s, c, roll(2));
    } else {
      ensure(chosen.length === 1 && (choice === 'shield' || t !== c));
      if (choice === 'shield' && t !== c)
        ensure(
          !combat.effects.some(
            (e) =>
              (e.actorId === id && e.condition === 'blinded') ||
              (e.actorId === t.id && e.condition === 'invisible' && !domainPower(c, 'trueVision')),
          ),
          'Musisz widzieć cel tarczy.',
        );
      if (choice === 'shield') {
        pay(k, 2);
        addCondition(
          s,
          t.id,
          'itemEffect',
          'Migocząca tarcza +2 KP',
          id,
          null,
          0,
          null,
          10,
          'end',
          ['shimmer'],
        );
      } else {
        ensure(choice === 'hoof' && domainDistance(s, id, t.id) <= 5.01);
        attacked(s, id, t.id);
        pay();
        const r = meleeRoll(t);
        if (r === 20 || (r !== 1 && r + 7 >= ac(t)))
          receiveDamage(
            s,
            t,
            die(6) + die(6) + 4 + (r === 20 ? die(6) + die(6) : 0),
            d20,
            'bludgeoning',
            false,
            true,
          );
        else combatLog(s, 'Kopyta · pudło', [id, t.id]);
      }
    }
    delete c.turnUses.legendWindow;
    return;
  }
  if (k === 'pacify') choice = 'peace';
  if (k === 'woodMagic' || k === 'pacify') {
    ensure(Object.hasOwn(creatureMenus.woodMagic, choice));
    const calm = choice === 'calm' || choice === 'peace',
      area = choice === 'roots' || calm,
      craft = ['craft', 'snuff', 'bloom', 'sign', 'forecast'].includes(choice);
    const label = creatureMenus.woodMagic[choice],
      g = s.scene.grid.size;
    const save = (v: Character, stat: 'str' | 'cha') => {
      const n = d20(),
        total = (magicalSaveAdvantage(v, stat, true) ? Math.max(n, d20()) : n) + saveBonus(v, stat);
      combatLog(s, v.name + ' · ' + stat.toUpperCase() + ' ' + total + ' / ' + dc, [id, v.id]);
      return total >= dc;
    };
    const allowed = ['celestial', 'elemental', 'fey', 'fiend', 'undead'];
    if (choice === 'release' || choice === 'dismiss') {
      ensure(
        chosen.length === 1 &&
          domainDistance(s, id, t.id) <= 5.01 &&
          combat.concentrations.some((e) => e.actorId === id && e.spellId === 'dispelEvil'),
        'Wymagana aktywna ochrona i cel w zasięgu dotyku.',
      );
      if (choice === 'release') {
        const affected = combat.effects.filter(
          (e) =>
            e.actorId === t.id &&
            (['frightened', 'charmed'].includes(e.condition) || e.tags.includes('possessed')) &&
            s.characters.some((o) => o.id === e.sourceId && allowed.includes(o.creatureType)),
        );
        ensure(affected.length, 'Brak wpływu odpowiedniej istoty.');
        pay('');
        combat.effects = combat.effects.filter((e) => !affected.includes(e));
      } else {
        ensure(t !== c && allowed.includes(t.creatureType), 'Niewłaściwy typ istoty.');
        attacked(s, id, t.id);
        pay('');
        const r = meleeRoll(t),
          hit = r === 20 || (r !== 1 && r + dc - 8 >= ac(t));
        combatLog(s, 'Odesłanie · ' + (r + dc - 8) + (hit ? ' · trafienie' : ' · pudło'), [
          id,
          t.id,
        ]);
        if (hit && !save(t, 'cha') && !characterTags(t).includes('native-plane')) {
          endConcentration(s, t.id);
          shiftPlane(
            s,
            t,
            'Odesłanie · ' +
              (t.creatureType === 'fey'
                ? 'Feywild'
                : t.creatureType === 'undead'
                  ? 'Shadowfell'
                  : 'plan rodzimy'),
          );
        }
      }
      endConcentration(s, id);
      return;
    }
    const pos = points[0]
      ? snapPosition(points[0], s.scene)
      : t
        ? s.scene.tokens.find((b) => b.id === t.id)!
        : a;
    if (area || craft) {
      ensure(
        points.length <= 1 &&
          chosen.length <= 1 &&
          !(points.length && chosen.length) &&
          (!area || points.length || t),
        'Wskaż jeden środek efektu.',
      );
      ensure(
        feetDistance(a, pos, g) <=
          (k === 'pacify' ? x.range : Math.min(x.range, craft ? 30 : calm ? 60 : 90)) + 0.01 &&
          !crossesWall(s, a, pos),
        'Punkt poza zasięgiem lub za ścianą.',
      );
    }
    if (craft) {
      const fire = combat.zones.find(
        (z) => z.spellId === 'small-fire' && z.area.x === pos.x && z.area.y === pos.y,
      );
      if (choice === 'snuff') ensure(fire, 'Na tym polu nie ma małego ogniska.');
      if (choice === 'craft')
        ensure(
          !fire &&
            (!weatherRules(combat.currentWeather).extinguish || sheltered(combat, g, pos)) &&
            !combat.zones.some(
              (z) => z.spellId === 'terrain-water' && areaContains(z.area, pos, g),
            ),
          'Ognisko wymaga suchego wolnego pola.',
        );
      pay('');
      if (fire && choice === 'snuff') combat.zones = combat.zones.filter((z) => z !== fire);
      else if (choice !== 'snuff') {
        const mark =
          choice === 'craft'
            ? 'Ognisko'
            : choice === 'forecast'
              ? 'Prognoza · ' + (combat.weather ?? 'bezchmurnie')
              : label;
        combat.zones.push({
          id: randomUUID(),
          actorId: id,
          spellId: choice === 'craft' ? 'small-fire' : 'nature-sign',
          label: mark,
          expiresRound: choice === 'craft' ? null : combat.round + 1,
          area: { x: pos.x, y: pos.y, shape: 'circle', sizeFeet: 5, widthFeet: 5, angle: 0 },
        });
        combatLog(s, mark, [id]);
      }
      return;
    }
    if (choice === 'trace') ensure(chosen.every((v) => domainDistance(s, id, v.id) <= 30.01));
    const patch: Area | null = area
      ? {
          x: pos.x,
          y: pos.y,
          shape: calm ? 'circle' : 'cube',
          sizeFeet: 20,
          widthFeet: 20,
          angle: 0,
        }
      : null;
    pay(
      k === 'pacify'
        ? x.pool
        : calm
          ? 'calm'
          : ['roots', 'dispelEvil'].includes(choice)
            ? choice
            : '',
    );
    const cid = randomUUID(),
      rounds =
        k === 'pacify'
          ? (x.rounds ?? 10)
          : choice === 'trace'
            ? 600
            : choice === 'sense'
              ? 100
              : 10;
    endConcentration(s, id);
    c.concentration = label;
    const targets = patch
      ? s.characters.filter(
          (v) =>
            !v.plane &&
            v.creatureType !== 'object' &&
            s.scene.tokens.some(
              (b) =>
                b.id === v.id &&
                areaContains(patch, b, g) &&
                !crossesWall(s, pos, b) &&
                (calm || (!b.flying && !b.altitude)),
            ),
        )
      : choice === 'trace'
        ? [...new Set([c, ...chosen])]
        : [c];
    combat.concentrations.push({
      id: cid,
      actorId: id,
      label,
      spellId: choice,
      targetIds: targets.map((v) => v.id),
      area: patch,
      expiresRound: combat.round + rounds,
      durationText: rounds + ' rund',
      tags: choice === 'roots' ? ['wood-magic', 'difficult-terrain'] : ['wood-magic'],
    });
    for (const v of targets) {
      const towards =
        choice === 'peace'
          ? (protectedIds.length ? protectedIds : [id]).filter((pid) =>
              s.characters.some((o) => o.id === pid && !friends(s, v, o)),
            )
          : [];
      if (choice === 'peace' && !towards.length) continue;
      if (calm && (v.creatureType !== 'humanoid' || save(v, 'cha'))) continue;
      if (choice === 'roots' && save(v, 'str')) continue;
      if (choice === 'calm')
        for (const e of combat.effects)
          if (e.actorId === v.id && ['frightened', 'charmed'].includes(e.condition))
            e.tags.push('calmed:' + cid);
      const tag =
        choice === 'trace'
          ? 'pass-without-trace'
          : choice === 'dispelEvil'
            ? 'dispel-ward'
            : choice;
      addCondition(
        s,
        v.id,
        choice === 'roots' ? 'restrained' : 'itemEffect',
        label,
        id,
        cid,
        rounds,
        null,
        dc,
        'end',
        [tag, 'spell-effect', ...towards.map((pid) => 'toward:' + pid)],
      );
    }
    if (choice === 'sense') reportPresence(s, c);
    return;
  }
  throw new RuleError('Nieznana moc.');
}
function reportPresence(s: Campaign, c: Character) {
  const id = c.id;
  combatLog(
    s,
    'Wykryte typy · ' +
      ([
        ...new Set(
          nearby(s, c, 30)
            .filter(
              (v) =>
                !domainPower(v, 'telepathicVeil') &&
                ['aberration', 'celestial', 'elemental', 'fey', 'fiend', 'undead'].includes(
                  v.creatureType,
                ),
            )
            .map((v) => v.creatureType),
        ),
      ].join(', ') || '—'),
    [id],
  );
}
export function spread(s: Campaign) {
  if (!s.combat.effects.some((e) => e.tags.includes('stench') || e.tags.includes('stench-aura')))
    return;
  s.combat.effects = s.combat.effects.filter(
    (e) =>
      !e.tags.includes('stench-aura') ||
      s.combat.effects.some(
        (z) =>
          z.actorId === e.sourceId &&
          z.tags.includes('stench') &&
          domainDistance(s, z.actorId, e.actorId) <= 5.01,
      ),
  );
  for (const e of [...s.combat.effects])
    if (e.tags.includes('stench')) {
      const v = s.characters.find((v) => v.id === e.actorId);
      if (!v) continue;
      for (const t of nearby(s, v, 5))
        if (!s.combat.effects.some((y) => y.actorId === t.id && y.condition === 'poisoned'))
          addCondition(s, t.id, 'poisoned', 'Odór w pobliżu', v.id, null, 0, null, 10, 'end', [
            'stench-aura',
          ]);
    }
}

export function creatureStart(s: Campaign, c: Character, d20: () => number, die: Die) {
  if (s.combat.concentrations.some((e) => e.actorId === c.id && e.spellId === 'sense'))
    reportPresence(s, c);
  for (const v of s.characters) delete v.turnUses.fireEntry;
  delete c.turnUses.legendWindow;
  const p = c.resources.find((r) => r.id === 'legendary');
  if (p) p.remaining = p.max;
  if (c.turnUses.engulf && (!domainPower(c, 'engulf') || die(6) >= 4)) delete c.turnUses.engulf;
  const x = domainPower(c, 'engulf');
  for (const e of [...s.combat.effects]) {
    if (e.sourceId !== c.id || !e.tags.includes('whelm') || e.condition !== 'restrained') continue;
    const v = s.characters.find((v) => v.id === e.actorId);
    if (!x || !v || !c.hp.current || domainDistance(s, c.id, v.id) > x.range + 0.01) {
      clear(s, e.actorId, 'whelm');
      continue;
    }
    receiveDamage(
      s,
      v,
      Array.from({ length: x.count ?? 2 }, () => die(x.sides ?? 8)).reduce((n, m) => n + m, 4),
      d20,
      'bludgeoning',
    );
  }
  spread(s);
}
export function creatureEnd(s: Campaign, c: Character, d20: () => number, die: Die) {
  delete c.turnUses.legendWindow;
  if (c.turnUses.frozen === 'next') delete c.turnUses.frozen;
  else if (c.turnUses.frozen) c.turnUses.frozen = 'next';
  const has = (tag: string) =>
    s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes(tag));
  if (has('acid-touch')) {
    if (d20() + saveBonus(c, 'con') >= 10) clear(s, c.id, 'acid-touch');
    else receiveDamage(s, c, die(4), d20, 'acid');
  }
  if (has('overturned') && d20() + saveBonus(c, 'dex') >= 10) {
    clear(s, c.id, 'overturned');
    s.combat.effects = s.combat.effects.filter(
      (e) => e.actorId !== c.id || e.condition !== 'prone',
    );
  }
}
export function creatureHit(s: Campaign, c: Character, v: Character, d20: () => number, die: Die) {
  if (
    v.hp.current &&
    domainPower(c, 'acidTouch') &&
    !s.combat.effects.some((e) => e.actorId === v.id && e.tags.includes('acid-touch'))
  )
    addCondition(s, v.id, 'itemEffect', 'Żrące macki · KON 10', c.id, null, 0, null, 10, 'end', [
      'acid-touch',
    ]);
  if (c.hp.current && domainPower(v, 'burnBody') && domainDistance(s, c.id, v.id) <= 5.01)
    receiveDamage(s, c, die(10), d20, 'fire');
}
export function creatureMove(
  s: Campaign,
  c: Character,
  from: Point,
  to: Point,
  die: Die,
  airborne = false,
) {
  const g = s.scene.grid.size,
    dx = to.x - from.x,
    dy = to.y - from.y;
  if (!dx && !dy) return;
  for (const t of s.scene.tokens) {
    if (
      !s.combat.effects.some(
        (e) =>
          e.actorId === t.id &&
          e.sourceId === c.id &&
          e.condition === 'restrained' &&
          e.tags.includes('whelm'),
      )
    )
      continue;
    const p = snapPosition({ x: t.x + dx, y: t.y + dy }, s.scene);
    if (crossesWall(s, t, p)) throw new RuleError('Ściana blokuje pochłoniętą istotę.');
    Object.assign(t, p, { revision: t.revision + 1 });
  }
  if (!domainPower(c, 'burnBody')) return;
  if (!s.combat.active) delete c.turnUses.fireEntry;
  const wet = airborne
    ? 0
    : c.terrain?.surface === 'water'
      ? (Math.hypot(dx, dy) * 5) / g
      : movementTrace(s.scene, s.combat, from, to).waterFeet;
  if (wet > 0) {
    const distance = Number(c.turnUses.waterFeet ?? 0) + wet;
    c.turnUses.waterFeet = String(distance % 5);
    if (distance >= 5) receiveDamage(s, c, Math.floor(distance / 5), () => die(20), 'cold');
  }
  if (!domainPower(c, 'burnBody') || !c.hp.current) return;
  const source = s.scene.tokens.find((t) => t.id === c.id);
  const touched = new Set(c.turnUses.fireEntry?.split(',') ?? []);
  for (const t of s.scene.tokens) {
    if (
      Math.abs((source?.altitude ?? 0) - (t.altitude ?? 0)) >= 5 ||
      t.id === c.id ||
      touched.has(t.id) ||
      Math.hypot(t.x - from.x, t.y - from.y) < g / 2
    )
      continue;
    const f = Math.max(
      0,
      Math.min(1, ((t.x - from.x) * dx + (t.y - from.y) * dy) / (dx * dx + dy * dy)),
    );
    if (Math.hypot(t.x - from.x - f * dx, t.y - from.y - f * dy) >= g / 2) continue;
    const v = s.characters.find((v) => v.id === t.id);
    if (!v || v.plane || !v.hp.current || v.creatureType === 'object') continue;
    touched.add(t.id);
    receiveDamage(s, v, die(10), () => die(20), 'fire');
    if (
      v.hp.current &&
      !s.combat.effects.some((e) => e.actorId === v.id && e.condition === 'burning')
    )
      addCondition(s, v.id, 'burning', 'Ognista postać', c.id, null, 0, null, 10, 'end', [
        'item-fire',
        'element-fire',
      ]);
  }
  c.turnUses.fireEntry = [...touched].join(',');
}
