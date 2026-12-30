import type { InventoryItem } from './character-extras.js';
import { itemPowers, powerList, layHands } from './magic-items.js';
import type { Ability } from './characters.js';

export const events = {
  short: 'Krótki odpoczynek',
  long: 'Długi odpoczynek',
  dawn: 'Świt',
  kill: 'Zabicie stwora',
  none: 'Ręcznie',
};
export type PowerDraft = {
  action?: NonNullable<InventoryItem['forge']>['action'];
  target?: NonNullable<InventoryItem['forge']>['target'];
  rounds?: number;
  areaFeet?: number;
  rangeFeet?: number;
  requiresFocus?: string;
  tool?: string;
  scroll?: boolean;
  maxLevel?: number;
  empty?: NonNullable<InventoryItem['charges']>['empty'];
  risk?: number;
  surge?: string;
  key: string;
  castLevel?: number;
  shared: boolean;
  parent?: number;
  max: number;
  restore: number;
  event: keyof typeof events;
  mode: Ability | 'caster' | 'fixed';
  dc: number;
  attack: number;
  slot: boolean;
  recovery: string;
  destroy: boolean;
  upcast: boolean;
  cost: number;
};
export function newPower(key = ''): PowerDraft {
  const max = key === layHands ? 5 : 1;
  return {
    key,
    shared: false,
    max,
    restore: max,
    event: 'dawn',
    mode: 'caster',
    dc: 15,
    attack: 7,
    slot: false,
    recovery: '',
    destroy: false,
    upcast: false,
    cost: 1,
  };
}
export function readPowers(item?: InventoryItem): PowerDraft[] {
  if (!item?.grantedSpell) return [];
  return itemPowers(item).map((i, n) => {
    const c = i.charges,
      f = i.forge;
    return {
      ...newPower(i.grantedSpell),
      shared: n > 0 && !item.extraPowers?.[n - 1]?.pool,
      parent:
        n > 0 && item.extraPowers?.[n - 1]?.poolKey
          ? item.extraPowers.findIndex((x) => x.key === item.extraPowers![n - 1].poolKey) + 1
          : undefined,
      max: c?.max ?? 1,
      restore: f?.restore ?? c?.max ?? 1,
      event: f?.onKill ? 'kill' : (c?.recharge ?? 'dawn'),
      mode: f?.ability ?? (i.spellDC != null ? 'fixed' : 'caster'),
      dc: i.spellDC ?? 15,
      attack: f?.attack ?? 7,
      action: f?.action,
      target: f?.target,
      rounds: f?.rounds,
      areaFeet: f?.areaFeet,
      rangeFeet: f?.rangeFeet,
      requiresFocus: f?.requiresFocus,
      tool: f?.tool,
      scroll: f?.scroll,
      maxLevel: f?.maxLevel,
      empty: c?.empty,
      surge: c?.surge,
      risk: c?.risk,
      castLevel: f?.castLevel,
      slot: f?.slot ?? false,
      recovery: c?.recovery ?? '',
      destroy: c?.destroyOnEmpty ?? false,
      upcast: i.chargeCasting?.upcast ?? false,
      cost: i.chargeCasting?.baseCost ?? 1,
    };
  });
}
export function writePowers(powers: PowerDraft[]): Partial<InventoryItem> {
  const [first, ...rest] = powers;
  if (!first)
    return {
      grantedSpell: '',
      extraPowers: undefined,
      forge: undefined,
      charges: null,
      chargeCasting: undefined,
      spellDC: null,
    };
  const pool = (p: PowerDraft) => ({
    max: p.max,
    remaining: p.max,
    recharge: p.event === 'kill' ? ('none' as const) : p.event,
    recovery: p.recovery,
    empty: p.empty,
    surge: p.surge,
    risk: p.risk,
    destroyOnEmpty: p.destroy,
  });
  function config(p: PowerDraft) {
    const spell = powerList.find((s) => s.id === p.key);
    return {
      action: p.action,
      target: p.target,
      rounds: p.rounds,
      areaFeet: p.areaFeet,
      rangeFeet: p.rangeFeet,
      requiresFocus: p.requiresFocus,
      tool: p.tool,
      scroll: p.scroll,
      maxLevel: p.maxLevel,
      castLevel:
        spell?.level && p.castLevel && p.castLevel > spell.level && !p.upcast
          ? p.castLevel
          : undefined,
      restore: p.restore,
      onKill: p.event === 'kill',
      attack: p.mode === 'fixed' ? p.attack : undefined,
      ability: p.mode === 'fixed' || p.mode === 'caster' ? undefined : p.mode,
      slot: !!spell?.level && p.slot,
    };
  }
  return {
    grantedSpell: first.key,
    charges: pool(first),
    chargeCasting: { baseCost: first.cost, upcast: first.upcast },
    forge: config(first),
    spellDC: first.mode === 'fixed' ? first.dc : null,
    extraPowers: rest.map((p) => ({
      key: p.key,
      pool: p.shared ? undefined : pool(p),
      casting: { baseCost: p.cost, upcast: p.upcast },
      poolKey: p.shared && p.parent ? powers[p.parent].key : undefined,
      config: config(p),
      dc: p.mode === 'fixed' ? p.dc : null,
    })),
  };
}

export const poolIndex = (ps: PowerDraft[], n: number) => (ps[n]?.shared ? (ps[n].parent ?? 0) : n);
// The first member stores each pool. Re-elect it when a member moves or is removed.
export function routePower(ps: PowerDraft[], from: number, to: number | 'remove' | 'own') {
  const groups = ps.map((_, n) => poolIndex(ps, n));
  const dest = to === 'own' ? -1 : to === 'remove' ? -2 : groups[to];
  const old = groups[from];
  groups[from] = dest;
  const members = ps.map((_, n) => n).filter((n) => groups[n] !== -2);
  return members.map((index, n) => {
    const group = groups[index],
      leader = members.findIndex((m) => groups[m] === group);
    const settings = ps[group === -1 ? old : group];
    const { max, restore, event, recovery, destroy, empty, surge, risk } = settings;
    return {
      ...ps[index],
      max,
      restore,
      event,
      recovery,
      destroy,
      empty,
      surge,
      risk,
      shared: n !== leader,
      parent: n === leader ? undefined : leader,
    };
  });
}
