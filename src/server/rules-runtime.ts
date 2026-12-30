import { domainPower } from '../shared/domain-powers.js';
import { wards } from '../shared/ward-rules.js';
import { randomUUID } from 'node:crypto';
import type { Campaign, ChatEntry } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { effectiveFeatures } from '../shared/character-extras.js';
import { damageKey } from '../shared/progression-schema.js';
import { classLevel } from '../shared/rule-packs.js';
export function drawD20(
  state: Campaign,
  c: Character,
  _kind: 'attack' | 'save' | 'ability' | 'initiative',
  die: () => number,
  count = 1,
  mode = 'normal',
) {
  const i = state.replacements.findIndex((r) => r.targetId === c.id);
  const replacement = i >= 0 ? state.replacements.splice(i, 1)[0] : null;
  const dice = replacement ? [replacement.value] : Array.from({ length: count }, die);
  let halfling = false;
  if (!replacement && c.progression?.raceId === 'halfling')
    for (let i = 0; i < dice.length; i++)
      if (dice[i] === 1) {
        dice[i] = die();
        halfling = true;
      }
  return {
    dice,
    natural: mode === 'disadvantage' ? Math.min(...dice) : Math.max(...dice),
    replacement: replacement ? 'Portent' : halfling ? 'Halfling Lucky · przerzut 1' : undefined,
  };
}
export function rollReview(
  state: Campaign,
  c: Character,
  kind: 'attack' | 'save' | 'ability' | 'initiative',
  natural: number,
  dice: number[],
  replacement?: string,
  checkId?: string,
): NonNullable<ChatEntry['roll']>['review'] {
  const pending =
    state.settings.reviewRolls ||
    (kind === 'save' &&
      !!checkId &&
      state.combat.checks.some((ch) => ch.id === checkId && ch.success === false) &&
      c.resources.some((r) => r.id === 'indomitable' && r.remaining)) ||
    (!replacement && c.resources.some((r) => r.id === 'lucky' && r.remaining > 0));
  return {
    status: pending ? 'pending' : 'accepted',
    actorId: c.id,
    kind,
    natural,
    candidates: [...dice],
    luckyUsed: false,
    replacement,
    checkId,
  };
}
export function damageAdjustment(
  c: Character,
  amount: number,
  type: string,
  magical = false,
  ignoreResistance = false,
  sourceResistance = false,
  extraVulnerable = false,
) {
  if (!magical && wards(c, 'impervious').some((i) => i.protection?.rounds))
    return { amount: 0, reason: 'Niewrażliwość niemagiczna' };
  const key = damageKey(type),
    features = effectiveFeatures(c),
    sources: string[] = [];
  const immune = features.find(
    (f) =>
      f.damageImmunities?.includes(key as never) ||
      (!magical && f.nonmagicalImmunities?.includes(key as never)),
  );
  if (immune) return { amount: 0, reason: `Odporność całkowita · ${immune.name}` };
  const resistant = features.find(
      (f) =>
        f.damageResistances?.includes(key as never) ||
        (!magical && f.nonmagicalResistances?.includes(key as never)) ||
        (magical && f.magicalResistances?.includes(key as never)),
    ),
    vulnerable = features.find((f) => f.damageVulnerabilities?.includes(key as never));
  if (
    !ignoreResistance &&
    (sourceResistance ||
      (c.arcana.stone !== undefined && c.arcana.stone === key) ||
      resistant ||
      (!magical &&
        c.modifiers.some(
          (m) =>
            m.id === 'effect:wind-walk' ||
            m.id === 'effect:gas' ||
            (m.id === 'effect:stoneskin' && ['bludgeoning', 'piercing', 'slashing'].includes(key)),
        )) ||
      (c.rage.active &&
        key !== 'psychic' &&
        !!key &&
        domainPower(c, 'totem') &&
        c.domainTargets.totem === 'Niedźwiedź') ||
      (c.rage.active && ['bludgeoning', 'piercing', 'slashing', 'physical'].includes(key)))
  ) {
    amount = Math.floor(amount / 2);
    sources.push(
      resistant?.name ??
        (sourceResistance
          ? 'Odporność na źródło obrażeń'
          : c.rage.active
            ? 'Rage'
            : 'Postać gazowa / wiatr'),
    );
  }
  if (vulnerable || extraVulnerable) {
    amount *= 2;
    sources.push(`Podatność · ${vulnerable?.name ?? 'Wild Magic'}`);
  }
  return { amount, reason: sources.join(' · ') };
}
export function rageBonus(c: Character) {
  const n = classLevel(c, 'barbarian');
  return c.rage.active ? (n >= 16 ? 4 : n >= 9 ? 3 : 2) : 0;
}
export function audit(
  state: Campaign,
  text: string,
  actorIds: string[] = [],
  roll?: ChatEntry['roll'],
) {
  state.chat = [
    ...state.chat,
    {
      id: randomUUID(),
      author:
        roll && actorIds.length === 1
          ? (state.characters.find((c) => c.id === actorIds[0])?.name ?? 'Stół')
          : 'Stół',
      at: new Date().toISOString(),
      kind: roll ? ('roll' as const) : ('system' as const),
      text,
      actors: actorIds,
      visibility: actorIds.some((id) => state.scene.tokens.some((t) => t.id === id && !t.visible))
        ? ('dm' as const)
        : ('public' as const),
      ...(roll ? { roll } : {}),
    },
  ].slice(-150);
}
