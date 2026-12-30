import { push } from './martial-rules.js';
import { snapPosition } from '../shared/model.js';
import { evaluateLogic, scaledStep } from '../shared/spell-logic.js';
import { hasEffect } from '../shared/effects.js';
import { characterTags } from '../shared/character-extras.js';
import { magicalSaveAdvantage } from '../shared/character-extras.js';
import { conditionNames } from '../shared/combat.js';
import { randomInt, randomUUID } from 'node:crypto';
import type { Campaign, ChatEntry } from '../shared/model.js';
import { areaContains, type Area, type SpellStep } from '../shared/combat.js';
import { saveBonus, type Character } from '../shared/characters.js';
import {
  endConcentration,
  spendDeathWard,
  addCondition,
  combatLog,
  receiveDamage,
  receiveHealing,
} from './combat-rules.js';
import { friends } from './attitudes.js';

type Die = (n: number) => number;
const roll: Die = (n) => randomInt(1, n + 1);
type Source = {
  source: string;
  label: string;
  steps: SpellStep[];
  dc: number;
  concentration?: string | null;
};
export function matches(s: Campaign, c: Character, v: Character, relation?: SpellStep['relation']) {
  return relation === 'self'
    ? c.id === v.id
    : relation === 'ally'
      ? friends(s, c, v)
      : relation === 'enemy'
        ? !friends(s, c, v)
        : true;
}
function watch(s: Campaign, v: Character, p: Source, parent: string, anchor: string) {
  if (!p.steps.some((x) => x.parent === parent)) return;
  (s.combat.followups ??= []).push({
    anchor,
    target: v.id,
    parent,
    source: p.source,
    steps: p.steps,
    label: p.label,
    dc: p.dc,
  });
}
function run(s: Campaign, p: Source, v: Character, r: SpellStep, die: Die) {
  const caster = s.characters.find((x) => x.id === p.source);
  if (
    !caster ||
    v.plane ||
    v.lifeState === 'dead' ||
    v.creatureType === 'object' ||
    !matches(s, caster, v, r.relation)
  )
    return;
  if (p.concentration && !s.combat.concentrations.some((k) => k.id === p.concentration)) return;
  const tags = p.concentration
    ? s.combat.concentrations.find((k) => k.id === p.concentration)?.tags
    : undefined;
  const bind =
    r.kind === 'condition' && r.condition === 'restrained' && tags?.includes('zone-bind');
  if (
    bind &&
    s.combat.effects.some(
      (e) =>
        e.actorId === v.id && e.concentrationId === p.concentration && e.tags.includes('zone-bind'),
    )
  )
    return;
  if (
    r.logic &&
    !evaluateLogic(r.logic, (t) => {
      const who = t.subject === 'target' ? v : caster;
      switch (t.field) {
        case 'condition':
          return hasEffect(s.combat, who.id, t.value, who);
        case 'tag':
          return characterTags(who).includes(t.value.toLowerCase());
        case 'hpValue':
          return (who.wildShape?.hp ?? who.hp.current) <= t.value;
        case 'hp':
          return (
            100 * (who.wildShape?.hp ?? who.hp.current) <=
            t.value * (who.wildShape?.maxHP ?? who.hp.max)
          );
        case 'concentration':
          return s.combat.concentrations.some((k) => k.actorId === who.id);
        case 'airborne':
          return s.scene.tokens.some((x) => x.id === who.id && (x.altitude ?? 0) > 0);
        case 'self':
          return caster.id === who.id;
        case 'ally':
          return friends(s, caster, who);
      }
    })
  )
    return;
  r = scaledStep(r);
  const label = p.label.slice(0, 68) + ' · ' + r.id;
  let success = false;
  if (r.save !== 'none') {
    const first = die(20),
      adv = !!magicalSaveAdvantage(v, r.save, true),
      dis = Number(v.domainTargets.fatigue) >= 3;
    const result =
      (adv === dis ? first : adv ? Math.max(first, die(20)) : Math.min(first, die(20))) +
      saveBonus(v, r.save);
    success = result >= p.dc;
    combatLog(
      s,
      label + ' · ' + v.name + ' · ' + r.save.toUpperCase() + ' ' + result + ' / ST ' + p.dc,
      [p.source, v.id],
    );
    if (success && !(r.kind === 'damage' && r.half)) return;
  }
  if (r.kind === 'stabilize') {
    if (!v.hp.current && !['undead', 'construct'].includes(v.creatureType)) {
      v.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: '' };
      v.revision++;
      combatLog(s, v.name + ' · stabilizacja', [v.id]);
    }
    return;
  }
  if (r.kind === 'kill') {
    if (spendDeathWard(s, v)) return;
    v.hp.current = 0;
    v.lifeState = 'dead';
    v.revision++;
    endConcentration(s, v.id, 'śmierć');
    s.combat.effects = s.combat.effects.filter((e) => e.actorId !== v.id);
    combatLog(s, v.name + ' · natychmiastowa śmierć', [v.id]);
    return;
  }
  if (r.kind === 'move') {
    if (
      v.id === caster.id ||
      !r.distance ||
      !v.hp.current ||
      (r.onlyLargeOrSmaller && ['huge', 'gargantuan'].includes(v.size)) ||
      !s.scene.tokens.some((t) => t.id === v.id) ||
      !s.scene.tokens.some((t) => t.id === caster.id)
    )
      return;
    push(s, caster, v, r.distance);
    combatLog(
      s,
      label +
        ' · ' +
        v.name +
        (r.distance > 0 ? ' · odepchnięcie' : ' · przyciągnięcie') +
        ' do ' +
        Math.abs(r.distance) +
        ' stóp',
      [caster.id, v.id],
    );
    return;
  }
  if (r.kind === 'cleanse') {
    const effect = s.combat.effects.find((e) => e.actorId === v.id && e.condition === r.condition);
    if (effect) {
      s.combat.effects = s.combat.effects.filter((e) => e.id !== effect.id);
      combatLog(s, label + ' · ' + v.name + ' · usunięto ' + conditionNames[r.condition], [
        caster.id,
        v.id,
      ]);
      finishSteps(s, die);
    }
    return;
  }
  if (r.kind === 'condition') {
    const marker = 'step-' + randomUUID();
    if (
      addCondition(
        s,
        v.id,
        r.condition,
        label,
        p.source,
        p.concentration ?? null,
        r.untilSaved && r.repeat && r.repeat !== 'none' ? 0 : r.rounds,
        r.repeat && r.repeat !== 'none' ? r.repeat : null,
        p.dc,
        'end',
        [
          'spell-effect',
          marker,
          ...(bind ? ['zone-bind', 'roots', ...(tags?.includes('web') ? ['web'] : [])] : []),
          ...(r.condition === 'restrained' && tags?.includes('escape-strength') ? ['roots'] : []),
          ...(r.condition === 'guided' ? ['guiding-bolt'] : []),
          ...(r.condition === 'unconscious' ? ['magical-sleep'] : []),
        ],
      )
    ) {
      const effect = s.combat.effects.find((e) => e.tags.includes(marker));
      if (effect) watch(s, v, p, r.id, effect.id);
      combatLog(s, label + ' → ' + v.name + ' · ' + conditionNames[r.condition], [p.source, v.id]);
    }
    return;
  }
  const dice = Array.from({ length: r.count }, () => die(Number(r.sides)));
  const n = Math.max(
    0,
    Math.floor((r.bonus + dice.reduce((a, b) => a + b, 0)) / (success ? 2 : 1)),
  );
  combatLog(
    s,
    label +
      ' → ' +
      v.name +
      ' · ' +
      n +
      ' ' +
      (r.kind === 'heal' ? 'leczenia' : r.kind === 'temp' ? 'tymczasowych PŻ' : r.damage),
    [p.source, v.id],
    { label, mode: 'normal', dice, bonus: r.bonus, result: n },
  );
  if (r.kind === 'temp') {
    if (n > v.hp.temp) {
      const marker = 'temp-' + randomUUID();
      if (
        addCondition(
          s,
          v.id,
          'itemEffect',
          label,
          p.source,
          p.concentration ?? null,
          r.rounds,
          null,
          p.dc,
          'end',
          ['spell-effect', 'spell-temp', marker],
        )
      ) {
        const owner = s.combat.effects.find((e) => e.tags.includes(marker));
        if (!owner) return;
        const old = v.hp.tempSource;
        v.hp.temp = n;
        v.hp.tempSource = owner.id;
        v.revision++;
        if (old)
          s.combat.effects = s.combat.effects.filter(
            (e) => e.id !== old || !e.tags.includes('spell-temp'),
          );
      }
    }
    return;
  }
  if (r.kind === 'damage' && r.damage === 'fire' && n > 0) {
    const point = s.scene.tokens.find((x) => x.id === v.id);
    if (point) igniteAt(s, point);
  }
  if (r.kind === 'heal') receiveHealing(s, v, n);
  else receiveDamage(s, v, n, () => die(20), r.damage, false, true, false, true);
}
export function finishSteps(s: Campaign, die: Die = roll) {
  const pending = s.combat.followups;
  if (!pending?.length) return;
  const done = pending.filter((w) => !s.combat.effects.some((e) => e.id === w.anchor));
  if (!done.length) return;
  s.combat.followups = pending.filter((w) => !done.includes(w));
  for (const w of done) {
    const v = s.characters.find((x) => x.id === w.target);
    if (v)
      for (const r of w.steps)
        if (r.parent === w.parent && r.when === 'after') run(s, w, v, r, die);
  }
}
export function onApplied(
  s: Campaign,
  a: NonNullable<ChatEntry['action']>,
  v: Character,
  success: boolean | null,
  anchor: string | undefined,
  die: Die,
) {
  if (!a.steps?.length || a.cancelled || a.outcome === 'miss') return;
  const p = {
    steps: a.steps,
    source: a.characterId,
    concentration: a.concentrationId,
    dc: a.dc ?? 10,
    label: a.label,
  };
  if (anchor) watch(s, v, p, 'state', anchor);
  for (const r of p.steps)
    if (
      r.when === 'applied' ||
      (r.when === 'hit' &&
        (a.outcome === 'hit' || (a.outcome === undefined && a.resolution === 'attack'))) ||
      (r.when === 'failed' && success === false) ||
      (r.when === 'passed' && success === true)
    )
      run(s, p, v, r, die);
}
type Point = { x: number; y: number; altitude?: number };
function enters(a: Area, from: Point, to: Point, size: number) {
  if (areaContains(a, from, size)) return false;
  to = { ...to, altitude: to.altitude ?? from.altitude };
  if (areaContains(a, to, size)) return true;
  const n = Math.ceil(
    (Math.hypot(to.x - from.x, to.y - from.y) / size) * Math.max(4, 10 / a.widthFeet),
  );
  for (let i = 1; i < n; i++) {
    const f = i / n;
    if (
      areaContains(
        a,
        {
          x: from.x + (to.x - from.x) * f,
          y: from.y + (to.y - from.y) * f,
          altitude:
            (from.altitude ?? 0) + ((to.altitude ?? from.altitude ?? 0) - (from.altitude ?? 0)) * f,
        },
        size,
      )
    )
      return true;
  }
  return false;
}
type Zone = Campaign['combat']['concentrations'][number];
function cell(s: Campaign, p: Point) {
  const { size, offsetX, offsetY } = s.scene.grid;
  return {
    x: offsetX + (Math.floor((p.x - offsetX) / size) + 0.5) * size,
    y: offsetY + (Math.floor((p.y - offsetY) / size) + 0.5) * size,
    altitude: Math.floor((p.altitude ?? 0) / 5) * 5,
  };
}
function burnAt(s: Campaign, k: Zone, p: Point) {
  const q = cell(s, p);
  return k.burns?.find(
    (b) =>
      b.x === q.x &&
      b.y === q.y &&
      (b.altitude ?? 0) <= q.altitude &&
      q.altitude <= (b.top ?? b.altitude ?? 0),
  );
}
// A single drag cannot skip the saving throw by crossing the entire binding area.
export function bindingEntry(s: Campaign, v: Character, from: Point, to: Point) {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / s.scene.grid.size);
  if (n <= 1) return;
  const zones = s.combat.concentrations.filter((k) => {
    if (
      !k.area ||
      !k.tags?.includes('zone-bind') ||
      !k.steps?.some((r) => r.when === 'enter' && r.condition === 'restrained')
    )
      return false;
    const source = s.characters.find((x) => x.id === k.actorId);
    return (
      source &&
      matches(s, source, v, k.relation) &&
      (!areaContains(k.area, from, s.scene.grid.size) || burnAt(s, k, from)?.until === null)
    );
  });
  if (!zones.length) return;
  for (let i = 1; i < n; i++) {
    const p = snapPosition(
      { x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n },
      s.scene,
      s.scene.tokens.find((t) => t.id === v.id)?.footprint,
    );
    if (
      zones.some(
        (k) =>
          k.area &&
          areaContains(k.area, { ...p, altitude: from.altitude }, s.scene.grid.size) &&
          burnAt(s, k, p)?.until !== null,
      )
    )
      return p;
  }
}
export function burnableAt(s: Campaign, p: Point) {
  return s.combat.concentrations.some(
    (k) =>
      k.tags?.includes('flammable') &&
      k.area &&
      areaContains(k.area, p, s.scene.grid.size) &&
      !burnAt(s, k, p),
  );
}
export function igniteArea(s: Campaign, area: Area) {
  if (area.shape === 'cube' && area.sizeFeet === 5) {
    igniteAt(s, area);
    return;
  }
  const size = s.scene.grid.size;
  for (const k of s.combat.concentrations) {
    const zone = k.area;
    if (!zone || !k.tags?.includes('flammable')) continue;
    const center = cell(s, zone),
      radius = Math.ceil((zone.sizeFeet + zone.widthFeet) / 5);
    const existing = new Map<string, NonNullable<Zone['burns']>>();
    for (const b of k.burns ?? []) {
      const key = b.x + '/' + b.y;
      const column = existing.get(key) ?? [];
      column.push(b);
      existing.set(key, column);
    }
    const height = Math.ceil(
      (zone.heightFeet ?? (zone.shape === 'cube' ? zone.sizeFeet / 2 : zone.sizeFeet)) / 5,
    );
    let added = 0;
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const x = center.x + i * size,
          y = center.y + j * size;
        if (x < 0 || y < 0 || x > s.scene.width || y > s.scene.height) continue;
        const column = existing.get(x + '/' + y);
        let last: NonNullable<Zone['burns']>[number] | undefined;
        for (let h = 0; h < height; h++) {
          const p = { x, y, altitude: center.altitude + h * 5 };
          if (
            !areaContains(zone, p, size) ||
            !areaContains(area, p, size) ||
            column?.some(
              (b) => (b.altitude ?? 0) <= p.altitude && p.altitude <= (b.top ?? b.altitude ?? 0),
            )
          )
            continue;
          if (last && (last.top ?? last.altitude ?? 0) + 5 === p.altitude) last.top = p.altitude;
          else {
            last = { ...p, until: s.combat.round + 1, actor: s.combat.currentId ?? k.actorId };
            (k.burns ??= []).push(last);
          }
          added++;
        }
      }
    if (added) combatLog(s, k.label + ' · zapalone pola: ' + added, [k.actorId]);
  }
}
export function igniteAt(s: Campaign, p: Point) {
  for (const k of s.combat.concentrations) {
    if (
      !k.tags?.includes('flammable') ||
      !k.area ||
      !areaContains(k.area, p, s.scene.grid.size) ||
      burnAt(s, k, p)
    )
      continue;
    (k.burns ??= []).push({
      ...cell(s, p),
      until: s.combat.round + 1,
      actor: s.combat.currentId ?? k.actorId,
    });
    combatLog(s, k.label + ' · płonie pole 5 stóp.', [k.actorId]);
  }
}
function expireBurns(s: Campaign, k: Zone, id: string) {
  let expired = false;
  for (const b of k.burns ?? []) {
    if (
      b.until === null ||
      b.until > s.combat.round ||
      (b.actor !== id && s.combat.actors.some((a) => a.id === b.actor))
    )
      continue;
    b.until = null;
    expired = true;
  }
  if (expired) {
    s.combat.effects = s.combat.effects.filter((e) => {
      if (e.concentrationId !== k.id || !e.tags.includes('zone-bind')) return true;
      const p = s.scene.tokens.find((t) => t.id === e.actorId);
      return !p || burnAt(s, k, p)?.until !== null;
    });
  }
}
export function pulseSteps(
  s: Campaign,
  v: Character,
  when: 'start' | 'end' | 'enter',
  die: Die = roll,
  move?: { from: Point; to: Point },
) {
  const independent = s.combat.zones
    .filter((z) => z.steps?.length)
    .map((z) => ({ ...z, targetIds: [] }));
  const sources: Campaign['combat']['concentrations'] = [
    ...s.combat.concentrations,
    ...independent,
  ];
  for (const k of sources) {
    if (when === 'start' && k.burns?.length) expireBurns(s, k, v.id);
    const pos = move?.to ?? s.scene.tokens.find((x) => x.id === v.id);
    const fire = pos && burnAt(s, k, pos);
    if (fire?.until === null) {
      if (move)
        s.combat.effects = s.combat.effects.filter(
          (e) =>
            !(e.actorId === v.id && e.concentrationId === k.id && e.tags.includes('zone-bind')),
        );
      continue;
    }
    if (fire && when === 'start') {
      const n = die(4) + die(4);
      combatLog(s, k.label + ' · płonące pole → ' + v.name + ' · ' + n + ' ognia', [
        v.id,
        k.actorId,
      ]);
      receiveDamage(s, v, n, () => die(20), 'fire', false, true, false, true);
    }
    if (move && k.tags?.includes('zone-bind') && k.area) {
      if (
        !areaContains(
          k.area,
          { ...move.to, altitude: move.to.altitude ?? move.from.altitude },
          s.scene.grid.size,
        )
      ) {
        s.combat.effects = s.combat.effects.filter(
          (e) =>
            !(e.actorId === v.id && e.concentrationId === k.id && e.tags.includes('zone-bind')),
        );
        continue;
      }
      if (s.combat.active && s.combat.currentId !== v.id) continue;
    }
    if (!k.steps?.some((r) => r.when === when)) continue;
    const caster = s.characters.find((x) => x.id === k.actorId),
      token = s.scene.tokens.find((t) => t.id === v.id);
    if (!caster || !token || !matches(s, caster, v, k.relation)) continue;
    if (
      k.area
        ? move
          ? burnAt(s, k, move.from)?.until !== null &&
            !enters(k.area, move.from, move.to, s.scene.grid.size)
          : !areaContains(k.area, token, s.scene.grid.size)
        : !k.targetIds.includes(v.id)
    )
      continue;
    for (const r of k.steps)
      if (r.when === when) {
        const key = 'zone-' + k.id + '-' + r.id;
        if (move && s.combat.active && !k.tags?.includes('zone-bind')) {
          if (v.turnUses[key]) continue;
          v.turnUses[key] = 'yes';
        }
        run(
          s,
          {
            steps: k.steps,
            source: k.actorId,
            label: k.label,
            dc: k.spellDC ?? 10,
            concentration: s.combat.zones.some((z) => z.id === k.id) ? undefined : k.id,
          },
          v,
          r,
          die,
        );
      }
  }
}
