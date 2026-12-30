import type { Character } from './characters.js';
import { activeBenefitItems, weaponTags, type InventoryItem } from './character-extras.js';
import type { Campaign, Snapshot, ChatEntry } from './model.js';
import type { Ward } from './ward.js';
import { feetDistance } from './combat.js';
type State = Campaign | Snapshot;
type Action = NonNullable<ChatEntry['action']>;
export const wards = (c: Character, k: Ward['flags'][number]) =>
  activeBenefitItems(c).filter((i) => i.ward?.flags.includes(k));
export const heldWard = (c: Character, k: Ward['flags'][number]) =>
  wards(c, k).some((i) => !i.protection?.point);
export function freeHand(c: Character) {
  const hands = c.inventory.filter(
    (i) =>
      i.quantity &&
      i.equipped &&
      i.location === 'equipment' &&
      !i.stowedAt &&
      ['main-hand', 'off-hand'].includes(i.slot ?? '') &&
      !i.protection?.point &&
      !(i.ward?.flags.includes('animate') && i.protection?.rounds),
  );
  return (
    hands.length < 2 &&
    !c.weapons.some((w) => w.equipped && weaponTags(w).includes('two-handed')) &&
    !(c.armor.shield && hands.length)
  );
}
export const wardDistance = (s: State, id: string, other: string) => {
  const t = s.scene.tokens.find((t) => t.id === id),
    u = s.scene.tokens.find((t) => t.id === other);
  return t && u ? feetDistance(t, u, s.scene.grid.size) : Infinity;
};
export function defensiveAura(s: State, c: Character) {
  const t = s.scene.tokens.find((t) => t.id === c.id);
  if (!t || c.plane) return 0;
  if ('me' in s && t.auraBonus !== undefined) return t.auraBonus;
  let bonus = 0;
  for (const x of s.characters) {
    if (
      x.ownerId !== c.ownerId &&
      !(t.kind === 'hero' && s.scene.tokens.find((t) => t.id === x.id)?.kind === 'hero')
    )
      continue;
    for (const i of wards(x, 'aura'))
      if (
        i.protection?.point &&
        feetDistance(t, i.protection.point, s.scene.grid.size) <= i.ward!.radius + 0.01
      )
        bonus = Math.max(bonus, i.ward!.bonus);
  }
  return bonus;
}
export const rangedAttack = (a: Action) => a.resolution === 'attack' && !a.melee;
export function guardAC(s: State, c: Character, a: Action) {
  return (
    (s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('shimmer')) ? 2 : 0) +
    (a.attackTags?.includes('opportunity') ? Number(c.turnUses.footwork || 0) : 0) +
    (c.turnUses.multiDefense === a.characterId ? 4 : 0) +
    (s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('wild-shield')) ? 2 : 0) +
    defensiveAura(s, c) +
    (rangedAttack(a) ? Math.max(0, ...activeBenefitItems(c).map((i) => i.ward?.ranged ?? 0)) : 0)
  );
}
export function guardOptions(
  s: State,
  c: Character,
  e: ChatEntry,
  kind: NonNullable<Action['wardWindow']>,
) {
  const a = e.action,
    t = a?.targets?.find((t) => !t.applied && (kind === 'intercept' || t.id === c.id));
  if (
    !a ||
    !t ||
    a.cancelled ||
    !s.combat.active ||
    !c.hp.current ||
    c.plane ||
    !s.combat.actors.some((x) => x.id === c.id && x.reaction) ||
    s.combat.effects.some(
      (x) =>
        x.actorId === c.id &&
        ['incapacitated', 'shocked', 'paralyzed', 'stunned', 'petrified', 'unconscious'].includes(
          x.condition,
        ),
    )
  )
    return [];
  return wards(c, kind).filter((i) => {
    const p = i.ward!;
    if (p.max && !(i.protection?.left ?? p.max)) return false;
    if (kind === 'intercept')
      return (
        rangedAttack(a) &&
        !a.redirected &&
        c.id !== t.id &&
        a.characterId !== c.id &&
        wardDistance(s, c.id, t.id) <= p.radius + 0.01
      );
    if (kind === 'snare')
      return rangedAttack(a) && a.sourceType === 'weapon' && a.outcome === 'hit' && freeHand(c);
    const check = s.combat.checks.find((h) => h.id === t.checkId && h.actorId === c.id);
    if (check?.success !== false) return false;
    const source = s.characters.find((x) => x.id === a.characterId);
    return p.filter
      .toLowerCase()
      .split(',')
      .some((k) =>
        [check.ability, source?.creatureType ?? a.sourceCreature, a.school?.toLowerCase()].includes(
          k.trim(),
        ),
      );
  });
}
export function energyAvailable(c: Character, i: InventoryItem, level: number) {
  return !!(
    i.ward?.flags.includes('energy') &&
    i.protection &&
    i.protection.left >= level &&
    level > 0 &&
    level <= i.ward.level &&
    level <= Math.max(c.pactSlots.level, ...c.slots.map((v, n) => (v.max ? n + 1 : 0)))
  );
}
