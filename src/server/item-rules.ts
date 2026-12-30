import { itemLit } from '../shared/item-light.js';
import { losePart } from './injuries.js';
import type { Campaign, ChatEntry } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { characterTags, itemActive } from '../shared/character-extras.js';
import { normalizeSpellTags } from '../shared/spell-tags.js';
import { damageNames } from '../shared/progression-schema.js';
import { itemUseKey } from '../shared/item-rules.js';
import { combatLog } from './combat-rules.js';

const matches = (needed: string[], tags: string[]) =>
  normalizeSpellTags(needed).every((t) => tags.includes(t));
/** Called only when the hit is applied (after reactions and optional DM review). */
export function applyItemRules(
  state: Campaign,
  action: NonNullable<ChatEntry['action']>,
  target: Character,
  die: (sides: number) => number,
  natural?: number,
) {
  if (
    action.resolution !== 'attack' ||
    action.effect !== 'damage' ||
    action.outcome === 'miss' ||
    !action.attackTags
  )
    return;
  const owner = state.characters.find((c) => c.id === action.characterId);
  if (!owner || owner.wildShape) return;
  const actor = state.combat.active
    ? state.combat.actors.find((a) => a.id === owner.id)
    : undefined;
  for (const item of owner.inventory) {
    if (!item.hitRules?.length || !itemActive(item)) continue;
    for (const rule of item.hitRules) {
      const key = itemUseKey(item.id, rule);
      if (
        !rule.enabled ||
        (rule.creaturesOnly && target.creatureType === 'object') ||
        (rule.whileLit &&
          (!itemLit(owner, item) || (item.category === 'weapon' && action.sourceId !== item.id))) ||
        (item.category === 'weapon' &&
          (item.forge || item.magicItemId) &&
          rule.trigger === 'weapon' &&
          item.id !== action.sourceId) ||
        rule.trigger !== action.sourceType ||
        (rule.natural20 && natural !== 20) ||
        (rule.natural20 && item.category === 'weapon' && action.sourceId !== item.id) ||
        (rule.criticalOnly && !action.critical) ||
        (rule.frequency === 'own' && (!actor || state.combat.currentId !== owner.id)) ||
        (rule.frequency !== 'always' && actor?.usedItemRules?.includes(key)) ||
        !matches(rule.attackTags, action.attackTags) ||
        (rule.ownerTags.length && !matches(rule.ownerTags, characterTags(owner))) ||
        (rule.targetTags.length && !matches(rule.targetTags, characterTags(target)))
      )
        continue;
      const damaging = rule.effect === 'damage',
        sides = Number(rule.sides),
        count = rule.count * (damaging && action.critical && !rule.natural20 ? 2 : 1);
      const dice = Array.from({ length: count }, () => die(sides)),
        result = dice.reduce((a, b) => a + b, rule.bonus);
      const label = item.name + ' · ' + (damaging ? damageNames[rule.type] : 'tymczasowe HP');
      if (damaging) {
        action.damageByType ??= [];
        action.damageByType.push({ type: rule.type, amount: result });
        action.damageTotal = (action.damageTotal ?? 0) + result;
      } else {
        if (result > owner.hp.temp) {
          delete owner.hp.tempSource;
          owner.hp.temp = result;
        }
        owner.revision++;
      }
      if (rule.severAt) {
        const check = die(20);
        combatLog(
          state,
          item.name + ' · odcięcie · 1d20 = ' + check + ' (próg ' + rule.severAt + ')',
          [owner.id, target.id],
        );
        if (check >= rule.severAt) {
          if ((target.injuries?.length ?? 0) < 32)
            losePart(state, target, 'Część ciała do wskazania przez MG', die);
          else combatLog(state, 'Limit urazów · MG rozlicza odcięcie ręcznie.', [target.id]);
        }
      }
      if (actor && rule.frequency !== 'always') (actor.usedItemRules ??= []).push(key);
      combatLog(
        state,
        owner.name + ' · ' + label + ' → ' + (damaging ? target.name : owner.name),
        [owner.id, target.id],
        {
          label,
          mode: 'normal',
          result,
          dice,
          bonus: rule.bonus,
          formula: count + 'd' + sides + (rule.bonus ? ' + ' + rule.bonus : ''),
          groups: [{ label, sides, dice, bonus: rule.bonus, sign: 1 }],
        },
      );
    }
  }
}
