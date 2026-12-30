import { absorbOptions, planes, reactors } from '../shared/charge-reactions.js';
import { feetDistance } from '../shared/combat.js';
import { saveBonus, type Character } from '../shared/characters.js';
import type { Campaign } from '../shared/model.js';
import type { Feature, InventoryItem } from '../shared/character-extras.js';
import { spendGear } from '../shared/equipment.js';
import { combatLog, consumeAction, endConcentration, receiveDamage } from './combat-rules.js';
import { RuleError } from './errors.js';
type Die = (s: number) => number;
export function shiftPlane(state: Campaign, c: Character, name: string) {
  const token = state.scene.tokens.find((t) => t.id === c.id);
  if (!token) throw new RuleError('Brak pionka.');
  if (name) {
    c.plane = { name, visible: token.visible };
    token.visible = false;
  } else {
    token.visible = c.plane?.visible ?? true;
    delete c.plane;
  }
  token.revision++;
  c.revision++;
  combatLog(state, c.name + ' · ' + (name ? 'plan ' + name : 'powrót na mapę'), [c.id]);
}
function detonate(
  state: Campaign,
  owner: Character,
  item: InventoryItem,
  rule: NonNullable<Feature['burst']>,
  charges: number,
  die: Die,
) {
  const origin = state.scene.tokens.find((t) => t.id === owner.id);
  if (!origin) throw new RuleError('Brak źródła eksplozji.');
  spendGear(owner, item, true);
  item.equipped = false;
  item.charges!.remaining = 0;
  const w = owner.weapons.find((w) => w.id === item.id);
  if (w) w.equipped = false;
  const escape = die(100) <= rule.escape;
  combatLog(
    state,
    item.name + ' · eksplozja · ' + charges + ' ład. · ' + rule.radius + ' stóp · ' + rule.type,
    [owner.id],
  );
  if (escape) shiftPlane(state, owner, planes[die(planes.length) - 1]);
  for (const c of [...state.characters]) {
    if (c.plane || c.creatureType === 'object' || c.lifeState === 'dead') continue;
    const t = state.scene.tokens.find((t) => t.id === c.id);
    if (!t) continue;
    const distance = feetDistance(origin, t, state.scene.grid.size);
    if (distance > rule.radius + 0.001) continue;
    const scale =
      c === owner ? 8 : distance <= rule.radius / 3 ? 4 : distance <= (2 * rule.radius) / 3 ? 3 : 2;
    const save = c === owner ? null : die(20) + saveBonus(c, 'dex');
    const pass = save !== null && save >= rule.dc;
    const evasion =
      c !== owner &&
      !!c.progression?.classes.some((k) => ['monk', 'rogue'].includes(k.classId) && k.level >= 7);
    const amount = Math.floor(
      charges * rule.multiplier * scale * (evasion ? (pass ? 0 : 0.5) : pass ? 0.5 : 1),
    );
    combatLog(
      state,
      c.name +
        ' · ' +
        Math.round(distance) +
        ' stóp' +
        (save === null ? ' · bez obrony' : ' · ZR ' + save + ' / ST ' + rule.dc) +
        ' · ' +
        amount +
        ' przed odpornościami',
      [c.id],
    );
    if (amount) receiveDamage(state, c, amount, () => die(20), rule.type, false, true);
  }
}
export function handleCharge(
  state: Campaign,
  c: Character,
  itemId: string,
  entryId: string,
  kind: 'absorb' | 'detonate',
  die: Die,
) {
  if (c.plane) throw new RuleError('Inny plan.');
  if (kind === 'detonate') {
    const r = reactors(c).find((x) => x.item.id === itemId);
    if (!r?.burst) throw new RuleError('Brak wyposażonego źródła eksplozji.');
    consumeAction(state, c, 'action');
    detonate(state, c, r.item, r.burst, r.pool.remaining, die);
  } else {
    const e = state.chat.find((x) => x.id === entryId);
    const option = e && absorbOptions(c, e).find((v) => v.item.id === itemId);
    if (!state.combat.active || !e?.action || !option)
      throw new RuleError('Nie można już pochłonąć tego czaru.');
    const cast = e.action.castId ?? e.id;
    const group = state.chat.filter((x) => (x.action?.castId ?? x.id) === cast);
    if (
      group.some(
        (x) =>
          !absorbOptions(c, x).some((v) => v.item.id === itemId) ||
          state.combat.checks.some((ch) => ch.entryId === x.id && ch.success !== null),
      )
    )
      throw new RuleError('Efekt czaru już rozliczono.');
    consumeAction(state, c, 'reaction');
    const { item, pool, gain, total, burst, explode } = option;
    for (const x of group) {
      const a = x.action!;
      a.cancelled = true;
      a.outcome = 'cancelled';
      a.reactionOpen = false;
      a.waitingReactions = false;
      if (x.roll?.review) x.roll.review.status = 'accepted';
      for (const t of a.targets ?? []) {
        t.applied = true;
        if (t.checkId)
          state.combat.checks = state.combat.checks.filter((ch) => ch.id !== t.checkId);
      }
      if (a.concentrationId && state.combat.concentrations.some((k) => k.id === a.concentrationId))
        endConcentration(state, a.characterId, 'absorpcja');
    }
    state.combat.zones = state.combat.zones.filter((z) => z.id !== cast);
    combatLog(
      state,
      c.name +
        ' · ' +
        item.name +
        ' pochłania ' +
        e.action.label +
        ' · +' +
        (explode ? gain : Math.min(gain, pool.max - pool.remaining)) +
        ' ład.',
      [c.id, e.action.characterId],
    );
    if (explode && burst) detonate(state, c, item, burst, total, die);
    else if (item.ward?.flags.includes('energy') && item.protection) {
      item.protection.left = total;
      item.protection.total += gain;
    } else pool.remaining = Math.min(pool.max, total);
  }
  c.revision++;
  state.combat.revision++;
}
