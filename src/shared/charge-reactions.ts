import type { Feature, InventoryItem } from './character-extras.js';
import type { Character } from './characters.js';
import type { ChatEntry } from './model.js';
import { activeBenefitItems, ancestryKey } from './character-extras.js';
export function reactors(c: Character) {
  return activeBenefitItems(c).flatMap<{
    item: InventoryItem;
    pool: { remaining: number; max: number };
    absorption: Feature['absorption'];
    burst: Feature['burst'];
  }>((item) => {
    const traits = item.features.filter((f) => f.enabled && f.exceptRace !== ancestryKey(c));
    const burst = traits.find((f) => f.burst)?.burst,
      absorption = traits.find((f) => f.absorption)?.absorption;
    if (
      item.ward?.flags.includes('energy') &&
      item.protection?.initialized &&
      item.protection.total < item.ward.max
    )
      return [
        {
          item,
          pool: { remaining: item.protection.left, max: item.ward.max },
          burst: undefined,
          absorption: { rate: 1, overflow: 'reject' as const },
        },
      ];
    return item.charges && (burst || absorption)
      ? [{ item, pool: item.charges, burst, absorption }]
      : [];
  });
}
export function absorbOptions(c: Character, e: ChatEntry) {
  const a = e.action;
  if (
    !a?.singleTargetCast ||
    a.sourceType !== 'spell' ||
    a.characterId === c.id ||
    !a.reactionOpen ||
    a.cancelled ||
    !a.targets?.length ||
    a.targets.some((t) => t.id !== c.id || t.applied) ||
    c.plane ||
    !c.hp.current
  )
    return [];
  return reactors(c).flatMap(({ item, pool, absorption, burst }) => {
    if (!absorption) return [];
    const gain = absorption.rate * (a.slotLevel ?? 0),
      total = pool.remaining + gain,
      over = total > pool.max;
    if (item.ward?.flags.includes('energy') && (!gain || gain + item.protection!.total > pool.max))
      return [];
    if (over && (absorption.overflow === 'reject' || (absorption.overflow === 'burst' && !burst)))
      return [];
    return [{ item, pool, gain, total, explode: over && absorption.overflow === 'burst', burst }];
  });
}
export const planes = [
  'Astralny',
  'Eteryczny',
  'Ognia',
  'Wody',
  'Ziemi',
  'Powietrza',
  'Cieni',
  'Baśni',
];
