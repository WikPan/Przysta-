import type { z } from 'zod';
import type { Campaign, ChatEntry } from '../shared/model.js';
import { wardState, type wardChoice } from '../shared/ward.js';
import { guardOptions, wards, wardDistance } from '../shared/ward-rules.js';
import { modifier, type Character } from '../shared/characters.js';
import {
  abilityScore,
  characterTags,
  itemActive,
  type InventoryItem,
} from '../shared/character-extras.js';
import { feetDistance } from '../shared/combat.js';
import { rollExpression } from '../shared/dice.js';
import { consumeAction, combatLog } from './combat-rules.js';
import { RuleError } from './errors.js';
type Die = (n: number) => number;
const token = (s: Campaign, id: string) => s.scene.tokens.find((t) => t.id === id);
export function wardPool(i: InventoryItem) {
  return (i.protection ??= wardState.parse({
    left: i.ward!.flags.includes('energy') ? 0 : i.ward!.max,
  }));
}
export function wardDawn(c: Character, die: Die) {
  for (const i of c.inventory) {
    const p = i.ward,
      q = i.protection;
    if (!p || !q || !p.restore || !i.quantity || p.flags.includes('energy')) continue;
    const n = /^\d+$/.test(p.restore) ? Number(p.restore) : rollExpression(p.restore, die).result;
    q.left = Math.min(p.max, q.left + Math.max(0, n));
    c.revision++;
  }
}
export function wardTime(c: Character, n: number) {
  for (const i of c.inventory) {
    const q = i.protection;
    if (!q) continue;
    if (q.rounds) {
      q.rounds = Math.max(0, q.rounds - n);
      if (!q.rounds) delete q.point;
    }
    q.allocation = 0;
    q.used = q.hit = false;
    c.revision++;
  }
}
export function defendSword(c: Character, i: InventoryItem | undefined, n: number, turn: boolean) {
  if (!i?.ward?.flags.includes('transfer') || !itemActive(i)) {
    if (n) throw new RuleError('Wymagana aktywna premia broni.');
    return 0;
  }
  const q = wardPool(i);
  if (
    n &&
    (!turn ||
      q.used ||
      n > i.ward.bonus ||
      n > (c.weapons.find((w) => w.id === i.id)?.attackBonus ?? 0))
  )
    throw new RuleError('Premię przenosisz przy pierwszym ataku w swojej turze.');
  if (turn && !q.used) {
    q.allocation = n;
    q.used = true;
    c.revision++;
  }
  return q.allocation;
}
export function wardAction(s: Campaign, c: Character, a: z.infer<typeof wardChoice>, die: Die) {
  const i = c.inventory.find((i) => i.id === a.id && itemActive(i));
  if (!i?.ward) throw new RuleError('Wyposaż i dostrój przedmiot.');
  const p = i.ward,
    q = wardPool(i),
    t = token(s, c.id);
  let msg = '';
  const spend = () => {
    if (!p.max) return;
    if (!q.left) throw new RuleError('Brak ładunków.');
    q.left--;
    if (!q.left && p.flags.includes('break')) {
      i.quantity = 0;
      i.equipped = i.attuned = false;
    }
  };
  if (a.op === 'initialize') {
    if (!p.flags.includes('energy') || q.initialized) throw new RuleError('Energia już określona.');
    q.total = q.left = Math.min(p.max, p.initial ? die(p.initial) : 0);
    q.initialized = true;
    msg = 'energia ' + q.left;
  } else if (a.op === 'activate') {
    if (!t || !p.flags.some((f) => ['animate', 'impervious', 'aura'].includes(f)))
      throw new RuleError('Brak aktywacji.');
    const end = !!q.rounds;
    if (end && q.point && feetDistance(t, q.point, s.scene.grid.size) > 5.01)
      throw new RuleError('Podejdź do berła.');
    consumeAction(s, c, p.flags.includes('animate') ? 'bonus' : 'action');
    if (end) {
      q.rounds = 0;
      delete q.point;
      msg = 'koniec działania';
    } else {
      spend();
      q.rounds = p.rounds;
      if (p.flags.includes('aura')) q.point = { x: t.x, y: t.y, altitude: t.altitude };
      msg = 'aktywacja · ' + q.rounds + ' rund';
    }
  } else if (a.op === 'sense' || a.op === 'scan') {
    const scan = a.op === 'scan';
    if (
      !t ||
      (!scan && !p.flags.includes('sense')) ||
      (scan && (!p.flags.includes('reveal') || !q.point))
    )
      throw new RuleError('Brak aktywnego zmysłu.');
    if (scan && q.point && feetDistance(t, q.point, s.scene.grid.size) > p.radius + 0.01)
      throw new RuleError('Poza zasięgiem aury.');
    if (!scan) {
      consumeAction(s, c, 'action');
      spend();
    }
    const from = scan ? q.point! : t;
    const list = s.characters
      .flatMap((x) => {
        const pos = token(s, x.id);
        if (!pos || x.plane || x === c || x.lifeState === 'dead') return [];
        const tags = characterTags(x),
          matches =
            tags.includes(p.kind) &&
            (!p.variant ||
              p.variant
                .split(',')
                .some(
                  (k) =>
                    tags.includes(k.trim()) ||
                    tags.includes(p.kind + '-' + k.trim()) ||
                    x.ancestry.toLowerCase().includes(k.trim()),
                ));
        if (
          scan
            ? x.ownerId === c.ownerId ||
              (t.kind === 'hero' && pos.kind === 'hero') ||
              !s.combat.effects.some((e) => e.actorId === x.id && e.condition === 'invisible')
            : !matches
        )
          return [];
        const d = feetDistance(from, pos, s.scene.grid.size);
        if (d > (scan ? p.radius : p.miles * 5280)) return [];
        const dir = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][
          (8 + Math.round((Math.atan2(pos.y - from.y, pos.x - from.x) * 4) / Math.PI)) % 8
        ];
        return [{ d, text: Math.round(d) + ' stóp ' + dir }];
      })
      .sort((a, b) => a.d - b.d);
    msg =
      list
        .slice(0, scan ? 10 : 1)
        .map((x) => x.text)
        .join(', ') || 'brak celu na tej mapie';
  } else {
    const e = s.chat.find((x) => x.id === a.entry),
      act = e?.action;
    if (
      !e ||
      !act ||
      act.wardWindow !== a.op ||
      !act.waitingReactions ||
      !guardOptions(s, c, e, a.op).includes(i)
    )
      throw new RuleError('Okno reakcji zamknięte.');
    consumeAction(s, c, 'reaction');
    spend();
    if (a.op === 'intercept') {
      act.targets!.find((x) => !x.applied)!.id = c.id;
      act.redirected = true;
      msg = 'przejęcie ataku';
    } else if (a.op === 'snare') {
      const n = Math.max(0, die(+p.dice) + modifier(abilityScore(c, 'dex')));
      (act.reductions ??= {})[c.id] = (act.reductions?.[c.id] ?? 0) + n;
      msg = 'redukcja ' + n + (n >= (act.damageTotal ?? Infinity) ? ' · można złapać pocisk' : '');
    } else {
      const target = act.targets!.find((t) => t.id === c.id && !t.applied)!;
      const check = s.combat.checks.find((h) => h.id === target.checkId)!;
      check.success = true;
      msg = 'udana obrona · ' + check.label;
    }
    act.waitingReactions = false;
    act.reactionOpen = false;
    delete act.wardWindow;
  }
  c.revision++;
  s.combat.revision++;
  combatLog(s, c.name + ' · ' + i.name + ' · ' + msg + (i.quantity === 0 ? ' · zniszczono' : ''), [
    c.id,
  ]);
}

export function windowFor(
  s: Campaign,
  e: ChatEntry,
  k: 'intercept' | 'snare' | 'rescue',
  only?: Character,
) {
  const a = e.action!,
    key = k + ':' + (only?.id ?? '');
  if (
    a.wardAsked?.includes(key) ||
    !(only ? [only] : s.characters).some((c) => guardOptions(s, c, e, k).length)
  )
    return false;
  (a.wardAsked ??= []).push(key);
  a.wardWindow = k;
  a.waitingReactions = true;
  a.reactionOpen = false;
  return true;
}
export function forcedTarget(s: Campaign, a: NonNullable<ChatEntry['action']>) {
  const t = a.targets?.[0];
  if (!t || a.melee || a.sourceType !== 'weapon' || a.redirected) return;
  const holder = s.characters.find(
    (c) =>
      c.id !== a.characterId &&
      c.id !== t.id &&
      !c.plane &&
      wards(c, 'attract').some((i) => wardDistance(s, c.id, t.id) <= i.ward!.radius + 0.01),
  );
  if (holder) {
    t.id = holder.id;
    a.redirected = true;
    combatLog(s, holder.name + ' · przyciągnięcie pocisku', [holder.id, a.characterId]);
  }
}
