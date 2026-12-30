import type { Campaign } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { characterTags } from '../shared/character-extras.js';
import { domainPower } from '../shared/domain-powers.js';
import { feetDistance } from '../shared/combat.js';
import { clearSightLine } from './vision.js';
import { RuleError } from './errors.js';

export function side(s: Campaign, c: Character) {
  const group = characterTags(c).find((t) => t.startsWith('team-'));
  if (group) return group;
  const owner =
    c.summon && !c.summon.wildGuest
      ? s.characters.find((v) => v.id === c.summon?.parentId)
      : undefined;
  if (owner)
    return (
      characterTags(owner).find((t) => t.startsWith('team-')) ??
      (s.scene.tokens.some((t) => t.id === owner.id && t.kind === 'hero') ? 'party' : owner.ownerId)
    );
  return s.scene.tokens.some((t) => t.id === c.id && t.kind === 'hero') ? 'party' : c.ownerId;
}
export function friends(s: Campaign, a: Character, b: Character) {
  return side(s, a) === side(s, b);
}
export function indifferent(s: Campaign, actor: string, target: string) {
  return s.combat.effects.some(
    (e) =>
      e.actorId === actor &&
      e.tags.includes('peace') &&
      (e.tags.includes('toward:' + target) ||
        (!e.tags.some((t) => t.startsWith('toward:')) && e.sourceId === target)),
  );
}
export function checkHostility(s: Campaign, actor: string, target: string) {
  if (indifferent(s, actor, target))
    throw new RuleError('Calm Emotions · obojętność wobec wybranego celu.');
}
export function attacked(s: Campaign, actor: string, target: string) {
  checkHostility(s, actor, target);
  s.combat.effects = s.combat.effects.filter(
    (e) => e.actorId !== target || !e.tags.includes('peace'),
  );
}
export function witnessed(s: Campaign, viewer: Character, victim: Character) {
  if (viewer.plane || victim.plane || !viewer.hp.current) return false;
  const a = s.scene.tokens.find((t) => t.id === viewer.id),
    b = s.scene.tokens.find((t) => t.id === victim.id);
  if (!a || !b || !b.visible || !clearSightLine(s, a, b)) return false;
  if (
    s.combat.effects.some(
      (e) => e.actorId === viewer.id && ['blinded', 'unconscious'].includes(e.condition),
    )
  )
    return false;
  if (s.combat.effects.some((e) => e.actorId === victim.id && e.condition === 'hidden'))
    return false;
  if (s.combat.effects.some((e) => e.actorId === victim.id && e.condition === 'invisible')) {
    const range = domainPower(viewer, 'trueVision')?.range ?? 0;
    if (
      !s.combat.effects.some(
        (e) => e.actorId === viewer.id && e.tags.includes('see-invisibility'),
      ) &&
      range < feetDistance(a, b, s.scene.grid.size)
    )
      return false;
  }
  return true;
}
export function breakIndifference(s: Campaign, victim: Character, spell: boolean) {
  if (!s.combat.effects.some((e) => e.tags.includes('peace'))) return;
  s.combat.effects = s.combat.effects.filter((e) => {
    if (!e.tags.includes('peace')) return true;
    if (e.actorId === victim.id) return !spell;
    const viewer = s.characters.find((v) => v.id === e.actorId);
    return !viewer || !friends(s, viewer, victim) || !witnessed(s, viewer, victim);
  });
}
