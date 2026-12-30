import { finishOpportunityMovement } from '../src/server/opportunity';
import { newSpell, setTerrain, readySpell } from '../src/shared/spell-forge';
import { it, expect } from 'vitest';
import { setup } from './subclass-fixture';
import { movementTrace } from '../src/shared/movement';
import { checkIce, spendMovement, endConcentration } from '../src/server/combat-rules';
import { tickTravel } from '../src/server/travel';
import { attackConditions } from '../src/shared/attack-conditions';
import { clearSightLine } from '../src/server/vision';
import { spellSchema } from '../src/shared/characters';
import { inventoryItemSchema } from '../src/shared/character-extras';
import { campaignSchema } from '../src/shared/model';
function storm() {
  const f = setup('wild-magic', 5);
  f.cmd({ kind: 'terrain', terrain: 'weather', weather: 'zamieć' });
  f.cmd({ kind: 'terrain', terrain: 'apply-weather' });
  return f;
}
it('blizzard combines wind, snow, and limited sight without stacking difficult terrain', () => {
  const { s, a, b, c, t, cmd } = storm();
  cmd({ kind: 'terrain', terrain: 'rough', actorId: c.id, offset: { x: 0, y: 0 }, value: 15 });
  expect(movementTrace(s.scene, s.combat, a, b).cost).toBe(10);
  expect(movementTrace(s.scene, s.combat, a, b, true).cost).toBe(5);
  expect(attackConditions(s, c.id, t.id, 'normal').mode).toBe('disadvantage');
  expect(clearSightLine(s, a, { x: a.x + 144, y: a.y })).toBe(false);
});
it('cold hours accumulate through save and reset under shelter from weather', () => {
  const { s, c, cmd } = storm();
  tickTravel(s, c, 599, () => 1);
  expect(c.domainTargets.fatigue).toBeUndefined();
  const saved = campaignSchema.parse(s);
  const v = saved.characters[0];
  tickTravel(saved, v, 1, () => 1);
  expect(v.domainTargets.fatigue).toBe('1');
  cmd({ kind: 'terrain', terrain: 'weather', weather: 'bezchmurnie' });
  cmd({ kind: 'terrain', terrain: 'apply-weather' });
  expect(c.domainTargets.coldRounds).toBeUndefined();
});
it('ice can be crossed from outside and tests only on entry, winter equipment works', () => {
  const { s, c, a, cmd } = setup('champion');
  cmd({
    kind: 'terrain',
    terrain: 'ice',
    actorId: c.id,
    offset: { x: -2, y: 0 },
    value: 5,
    slipDC: 18,
  });
  const end = { ...a, x: a.x - 192 },
    middle = { ...a, x: a.x - 96 };
  expect(movementTrace(s.scene, s.combat, a, end)).toMatchObject({ cost: 25, slipDC: 18 });
  expect(movementTrace(s.scene, s.combat, middle, end).slipDC).toBe(0);
  expect(movementTrace(s.scene, s.combat, a, end, true).slipDC).toBe(0);
  c.inventory.push(
    inventoryItemSchema.parse({
      name: 'Buty',
      id: 'boots',
      equipped: true,
      quantity: 1,
      location: 'equipment',
      travel: { flags: ['snow'], cold: 50 },
    }),
  );
  s.combat.currentWeather = 'zamieć';
  tickTravel(s, c, 600, () => 1);
  expect(c.domainTargets.fatigue).toBeUndefined();
  spendMovement(s, c.id, a, middle);
  expect(s.combat.actors.find((x) => x.id === c.id)?.moved).toBe(10);
  c.inventory = [];
  checkIce(s, c, 18, () => 1);
  expect(s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'prone')).toBe(true);
});
it('custom ice spell creates a live area and ending concentration removes it', () => {
  const { s, c, a, cast } = setup('wild-magic', 5);
  const point = { x: a.x - 96, y: a.y };
  const base = newSpell('frost-field');
  base.targeting.sizeFeet = 5;
  const sp = spellSchema.parse(
    readySpell(setTerrain({ ...base, name: 'Szron', kind: 'utility' }, 'ice', 17)),
  );
  c.spells.push(sp);
  cast(sp.id, 1, { targetIds: [], point });
  expect(movementTrace(s.scene, s.combat, a, point)).toMatchObject({ slipDC: 17, cost: 15 });
  endConcentration(s, c.id);
  expect(movementTrace(s.scene, s.combat, a, point).cost).toBe(10);
});

import { confusedTurn } from '../src/server/confusion';
it('confusion uses an actual unarmed attack when no melee weapon is equipped', () => {
  const { s, c, t } = setup('wild-magic', 5);
  c.weapons = [];
  c.abilities.str = 14;
  confusedTurn(
    s,
    c,
    7,
    () => 19,
    () => 1,
  );
  expect(t.hp.current).toBe(97);
});
it('random movement stops at the affordable snow distance', () => {
  const { s, c, a } = storm();
  confusedTurn(
    s,
    c,
    1,
    () => 1,
    () => 5,
  );
  expect(s.combat.pendingMovement?.to.x).toBe(504 - 144);
  s.combat.opportunities = [];
  finishOpportunityMovement(s);
  expect(a.x).toBe(360);
});
it('forged healing scales with higher slots and restores HP', () => {
  const { c, t, cast } = setup('wild-magic', 5);
  t.hp.current = 10;
  const spell = readySpell({
    ...newSpell('custom-heal'),
    name: 'Ukojenie',
    kind: 'healing',
    dice: { count: 1, sides: '6', bonus: 2, type: '' },
    upcastDice: 1,
  });
  c.spells.push(spell);
  cast(spell.id, 2);
  expect(t.hp.current).toBe(18);
});
it('a forged fog field blocks sight only for its duration', () => {
  const { s, c, a, b, cast } = setup('wild-magic', 5);
  c.spells.push(
    readySpell(setTerrain({ ...newSpell('custom-fog'), name: 'Mgła', kind: 'utility' }, 'fog')),
  );
  cast('custom-fog', 1, { targetIds: [], point: { x: b.x, y: b.y } });
  expect(clearSightLine(s, a, b)).toBe(false);
  endConcentration(s, c.id);
  expect(clearSightLine(s, a, b)).toBe(true);
});

it('shelter protects occupants and campfires but exposed sections still cost extra', () => {
  const { s, c, a, b, t, cmd } = storm();
  cmd({ kind: 'terrain', actorId: c.id, terrain: 'shelter', offset: { x: 0, y: 0 }, value: 10 });
  const roof = s.combat.zones.at(-1)!;
  s.combat.zones.push({ ...roof, id: 'fire', spellId: 'small-fire' });
  cmd({ kind: 'terrain', terrain: 'apply-weather' });
  expect(s.combat.zones.some((v) => v.id === 'fire')).toBe(true);
  expect(attackConditions(s, c.id, t.id, 'normal').mode).toBe('normal');
  expect(movementTrace(s.scene, s.combat, a, { x: b.x + 48, y: a.y }).cost).toBe(15);
  tickTravel(s, c, 600, () => 1);
  expect(c.domainTargets.fatigue).toBeUndefined();
  cmd({ kind: 'removeZone', id: roof.id });
  expect(s.combat.zones.some((v) => v.id === 'fire')).toBe(false);
});
