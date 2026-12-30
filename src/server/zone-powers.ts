import { igniteArea, igniteAt } from './spell-steps.js';
import type { Campaign } from '../shared/model.js';
import { saveBonus, type Character } from '../shared/characters.js';
import { feetDistance } from '../shared/combat.js';
import { crossesWall } from '../shared/utility-powers.js';
import { consumeAction, combatLog, receiveDamage } from './combat-rules.js';
import { RuleError } from './errors.js';
type Die = (s: number) => number;
export function sphereDamage(s: Campaign, c: Character, die: Die, owner?: string) {
  const token = s.scene.tokens.find((t) => t.id === c.id);
  if (!token || c.plane || c.creatureType === 'object') return;
  for (const k of [...s.combat.concentrations]) {
    if (
      k.spellId !== 'flaming-sphere' ||
      !k.area ||
      (owner && k.actorId !== owner) ||
      feetDistance(token, k.area, s.scene.grid.size) > k.area.sizeFeet + 0.01 ||
      crossesWall(s, k.area, token)
    )
      continue;
    const tag = (prefix: string, base: number) =>
      Number(k.tags?.find((v) => v.startsWith(prefix))?.slice(prefix.length)) || base;
    const save = die(20) + saveBonus(c, 'dex'),
      dc = tag('dc-', 15);
    const roll = Array.from({ length: tag('barrier-', 2) }, () => die(6)).reduce(
      (x, y) => x + y,
      0,
    );
    const evasion = c.progression?.classes.some(
      (k) => ['monk', 'rogue'].includes(k.classId) && k.level >= 7,
    );
    const amount = Math.floor(roll * (save >= dc ? (evasion ? 0 : 0.5) : evasion ? 0.5 : 1));
    combatLog(
      s,
      c.name +
        ' · Flaming Sphere · ZR ' +
        save +
        ' / ST ' +
        dc +
        ' · ' +
        amount +
        ' ognia przed odpornościami',
      [c.id, k.actorId],
    );
    if (amount) receiveDamage(s, c, amount, () => die(20), 'fire', false, true);
  }
}
export function directPower(
  s: Campaign,
  c: Character,
  itemId: string,
  targetId: string,
  die: Die,
  point?: { x: number; y: number },
) {
  const token = s.scene.tokens.find((t) => t.id === c.id);
  if (!token || c.plane) throw new RuleError('Brak postaci na mapie.');
  if (point) {
    const zone = s.combat.concentrations.find((k) => k.actorId === c.id && k.id === targetId);
    if (!zone?.area || !zone.moveZoneFeet) throw new RuleError('Brak ruchomej strefy.');
    if (
      point.x < 0 ||
      point.y < 0 ||
      point.x > s.scene.width ||
      point.y > s.scene.height ||
      feetDistance(zone.area, point, s.scene.grid.size) > zone.moveZoneFeet + 0.01 ||
      crossesWall(s, zone.area, point)
    )
      throw new RuleError('Cel ruchu poza zasięgiem lub za barierą.');
    consumeAction(s, c, 'action');
    Object.assign(zone.area, point);
    if (zone.tags?.includes('ignites-zone')) igniteArea(s, zone.area);
    combatLog(s, zone.label + ' · przesunięcie strefy', [c.id]);
  } else if (itemId) {
    const i = c.inventory.find((i) => i.id === itemId);
    if (!i?.planted || feetDistance(token, i.planted, s.scene.grid.size) > 5.01)
      throw new RuleError('Podejdź do drzewa na 5 stóp.');
    consumeAction(s, c, 'action');
    delete i.planted;
    combatLog(s, 'Odzyskano ' + i.name, [c.id]);
  } else if (targetId) {
    const sphere = s.combat.concentrations.find(
      (k) => k.actorId === c.id && k.spellId === 'flaming-sphere',
    );
    const t = s.scene.tokens.find((t) => t.id === targetId && t.visible);
    const target = s.characters.find((x) => x.id === targetId && !x.plane);
    if (
      !sphere?.area ||
      !t ||
      !target ||
      feetDistance(t, sphere.area, s.scene.grid.size) > 30.01 ||
      crossesWall(s, sphere.area, t) ||
      (t.altitude ?? 0) > 5
    )
      throw new RuleError('Wybierz dostępny cel do 30 stóp od kuli.');
    consumeAction(s, c, 'bonus');
    Object.assign(sphere.area, { x: t.x, y: t.y });
    igniteAt(s, sphere.area);
    sphereDamage(s, target, die, c.id);
  } else {
    const cloud = s.combat.effects.find(
      (e) => e.actorId === c.id && e.tags.includes('power-wind-walk'),
    );
    if (!cloud || cloud.condition === 'incapacitated') throw new RuleError('Brak chmury.');
    consumeAction(s, c, 'action');
    cloud.expiresRound = s.combat.round + 10;
    cloud.condition = 'incapacitated';
    cloud.label = 'Powrót z chmury · 1 minuta';
  }
  c.revision++;
  s.combat.revision++;
}
