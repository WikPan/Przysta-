import { inventoryItemSchema } from '../src/shared/character-extras';
import { it, expect } from 'vitest';
import { setup } from './subclass-fixture';
import { campaignSchema } from '../src/shared/model';
import { effectiveSpeed } from '../src/shared/effects';
import { domainPower } from '../src/shared/domain-powers';
import { addCondition, receiveDamage, spendMovement } from '../src/server/combat-rules';
import { creatureMove } from '../src/server/creature-actions';
import { wildShape } from '../src/server/wild-shape';
import { callGuests } from '../src/server/wild-guests';
import { playerSees } from '../src/server/vision';
import { applySurge } from '../src/server/origin-rules';
import { beginTurn } from '../src/server/combat-actions';
function guest(kind: 5 | 37 | 47) {
  const f = setup('wild-magic', 5),
    { s, c, a, cmd, turn } = f;
  callGuests(s, c.id, kind, 1);
  const v = s.characters.at(-1)!,
    o = s.scene.tokens.find((b) => b.id === v.id)!;
  o.x = a.x - 48;
  o.y = a.y;
  turn(v);
  const act = (
    key: string,
    ids: string[] = [],
    choice = '',
    points: { x: number; y: number }[] = [],
  ) =>
    cmd({
      kind: 'domain',
      actorId: v.id,
      power: { key, targets: ids.map((id) => ({ id })), choice, points },
    });
  return { ...f, act, v, o };
}
it('echo reveals only to its owner, wild fog obstructs it, destruction restores senses', () => {
  const { s, c, b, use } = setup('echo-knight', 18);
  s.scene.fog = { enabled: true, revealed: [] };
  use('projection', { points: [{ x: 648, y: 504 }] });
  const pet = s.characters.at(-1)!;
  expect(playerSees(s, c.ownerId, b)).toBe(false);
  use('projectionSight', { choice: 'view:' + pet.id });
  expect(playerSees(s, c.ownerId, b)).toBe(true);
  expect(playerSees(s, 'other', b)).toBe(false);
  expect(playerSees(s, c.ownerId, { x: 1080, y: 504 })).toBe(false);
  expect(s.scene.fog.revealed).toEqual([]);
  applySurge(
    s,
    c,
    63,
    () => 1,
    () => 1,
  );
  expect(s.combat.zones.some((z) => z.spellId === 'wild-fog')).toBe(true);
  expect(playerSees(s, c.ownerId, b)).toBe(false);
  s.combat.zones = [];
  receiveDamage(s, pet, 10);
  expect(playerSees(s, c.ownerId, b)).toBe(false);
  expect(s.combat.effects.some((e) => e.tags.includes('avatar-sight'))).toBe(false);
});
it('unicorn cures poison, spends its own charges and brings willing passengers', () => {
  const { s, c, v, turn, act, o, a } = guest(47);
  c.hp.current = 20;
  addCondition(s, c.id, 'poisoned', 'test');
  act('purifyTouch', [c.id]);
  expect(c.hp.current).toBe(28);
  expect(s.combat.effects.some((e) => e.condition === 'poisoned')).toBe(false);
  expect(v.resources.find((r) => r.id === 'purifyTouch')?.remaining).toBe(2);
  turn(v);
  act('groupJump', [c.id], '', [{ x: 696, y: 504 }]);
  expect(o.x).toBe(696);
  expect(a.x).toBe(744);
  turn(v);
  expect(() => act('groupJump', [], '', [{ x: 840, y: 504 }])).toThrow();
  campaignSchema.parse(s);
});
it('legendary window opens after another turn and resets on the owner turn', () => {
  const { s, c, t, v, cmd, turn, act } = guest(47);
  turn(t);
  cmd({ kind: 'next' });
  expect(v.turnUses.legendWindow).toBe(t.id);
  act('legendary', [c.id], 'shield');
  expect(s.combat.effects.some((e) => e.tags.includes('shimmer'))).toBe(true);
  expect(() => act('legendary', [c.id], 'hoof')).toThrow();
  turn(v);
  expect(v.resources.find((r) => r.id === 'legendary')?.remaining).toBe(3);
});
it('innate casting replaces concentration and spends only daily spell use', () => {
  const { s, c, v, act, turn } = guest(47);
  act('woodMagic', [c.id], 'trace');
  expect(s.combat.effects.some((e) => e.tags.includes('pass-without-trace'))).toBe(true);
  turn(v);
  act('woodMagic', [c.id], 'roots');
  expect(s.combat.effects.some((e) => e.tags.includes('pass-without-trace'))).toBe(false);
  expect(s.combat.effects.some((e) => e.condition === 'restrained')).toBe(true);
  campaignSchema.parse(s);
});
it('flumph melee inflicts acid, then a successful save clears it', () => {
  const { s, c, v, attack, turn, cmd } = guest(37);
  attack(v, 19, { key: 'tendrils' });
  expect(c.hp.current).toBe(92);
  turn(c);
  cmd({ kind: 'next' });
  expect(c.hp.current).toBe(89);
  turn(c);
  cmd({ kind: 'next' }, () => 20);
  expect(s.combat.effects.some((e) => e.tags.includes('acid-touch'))).toBe(false);
  addCondition(s, v.id, 'prone', 'test');
  expect(s.combat.effects.some((e) => e.tags.includes('overturned'))).toBe(true);
});
it('stench cone poisons and is daily', () => {
  const { s, c, v, turn, act } = guest(37);
  act('stench', [c.id]);
  expect(s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('stench'))).toBe(true);
  turn(v);
  expect(() => act('stench', [c.id])).toThrow();
  campaignSchema.parse(s);
});
it('monodrone disintegrates on death', () => {
  const { s, v } = guest(5);
  expect(domainPower(v, 'trueVision')?.range).toBe(120);
  receiveDamage(s, v, 10);
  expect(s.characters.includes(v)).toBe(false);
  expect(s.scene.tokens.some((t) => t.id === v.id)).toBe(false);
  campaignSchema.parse(s);
});
it('water carries a target, chills, ticks, recharges and releases on reverting', () => {
  const { s, c, t, a, b, use } = setup('moon', 12);
  wildShape(s, c, 'element-water');
  use('engulf');
  expect(t.hp.current).toBe(90);
  expect(() => spendMovement(s, t.id, b, { x: b.x + 48, y: b.y })).toThrow();
  creatureMove(s, c, a, { x: a.x + 48, y: a.y }, () => 1);
  a.x += 48;
  expect(b.x).toBe(600);
  receiveDamage(s, c, 5, () => 1, 'cold');
  expect(effectiveSpeed(c, s.combat)).toBe(10);
  beginTurn(
    s,
    c.id,
    () => 1,
    () => 4,
  );
  expect(t.hp.current).toBe(78);
  expect(c.turnUses.engulf).toBeUndefined();
  wildShape(s, c, 'revert');
  expect(s.combat.effects.some((e) => e.tags.includes('whelm'))).toBe(false);
  campaignSchema.parse(s);
});
it('self rescue costs the victim an action', () => {
  const { s, c, t, use, turn, cmd } = setup('moon', 12);
  wildShape(s, c, 'element-water');
  use('engulf');
  turn(t);
  cmd(
    { kind: 'domain', actorId: t.id, power: { key: 'pullFree', targets: [{ id: t.id }] } },
    () => 20,
  );
  expect(s.combat.effects.some((e) => e.tags.includes('whelm'))).toBe(false);
  expect(s.combat.actors.find((v) => v.id === t.id)?.action).toBe(false);
});
it('fire entry only once per turn, then burning can be put out', () => {
  const { s, c, t, a, cmd } = setup('moon', 12);
  wildShape(s, c, 'element-fire');
  const to = { x: a.x + 96, y: a.y };
  creatureMove(s, c, a, to, () => 4);
  creatureMove(s, c, to, a, () => 4);
  expect(t.hp.current).toBe(96);
  beginTurn(
    s,
    t.id,
    () => 1,
    () => 5,
  );
  expect(t.hp.current).toBe(91);
  cmd({ kind: 'domain', actorId: t.id, power: { key: 'putOut', targets: [{ id: t.id }] } });
  expect(s.combat.effects.some((e) => e.condition === 'burning')).toBe(false);
});
it('earth attacks deal double against structures', () => {
  const { c, s, t, attack } = setup('moon', 12);
  wildShape(s, c, 'element-earth');
  t.creatureType = 'object';
  attack(c, 18, { key: 'beast-attack' });
  expect(t.hp.current).toBe(78);
});

it('two projections only share the chosen point of view and hand back sight on stop', () => {
  const { s, c, use } = setup('echo-knight', 18);
  s.scene.fog = { enabled: true, revealed: [] };
  use('projection', {
    points: [
      { x: 360, y: 504 },
      { x: 648, y: 504 },
    ],
  });
  const pet = s.characters.at(-1)!;
  use('projectionSight', { choice: 'view:' + pet.id });
  expect(playerSees(s, c.ownerId, { x: 840, y: 504 })).toBe(true);
  expect(playerSees(s, c.ownerId, { x: 168, y: 504 })).toBe(false);
  use('projectionSight');
  expect(playerSees(s, c.ownerId, { x: 840, y: 504 })).toBe(false);
});
it('unicorn can mix horn and hoof, and charging uses actual distance', () => {
  const { s, c, v, attack, o, a } = guest(47);
  o.x = a.x - 240;
  beginTurn(s, v.id);
  const end = { x: a.x - 48, y: a.y };
  spendMovement(s, v.id, o, end);
  Object.assign(o, end);
  attack(v, 18, { key: 'horn' });
  expect(c.hp.current).toBe(87);
  expect(() => attack(v, 18, { key: 'horn' })).toThrow();
  attack(v, 18, { key: 'hooves' });
  expect(c.hp.current).toBe(77);
});
it('melee retaliation does not ignite the attacker; moving in water cools the form', () => {
  const { s, c, t, attack, turn, a } = setup('moon', 12);
  wildShape(s, c, 'element-fire');
  turn(t);
  attack(t, 18);
  expect(t.hp.current).toBe(97);
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'burning')).toBe(false);
  c.terrain = {
    surface: 'water',
    weight: 0,
    penalty: 0,
    hooves: false,
    descending: 0,
    remaining: 0,
  };
  const hp = c.wildShape!.hp;
  creatureMove(s, c, a, { x: a.x - 96, y: a.y }, () => 1);
  expect(c.wildShape!.hp).toBe(hp - 2);
});
it('cold affects swimming speed and wears off at the end of the next turn', () => {
  const { s, c, cmd } = setup('moon', 12);
  wildShape(s, c, 'element-water');
  c.terrain = {
    surface: 'water',
    weight: 0,
    penalty: 0,
    hooves: false,
    descending: 0,
    remaining: 0,
  };
  expect(effectiveSpeed(c, s.combat)).toBe(90);
  receiveDamage(s, c, 6, () => 1, 'cold');
  expect(effectiveSpeed(c, s.combat)).toBe(70);
  cmd({ kind: 'next' });
  cmd({ kind: 'next' });
  expect(effectiveSpeed(c, s.combat)).toBe(70);
  cmd({ kind: 'next' });
  expect(effectiveSpeed(c, s.combat)).toBe(90);
});

it('fire entry waits for the opportunity decision and a stopped move cannot ignite', async () => {
  const { finishOpportunityMovement } = await import('../src/server/opportunity');
  const { s, c, t, a } = setup('moon', 12);
  wildShape(s, c, 'element-fire');
  spendMovement(s, c.id, a, { x: a.x + 144, y: a.y });
  expect(s.combat.pendingMovement?.actorId).toBe(c.id);
  expect(t.hp.current).toBe(100);
  addCondition(s, c.id, 'stunned', 'Stop');
  s.combat.opportunities = [];
  finishOpportunityMovement(s);
  expect(a.x).toBe(504);
  expect(t.hp.current).toBe(100);
});
it('earth glide distinguishes natural stone from a constructed obstacle', async () => {
  const { featureSchema } = await import('../src/shared/character-extras');
  const { s, c, t, a } = setup('moon', 12);
  wildShape(s, c, 'element-earth');
  t.creatureType = 'object';
  t.objectOpen = false;
  const move = () => spendMovement(s, c.id, a, { x: a.x + 96, y: a.y });
  expect(move).toThrow(/blokuje/);
  t.features.push(
    featureSchema.parse({
      name: 'Skała',
      description: '',
      enabled: true,
      id: 'stone',
      tags: ['natural-stone'],
    }),
  );
  expect(move).not.toThrow();
});
it('whirlwind collides with an object after ten feet', () => {
  const { s, c, t, b, use } = setup('moon', 12);
  wildShape(s, c, 'element-air');
  const wall = structuredClone(t);
  wall.creatureType = 'object';
  wall.id = 'wall';
  s.characters.push(wall);
  s.scene.tokens.push({ ...b, id: 'wall', x: b.x + 96 });
  use('elements');
  expect(t.hp.current).toBe(86);
  expect(b.x).toBe(600);
});
it('a forged healing block uses its edited dice, range and charges on a fighter', async () => {
  const { progressionSchema } = await import('../src/shared/progression-schema');
  const { applyProgression } = await import('../src/shared/rule-packs');
  const { c, t, b, use, pool, target } = setup('champion', 10);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'fighter',
        branch: '',
        speed: 30,
        tags: [],
        description: '',
        name: 'Test',
        die: '10',
        blocks: [
          {
            name: 'Dłoń',
            level: 1,
            effect: 'domainPower',
            key: 'purifyTouch',
            value: 15,
            quantity: 3,
            sides: '6',
            cost: 'action',
            recharge: 'short',
            scale: 'fixed',
            note: '',
          },
        ],
      },
    ],
  });
  applyProgression(c);
  b.x = 648;
  t.hp.current = 20;
  use('purifyTouch', target);
  expect(t.hp.current).toBe(31);
  expect(pool('purifyTouch')).toBe(2);
});

it('the last preceding turn pauses before replenishing points and a self shield survives to the end of the next turn', () => {
  const { s, c, v, cmd, turn, act } = guest(47);
  turn(c);
  cmd({ kind: 'next' });
  expect(s.combat.legendaryPause).toBe(true);
  expect(s.combat.currentId).toBe(c.id);
  expect(() => act('purifyTouch', [c.id])).toThrow();
  act('legendary', [v.id], 'shield');
  expect(s.combat.currentId).toBe(v.id);
  expect(s.combat.effects.some((e) => e.tags.includes('shimmer'))).toBe(true);
  expect(v.resources.find((r) => r.id === 'legendary')?.remaining).toBe(3);
  cmd({ kind: 'next' });
  expect(s.combat.effects.some((e) => e.tags.includes('shimmer'))).toBe(false);
  campaignSchema.parse(s);
});
it('legendary choices wait for all eligible actors, pass costs nothing and no double spending is possible', () => {
  const { s, c, t, cmd, turn, act } = guest(47);
  callGuests(s, c.id, 47, 1);
  const other = s.characters.at(-1)!;
  turn(t);
  cmd({ kind: 'next' });
  act('legendary', [], 'pass');
  expect(s.combat.legendaryPause).toBe(true);
  expect(() => act('legendary', [], 'heal')).toThrow();
  cmd({ kind: 'domain', actorId: other.id, power: { key: 'legendary', choice: 'heal' } });
  expect(s.combat.legendaryPause).toBeFalsy();
  expect(other.resources.find((r) => r.id === 'legendary')?.remaining).toBe(0);
});
it('Entangle restrains grounded creatures once, leaves difficult terrain after escape and clears on concentration loss', async () => {
  const { movementTrace } = await import('../src/shared/movement');
  const { s, c, a, b, act, turn, cmd, v } = guest(47);
  b.flying = true;
  act('woodMagic', [], 'roots', [{ x: a.x, y: a.y }]);
  expect(s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('roots'))).toBe(true);
  expect(s.combat.effects.some((e) => e.actorId === b.id && e.tags.includes('roots'))).toBe(false);
  turn(c);
  cmd({ kind: 'domain', actorId: c.id, power: { key: 'escapeRoots' } }, () => 20);
  expect(s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('roots'))).toBe(false);
  const move = (fly = false) => movementTrace(s.scene, s.combat, a, { x: a.x + 192, y: a.y }, fly);
  expect(move().cost).toBe(30);
  expect(move().zones).toHaveLength(0);
  expect(move(true).cost).toBe(20);
  turn(v);
  act('woodMagic', [], 'trace');
  expect(move().cost).toBe(20);
});
it('dispel ward gives disadvantage then ends after a successful touch release', async () => {
  const { attackConditions } = await import('../src/shared/attack-conditions');
  const { s, c, t, v, turn, act } = guest(47);
  t.creatureType = 'fiend';
  addCondition(s, c.id, 'frightened', 'fear', t.id);
  act('woodMagic', [], 'dispelEvil');
  expect(attackConditions(s, t.id, v.id, 'normal')).toMatchObject({ mode: 'disadvantage' });
  turn(v);
  act('woodMagic', [c.id], 'release');
  expect(
    s.combat.effects.some((e) => e.condition === 'frightened' || e.tags.includes('dispel-ward')),
  ).toBe(false);
});
it('dismissal requires a melee hit followed by a failed CHA save and skips banished actors', () => {
  const { s, c, v, cmd, turn, act } = guest(47);
  c.creatureType = 'fiend';
  act('woodMagic', [], 'dispelEvil');
  turn(v);
  let first = true;
  cmd(
    {
      kind: 'domain',
      actorId: v.id,
      power: { key: 'woodMagic', choice: 'dismiss', targets: [{ id: c.id }] },
    },
    () => {
      if (first) {
        first = false;
        return 20;
      }
      return 1;
    },
  );
  expect(c.plane).toBeDefined();
  expect(s.scene.tokens.find((t) => t.id === c.id)?.visible).toBe(false);
  expect(v.concentration).toBeFalsy();
  campaignSchema.parse(s);
});
it('water extinguishes a fire, overlaps only once and damages a fire form for the portion walked in it', async () => {
  const { movementTrace } = await import('../src/shared/movement');
  const { s, c, a, v, act, cmd } = guest(47);
  act('woodMagic', [], 'craft', [{ x: a.x, y: a.y }]);
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(true);
  for (let i = 0; i < 2; i++)
    cmd({ kind: 'terrain', actorId: c.id, terrain: 'water', offset: { x: 0, y: 0 }, value: 20 });
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(false);
  const end = { x: a.x + 192, y: a.y };
  expect(movementTrace(s.scene, s.combat, a, end).waterFeet).toBe(10);
  expect(movementTrace(s.scene, s.combat, a, end, true).waterFeet).toBe(0);
  expect(v.concentration).toBeFalsy();
  const f = setup('moon', 12);
  wildShape(f.s, f.c, 'element-fire');
  f.s.combat.zones = s.combat.zones;
  const hp = f.c.wildShape!.hp;
  creatureMove(f.s, f.c, f.a, end, () => 1);
  expect(f.c.wildShape!.hp).toBe(hp - 2);
});

it('forecast and campfire do not spend concentration, and snuff removes only the chosen fire', () => {
  const { s, c, cmd, v, turn, act } = guest(47);
  act('woodMagic', [c.id], 'trace');
  const cid = s.combat.concentrations[0].id;
  cmd({ kind: 'terrain', terrain: 'weather', weather: 'burza' });
  turn(v);
  act('woodMagic', [], 'forecast');
  expect(s.combat.zones.some((z) => z.label.includes('burza'))).toBe(true);
  turn(v);
  act('woodMagic', [], 'craft');
  turn(v);
  act('woodMagic', [], 'snuff');
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(false);
  expect(s.combat.concentrations[0].id).toBe(cid);
});
it('calm suppresses fear only during concentration and shares the daily use with indifference', async () => {
  const { hasEffect } = await import('../src/shared/effects');
  const { s, c, v, turn, act } = guest(47);
  c.creatureType = 'humanoid';
  addCondition(s, c.id, 'frightened', 'Strach', v.id);
  act('woodMagic', [c.id], 'calm');
  expect(hasEffect(s.combat, c.id, 'frightened', c)).toBe(false);
  turn(v);
  expect(() => act('woodMagic', [c.id], 'peace')).toThrow();
  act('woodMagic', [], 'sense');
  expect(hasEffect(s.combat, c.id, 'frightened', c)).toBe(true);
});
it('overlapping roots and a rough zone double movement only once and do not add thorn damage', async () => {
  const { movementTrace } = await import('../src/shared/movement');
  const { s, c, a, b, act, cmd } = guest(47);
  cmd({ kind: 'terrain', actorId: c.id, terrain: 'rough', offset: { x: 0, y: 0 }, value: 20 });
  act('woodMagic', [c.id], 'roots');
  const trace = movementTrace(s.scene, s.combat, a, b);
  expect(trace.cost).toBe(10);
  expect(trace.zones).toEqual([]);
  expect(movementTrace(s.scene, s.combat, a, b, false, true).cost).toBe(5);
});
it('an ally uses a terrain action to douse a fire elemental and spend its own action', () => {
  const { s, c, t, turn, cmd } = setup('moon', 12);
  wildShape(s, c, 'element-fire');
  turn(t);
  t.inventory.push(
    inventoryItemSchema.parse({
      name: 'Wiadro',
      id: 'bucket',
      location: 'backpack',
      quantity: 1,
      reservoir: { capacity: 24, full: true },
    }),
  );
  cmd({ kind: 'terrain', terrain: 'water', actorId: t.id, offset: { x: 0, y: 0 }, value: 5 });
  const hp = c.wildShape!.hp;
  cmd({
    kind: 'domain',
    actorId: t.id,
    power: { key: 'splash', choice: '3', targets: [{ id: c.id }] },
  });
  expect(c.wildShape!.hp).toBe(hp - 3);
  expect(s.combat.actors.find((a) => a.id === t.id)?.action).toBe(false);
});

it('rock blocks echo sight until removed and earth glide lets only the mover cross', async () => {
  const { s, c, a, b, use, cmd } = setup('echo-knight', 18);
  b.x = 792;
  use('projection', { points: [{ x: 600, y: 504 }] });
  use('projectionSight');
  s.scene.fog = { enabled: true, revealed: [] };
  expect(playerSees(s, c.ownerId, b)).toBe(true);
  cmd({ kind: 'terrain', actorId: c.id, terrain: 'stone', offset: { x: 4, y: 0 }, value: 5 });
  expect(playerSees(s, c.ownerId, b)).toBe(false);
  expect(() => spendMovement(s, c.id, a, { x: 744, y: 504 })).toThrow(/blokuje/);
  cmd({ kind: 'removeZone', id: s.combat.zones[0].id });
  expect(playerSees(s, c.ownerId, b)).toBe(true);
  const f = setup('moon', 12);
  f.b.x = 888;
  wildShape(f.s, f.c, 'element-earth');
  f.cmd({ kind: 'terrain', actorId: f.c.id, terrain: 'stone', offset: { x: 2, y: 0 }, value: 5 });
  expect(() => spendMovement(f.s, f.c.id, f.a, { x: 696, y: 504 })).not.toThrow();
});

import { indifferent } from '../src/server/attitudes';
import { waterStock, stackWeight } from '../src/shared/water';
function truce() {
  const f = guest(47),
    { s, c, t, v, cmd } = f;
  c.creatureType = 'humanoid';
  cmd({
    kind: 'domain',
    actorId: v.id,
    power: { key: 'woodMagic', choice: 'peace', targets: [{ id: c.id }], protectedIds: [t.id] },
  });
  expect(indifferent(s, c.id, t.id)).toBe(true);
  expect(indifferent(s, c.id, v.id)).toBe(false);
  return f;
}
it('indifference restricts chosen opponents and breaks even on a missed attack', () => {
  const { s, c, t, turn, attack } = truce();
  turn(c);
  expect(() => attack(c)).toThrow(/obojętność/);
  turn(t);
  attack(t, 1);
  expect(indifferent(s, c.id, t.id)).toBe(false);
});
it('fog prevents witnessing harm until the line clears', () => {
  const { s, c, t, cmd, a } = truce();
  const ally = structuredClone(c);
  ally.id = 'ally';
  s.characters.push(ally);
  s.scene.tokens.push({ ...a, id: ally.id, x: a.x + 192, visible: true });
  cmd({ kind: 'terrain', terrain: 'fog', actorId: c.id, offset: { x: 2, y: 0 }, value: 5 });
  receiveDamage(s, ally, 1);
  expect(indifferent(s, c.id, t.id)).toBe(true);
  s.combat.zones = [];
  receiveDamage(s, ally, 1);
  expect(indifferent(s, c.id, t.id)).toBe(false);
});
it('ordinary damage and spell harm have different outcomes', () => {
  const { s, c, t } = truce();
  receiveDamage(s, c, 1);
  expect(indifferent(s, c.id, t.id)).toBe(true);
  receiveDamage(s, c, 1, () => 1, 'fire', false, true, false, true);
  expect(indifferent(s, c.id, t.id)).toBe(false);
});
it('forecast does not extinguish Druidcraft until applied', () => {
  const { s, v, act, cmd, turn } = guest(47);
  act('woodMagic', [], 'craft');
  turn(v);
  cmd({ kind: 'terrain', terrain: 'weather', weather: 'deszcz' });
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(true);
  cmd({ kind: 'terrain', terrain: 'apply-weather' });
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(false);
  expect(() => act('woodMagic', [], 'craft')).toThrow(/suchego/);
  expect(campaignSchema.parse(s).combat.currentWeather).toBe('deszcz');
});
it('two waterskins combine, persist, change weight and refill only at water', () => {
  const { s, c, t, use, turn, cmd } = setup('moon', 12);
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Bukłak',
      id: 'custom',
      location: 'backpack',
      quantity: 2,
      weight: 1,
      reservoir: { capacity: 4, full: true },
    }),
  ];
  const targets = [{ id: t.id }];
  expect(() => use('splash', { choice: '3', targets })).toThrow();
  expect(stackWeight(c.inventory[0])).toBe(10);
  use('splash', { choice: '1', targets });
  expect(stackWeight(c.inventory[0])).toBe(2);
  expect(waterStock(campaignSchema.parse(s).characters.find((v) => v.id === c.id)!).remaining).toBe(
    0,
  );
  turn(c);
  expect(() => use('refill')).toThrow();
  cmd({ kind: 'terrain', terrain: 'water', actorId: c.id, offset: { x: 1, y: 0 }, value: 5 });
  use('refill');
  expect(waterStock(c).remaining).toBe(8);
});

it('a water container can douse a nearby Druidcraft fire, with no free refill', () => {
  const { s, c, act, o, turn, use } = guest(47);
  act('woodMagic', [], 'craft');
  turn(c);
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Bukłak',
      id: 'waterskin',
      quantity: 1,
      location: 'backpack',
      weight: 5,
    }),
  ];
  use('douseFire', { points: [{ x: o.x, y: o.y }] });
  expect(waterStock(c).remaining).toBe(0);
  expect(s.combat.zones.some((z) => z.spellId === 'small-fire')).toBe(false);
});
it('forged pacification respects configured duration and DC', async () => {
  const { progressionSchema } = await import('../src/shared/progression-schema');
  const { s, c, t, use, target } = setup('champion', 10);
  t.creatureType = 'humanoid';
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'fighter',
        branch: '',
        speed: 30,
        tags: [],
        description: '',
        name: 'Test',
        die: '10',
        blocks: [
          {
            name: 'Rozejm',
            level: 1,
            effect: 'domainPower',
            key: 'pacify',
            value: 30,
            powerDC: 18,
            duration: 3,
            cost: 'action',
            recharge: 'short',
            scale: 'fixed',
            note: '',
          },
        ],
      },
    ],
  });
  use('pacify', target);
  expect(indifferent(s, t.id, c.id)).toBe(true);
  expect(s.combat.concentrations.at(-1)?.expiresRound).toBe(s.combat.round + 3);
  expect(s.combat.effects.find((e) => e.tags.includes('peace'))?.dc).toBe(18);
});
it('wind hinders ranged attacks, fog cancels sight advantage', async () => {
  const { attackConditions } = await import('../src/shared/attack-conditions');
  const { s, c, t, b } = setup('champion');
  b.x += 144;
  s.combat.currentWeather = 'wiatr';
  expect(attackConditions(s, c.id, t.id, 'normal').mode).toBe('disadvantage');
  expect(attackConditions(s, c.id, t.id, 'normal', true).mode).toBe('normal');
  s.combat.currentWeather = 'mgła';
  expect(attackConditions(s, c.id, t.id, 'advantage').mode).toBe('normal');
});

it('fog suppresses opportunities on exit but does not block movement', () => {
  const { s, c, cmd, a } = setup('champion');
  cmd({ kind: 'terrain', actorId: c.id, terrain: 'fog', offset: { x: 0, y: 0 }, value: 5 });
  spendMovement(s, c.id, a, { x: a.x - 96, y: a.y });
  expect(s.combat.pendingMovement).toBeFalsy();
});
it('a fire form crossing water outside initiative still loses hp', () => {
  const { s, c, cmd, a } = setup('moon', 12);
  wildShape(s, c, 'element-fire');
  cmd({ kind: 'terrain', actorId: c.id, terrain: 'water', offset: { x: 0, y: 0 }, value: 20 });
  s.combat.active = false;
  const start = c.wildShape!.hp;
  spendMovement(s, c.id, a, { x: a.x - 96, y: a.y });
  expect(c.wildShape!.hp).toBe(start - 2);
});
