import type { InventoryItem } from './character-extras.js';
import type { DiceSpec, Weapon } from './characters.js';
import { bladeTags, blockTags } from './item-blocks.js';
import { readPowers, writePowers, type PowerDraft } from './forge-powers.js';

type PartKey =
  | 'ward'
  | 'reservoir'
  | 'travel'
  | 'arsenal'
  | 'consumable'
  | 'armorProfile'
  | 'ammo'
  | 'spellStoring'
  | 'componentKey'
  | 'transformation'
  | 'calling'
  | 'curse'
  | 'impact'
  | 'reflectPercent'
  | 'requiresAttunement';
type Block =
  | { [K in PartKey]: { kind: K; value: NonNullable<InventoryItem[K]> } }[PartKey]
  | { kind: 'bonus'; value: InventoryItem['bonuses'][number] }
  | { kind: 'feature'; value: InventoryItem['features'][number] }
  | { kind: 'power'; value: PowerDraft }
  | { kind: 'hit'; value: NonNullable<InventoryItem['hitRules']>[number] }
  | { kind: 'die'; value: DiceSpec }
  | { kind: 'enhance'; value: number };

export function weaponDice(w: Weapon) {
  return [w.damage, ...(w.extraDamage ? [w.extraDamage] : []), ...(w.additionalDamage ?? [])];
}
export function unpackItem(i: InventoryItem, w?: Weapon) {
  const blocks: Block[] = [];
  if (w) {
    for (const d of weaponDice(w)) blocks.push({ kind: 'die', value: d });
    blocks.push({ kind: 'enhance', value: w.attackBonus });
  }
  for (const kind of [
    'ward',
    'reservoir',
    'travel',
    'arsenal',
    'consumable',
    'armorProfile',
    'ammo',
    'spellStoring',
    'componentKey',
    'transformation',
    'calling',
    'curse',
    'impact',
    'reflectPercent',
    'requiresAttunement',
  ] as const) {
    const value = i[kind];
    if (value) blocks.push({ kind, value } as Block);
  }
  for (const value of i.bonuses) blocks.push({ kind: 'bonus', value });
  for (const value of i.features) blocks.push({ kind: 'feature', value });
  for (const value of i.hitRules ?? []) blocks.push({ kind: 'hit', value });
  for (const value of readPowers(i)) blocks.push({ kind: 'power', value });
  return blocks;
}
export function assembleItem(base: InventoryItem, source: Weapon | undefined, blocks: Block[]) {
  const item: InventoryItem = {
    ...base,
    bonuses: [],
    features: [],
    ward: undefined,
    protection: undefined,
    travel: undefined,
    journey: undefined,
    reservoir: undefined,
    waterPints: undefined,
    arsenal: undefined,
    consumable: undefined,
    armorProfile: undefined,
    ammo: undefined,
    spellStoring: undefined,
    componentKey: '',
    transformation: undefined,
    calling: undefined,
    curse: undefined,
    impact: undefined,
    reflectPercent: undefined,
    requiresAttunement: false,
    hitRules: [],
    ...writePowers([]),
  };
  const powers: PowerDraft[] = [],
    dice: DiceSpec[] = [];
  let enhance = 0;
  for (const block of blocks) {
    switch (block.kind) {
      case 'feature':
        item.features.push(block.value);
        break;
      case 'bonus':
        item.bonuses.push(block.value);
        break;
      case 'power':
        powers.push(block.value);
        break;
      case 'hit':
        item.hitRules!.push(block.value);
        break;
      case 'die':
        dice.push(block.value);
        break;
      case 'enhance':
        enhance = block.value;
        break;
      default:
        Object.assign(item, { [block.kind]: block.value });
    }
  }
  if (powers.length) Object.assign(item, writePowers(powers));
  else if (base.forge && !base.grantedSpell) item.forge = base.forge;
  const weapon =
    source && dice.length
      ? {
          ...source,
          attackBonus: enhance,
          damage: dice[0],
          extraDamage: dice[1],
          additionalDamage: dice.slice(2),
        }
      : undefined;
  if (weapon) weapon.tags = [...new Set([...bladeTags(weapon), ...(base.customTags ?? [])])];
  item.tags = [...new Set([...blockTags(item, weapon), ...(base.customTags ?? [])])];
  return { item, weapon };
}
