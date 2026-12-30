import { inventoryItemSchema } from '../src/shared/character-extras';
import { lightRadii } from '../src/shared/item-light';
import { effectiveSpeed } from '../src/shared/effects';
import { resolveCheck, spendMovement } from '../src/server/combat-rules';
import { shotBlocked } from '../src/shared/breaches';
import { featureSchema } from '../src/shared/character-extras';
import { armorClass } from '../src/shared/characters';
import { damageAdjustment } from '../src/server/rules-runtime';
import { darkvisionFeet } from '../src/shared/character-extras';
import { directPower } from '../src/server/zone-powers';
import { advanceUndeadTime } from '../src/server/undead';
import { battleSpells } from '../src/shared/battle-spells';
import { addCondition, movementAllowed } from '../src/server/combat-rules';
import { powerIds } from '../src/shared/spell-powers';
import { objectSpells } from '../src/shared/utility-powers';
import { withPower } from '../src/shared/spell-links';
import { supportFor } from '../src/shared/spell-zones';
import { crossesWall } from '../src/shared/utility-powers';
import { syncEffectState } from '../src/server/effect-state';
import { bindingEntry } from '../src/server/spell-steps';
import { movementTrace, obscuredPath } from '../src/shared/movement';
import { it, expect } from 'vitest';
import { setup } from './subclass-fixture';
import { decompose, newStep, recipes, linkProblem } from '../src/shared/spell-links';
import { readySpell, newSpell } from '../src/shared/spell-forge';
import { spellSchema } from '../src/shared/characters';
import { campaignSchema } from '../src/shared/model';
import { receiveDamage, applyMovementZones, endConcentration } from '../src/server/combat-rules';
import { pulseSteps, finishSteps } from '../src/server/spell-steps';
import { beginTurn } from '../src/server/combat-actions';

it('reconstructs the catalogue without modifying the original and validates references', () => {
  for (const x of recipes) {
    const variant = readySpell(decompose(x.id, 'variant'));
    expect(spellSchema.parse(variant).id).toBe('variant');
    expect(linkProblem(variant)).toBe('');
    expect(x.id).not.toBe('variant');
  }
  const a = newStep('fx1', 'condition'),
    b = newStep('fx2', 'condition');
  a.parent = b.id;
  b.parent = a.id;
  a.when = b.when = 'after';
  expect(spellSchema.safeParse({ ...decompose('fire-bolt', 'x'), steps: [a, b] }).success).toBe(
    false,
  );
});
it('hit applies extra typed damage and state, miss applies neither', () => {
  for (const n of [1, 19]) {
    const { s, c, t, attack } = setup('champion');
    const bolt = decompose('fire-bolt', 'double');
    bolt.scaleCantrip = false;
    bolt.steps = [
      { ...newStep('fx1', 'damage'), when: 'hit', damage: 'cold' },
      { ...newStep('fx2', 'condition'), when: 'hit', condition: 'prone' },
    ];
    c.spells.push(bolt);
    attack(c, n, { kind: 'spell', key: bolt.id, slotLevel: 0 });
    expect(t.hp.current).toBe(n === 1 ? 100 : 94);
    expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'prone')).toBe(
      n !== 1,
    );
  }
});
it('a status ends on early removal, triggers once after reload and can chain', () => {
  const { s, c, t, cast } = setup('wild-magic', 5);
  const spell = decompose('sleep', 'slumber');
  t.hp.current = 8;
  spell.steps = [
    { ...newStep('fx1', 'condition'), parent: 'state', when: 'after', condition: 'slowed' },
    { ...newStep('fx2', 'heal'), parent: 'fx1', when: 'after', count: 0, bonus: 3 },
  ];
  c.spells.push(spell);
  cast(spell.id, 1, { point: { x: 552, y: 504 } });
  expect(s.combat.effects.some((e) => e.condition === 'unconscious')).toBe(true);
  const saved = campaignSchema.parse(s);
  const v = saved.characters.find((x) => x.id === t.id)!;
  receiveDamage(saved, v, 1);
  expect(saved.combat.effects.filter((e) => e.condition === 'slowed')).toHaveLength(1);
  saved.combat.effects = saved.combat.effects.filter((e) => e.condition !== 'slowed');
  finishSteps(saved);
  finishSteps(saved);
  expect(v.hp.current).toBe(10);
});
it('spell line checks movement, start, end, relation and concentration', () => {
  const { s, c, t, b, cast, cmd, turn } = setup('wild-magic', 7);
  const wall = decompose('wall', 'line');
  wall.relation = 'enemy';
  wall.steps!.push({ ...newStep('fx3', 'damage'), when: 'start' });
  c.spells.push(wall);
  cast(wall.id, 4, { point: { x: 504, y: 504 }, angle: 0, targetIds: [] });
  expect(s.combat.concentrations.at(-1)?.area?.shape).toBe('line');
  beginTurn(
    s,
    c.id,
    () => 1,
    () => 3,
  );
  expect(c.hp.current).toBe(100);
  beginTurn(
    s,
    t.id,
    () => 1,
    () => 3,
  );
  expect(t.hp.current).toBe(97);
  cmd({ kind: 'next' });
  expect(t.hp.current).toBe(82);
  turn(c);
  applyMovementZones(s, t.id, { x: b.x, y: 408 }, b);
  const hp = t.hp.current;
  expect(hp).toBeLessThan(82);
  applyMovementZones(s, t.id, { x: b.x, y: 408 }, b);
  expect(t.hp.current).toBe(hp);
  endConcentration(s, c.id);
  beginTurn(
    s,
    t.id,
    () => 1,
    () => 3,
  );
  expect(t.hp.current).toBe(hp);
});
it('separates successful and failed primary saves', () => {
  for (const n of [1, 20]) {
    const { c, t, attack } = setup('wild-magic', 5);
    const spell = readySpell({
      ...newSpell('save-test'),
      name: 'Obrona',
      kind: 'save',
      steps: [
        { ...newStep('fx1', 'damage'), count: 0, bonus: 6, when: 'failed' },
        { ...newStep('fx2', 'damage'), count: 0, bonus: 1, when: 'passed' },
      ],
    });
    c.spells.push(spell);
    attack(c, n, { kind: 'spell', key: spell.id, slotLevel: 1 });
    expect(t.hp.current).toBe(n === 1 ? 91 : 99);
  }
});

it('an enemy-only area skips the caster and triggers a filtered chain on a failed save', () => {
  const { s, c, t, attack } = setup('wild-magic', 5);
  const sp = decompose('burning-hands', 'arc');
  sp.relation = 'enemy';
  sp.steps = [
    { ...newStep('fx1', 'condition'), relation: 'enemy', when: 'failed', condition: 'blinded' },
    { ...newStep('fx2', 'heal'), relation: 'ally', count: 0, bonus: 10 },
  ];
  c.spells.push(sp);
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 1, targetIds: [t.id, c.id], angle: 0 });
  expect(c.hp.current).toBe(100);
  expect(t.hp.current).toBe(91);
  expect(s.combat.effects.filter((x) => x.condition === 'blinded').map((x) => x.actorId)).toEqual([
    t.id,
  ]);
});
it('secondary save halves damage, natural expiry fires a follow-up exactly once', () => {
  const { s, c, t, cast } = setup('wild-magic', 5);
  const sp = decompose('ray-of-frost', 'frost');
  sp.steps!.push({
    ...newStep('fx2', 'damage'),
    parent: 'fx1',
    when: 'after',
    save: 'con',
    half: true,
    count: 0,
    bonus: 12,
  });
  c.spells.push(sp);
  cast(sp.id, 0);
  const before = t.hp.current;
  s.combat.round++;
  beginTurn(
    s,
    c.id,
    () => 20,
    (n) => n,
  );
  expect(t.hp.current).toBe(before - 6);
  finishSteps(s);
  expect(t.hp.current).toBe(before - 6);
});

it('a recurring effect rolls one normal save and respects typed damage resistance', () => {
  const { s, c, t, cast } = setup('wild-magic', 5);
  const sp = readySpell({
    ...newSpell('pulse'),
    name: 'Puls',
    kind: 'utility',
    concentration: true,
    durationRounds: 10,
    steps: [
      {
        ...newStep('fx1', 'damage'),
        when: 'start',
        count: 0,
        bonus: 8,
        damage: 'fire',
        save: 'wis',
      },
    ],
  });
  c.spells.push(sp);
  cast(sp.id, 1);
  t.arcana.stone = 'fire';
  let rolls = 0;
  beginTurn(
    s,
    t.id,
    () => 1,
    (n) => {
      if (n === 20) rolls++;
      return 1;
    },
  );
  expect(rolls).toBe(1);
  expect(t.hp.current).toBe(96);
});

import {
  evaluateLogic,
  lockScale,
  scaledStep,
  type Logic,
  type Scale,
} from '../src/shared/spell-logic';
const bySlot: Scale = { mode: 'slot', every: 1, dice: 1, bonus: 0, rounds: 2 };
const logic: Logic = {
  op: 'AND',
  not: false,
  groups: [
    {
      op: 'OR',
      not: false,
      terms: [
        { subject: 'target', field: 'condition', value: 'prone', not: false },
        { subject: 'target', field: 'airborne', not: false },
      ],
    },
    {
      op: 'AND',
      not: true,
      terms: [
        { subject: 'target', field: 'self', not: false },
        { subject: 'caster', field: 'hp', value: 50, not: true },
      ],
    },
  ],
};
it('checks all truth table rows including group, term and root negation', () => {
  for (let mask = 0; mask < 16; mask++) {
    const values = {
      condition: !!(mask & 1),
      airborne: !!(mask & 2),
      self: !!(mask & 4),
      hp: !!(mask & 8),
    };
    const test = (x: { field: string }) => !!values[x.field as keyof typeof values];
    const a = values.condition || values.airborne,
      b = !(values.self && !values.hp);
    expect(evaluateLogic(logic, test)).toBe(a && b);
    expect(evaluateLogic({ ...logic, op: 'OR', not: true }, test)).toBe(!(a || b));
  }
});
it('evaluates a previous hit condition live and scales follow-ups independently after reload', () => {
  const { s, c, t, attack } = setup('wild-magic', 5);
  const sp = decompose('inflict-wounds', 'linked-blow');
  sp.steps = [
    { ...newStep('fx1', 'condition'), when: 'hit', scale: bySlot },
    {
      ...newStep('fx2', 'damage'),
      when: 'hit',
      logic,
      scale: { ...bySlot, mode: 'tier', bonus: 1 },
    },
    { ...newStep('fx3', 'damage'), when: 'after', parent: 'fx1', scale: { ...bySlot, units: 19 } },
    { ...newStep('fx4', 'damage'), when: 'hit', logic: { ...logic, not: true }, bonus: 25 },
  ];
  c.spells.push(sp);
  attack(c, 19, { kind: 'spell', key: sp.id, slotLevel: 3 });
  expect(t.hp.current).toBe(100 - 15 - 7);
  expect(sp.steps[0].scale?.units).toBeUndefined();
  const saved = campaignSchema.parse(s);
  const foe = saved.characters.find((x) => x.id === t.id)!;
  expect(saved.combat.followups?.[0].steps[2].scale?.units).toBe(2);
  saved.combat.effects = saved.combat.effects.filter((e) => e.condition !== 'prone');
  finishSteps(saved, () => 3);
  expect(foe.hp.current).toBe(69);
});
it('locks rank on a zone but evaluates hp and concentration at each pulse', () => {
  const { s, c, t, cast } = setup('wild-magic', 9);
  const sp = decompose('wall', 'hot-line');
  sp.relation = 'enemy';
  sp.steps![1].logic = {
    op: 'AND',
    not: false,
    groups: [
      {
        op: 'AND',
        not: false,
        terms: [
          { subject: 'caster', field: 'concentration', not: false },
          { subject: 'target', field: 'hp', value: 50, not: false },
        ],
      },
    ],
  };
  c.spells.push(sp);
  cast(sp.id, 5, { point: { x: 504, y: 504 }, angle: 0, targetIds: [] });
  const saved = campaignSchema.parse(s),
    foe = saved.characters.find((x) => x.id === t.id)!;
  foe.hp.current = 51;
  pulseSteps(saved, foe, 'end', () => {
    throw Error('unexpected roll');
  });
  foe.hp.current = 50;
  pulseSteps(saved, foe, 'end', () => 2);
  expect(foe.hp.current).toBe(38);
});
it('scales only the bludgeoning part of ice storm and shares the save', () => {
  for (const n of [1, 20]) {
    const { s, c, t, attack } = setup('wild-magic', 9);
    const sp = readySpell(decompose('ice-storm', 'hail'));
    sp.relation = 'enemy';
    c.spells.push(sp);
    attack(c, n, { kind: 'spell', key: sp.id, slotLevel: 5, point: { x: 552, y: 504 } });
    expect(t.hp.current).toBe(n === 1 ? 79 : 90);
    campaignSchema.parse(s);
  }
});
it('uses threshold and interval boundaries and keeps time within schema limits', () => {
  const row = {
    ...newStep('fx1', 'condition'),
    scale: { ...bySlot, mode: 'level' as const, every: 3 },
  };
  expect([1, 3, 4, 7].map((n) => scaledStep(lockScale(row, 1, 1, n)).rounds)).toEqual([1, 1, 3, 5]);
  expect(
    [4, 5, 10, 11, 16, 17].map(
      (n) => scaledStep(lockScale({ ...row, scale: { ...bySlot, mode: 'tier' } }, 1, 1, n)).rounds,
    ),
  ).toEqual([1, 3, 3, 5, 5, 7]);
  expect(scaledStep(lockScale({ ...row, rounds: 599 }, 1, 1, 20)).rounds).toBe(600);
  expect(recipes).toHaveLength(125);
  expect(new Set(recipes.map((s) => s.id)).size).toBe(recipes.length);
});

it('a tagged target receives scaled healing unless the attack blocks healing', () => {
  for (const key of ['fire-bolt', 'chill-touch']) {
    const { c, t, attack } = setup('wild-magic', 5);
    t.hp.current = 60;
    const sp = decompose(key, 'drain');
    sp.steps = [
      {
        ...newStep('fx1', 'heal'),
        when: 'hit',
        scale: { ...bySlot, mode: 'tier', bonus: 1 },
        logic: {
          op: 'AND',
          not: false,
          groups: [
            {
              op: 'AND',
              not: false,
              terms: [
                { subject: 'target', field: 'tag', value: t.creatureType, not: false },
                { subject: 'target', field: 'ally', not: true },
              ],
            },
          ],
        },
      },
    ];
    c.spells.push(sp);
    attack(c, 19, { kind: 'spell', key: sp.id, slotLevel: 0 });
    expect(t.hp.current).toBe(key === 'fire-bolt' ? 61 : 54);
  }
});
it('rolls each ray with its own on-hit effects at cantrip thresholds and higher slots', () => {
  for (const [key, slot, total] of [
    ['eldritch-blast', 0, 8],
    ['scorching-ray', 3, 28],
  ] as const) {
    const { c, t, attack } = setup('wild-magic', 5);
    const sp = decompose(key, 'rays');
    sp.steps = [{ ...newStep('fx1', 'damage'), count: 0, bonus: 1, when: 'hit' }];
    c.spells.push(sp);
    attack(c, 19, { kind: 'spell', key: sp.id, slotLevel: slot });
    expect(t.hp.current).toBe(100 - total);
  }
});

it('web binds on start or own entry, supports strength escape and releases on exit', () => {
  const { s, c, t, cast, b, turn, cmd } = setup('wild-magic', 5);
  const web = readySpell(decompose('web', 'sticky'));
  web.relation = 'enemy';
  c.spells.push(web);
  cast(web.id, 2, { point: { x: b.x, y: b.y }, targetIds: [t.id] });
  const bound = () =>
    s.combat.effects.filter((e) => e.actorId === t.id && e.condition === 'restrained');
  const outside = { x: b.x + 192, y: b.y };
  expect(bound()).toHaveLength(0);
  pulseSteps(s, t, 'enter', () => 1, { from: outside, to: b });
  expect(bound()).toHaveLength(0);
  turn(t);
  pulseSteps(s, t, 'start', () => 1);
  expect(bound()).toHaveLength(1);
  cmd({ kind: 'domain', actorId: t.id, power: { key: 'escapeRoots' } }, () => 20);
  expect(bound()).toHaveLength(0);
  expect(s.combat.actors.find((x) => x.id === t.id)?.action).toBe(false);
  pulseSteps(s, t, 'enter', () => 1, { from: outside, to: b });
  expect(bound()).toHaveLength(1);
  pulseSteps(s, t, 'enter', () => 1, { from: b, to: outside });
  expect(bound()).toHaveLength(0);
});
it('hail survives to end of caster next turn without concentration', () => {
  const { s, c, t, cast, b, cmd } = setup('wild-magic', 7);
  const sp = readySpell(decompose('ice-storm', 'storm'));
  sp.relation = 'enemy';
  c.spells.push(sp);
  cast(sp.id, 4, { point: { x: b.x, y: b.y }, targetIds: [t.id] });
  const cost = () => movementTrace(s.scene, s.combat, b, { x: b.x + 48, y: b.y }).cost;
  expect(cost()).toBe(10);
  expect(c.concentration).toBeFalsy();
  cmd({ kind: 'next' });
  cmd({ kind: 'next' });
  expect(cost()).toBe(10);
  cmd({ kind: 'next' });
  expect(cost()).toBe(5);
});
it('thorn line clips movement and sight, including height, damage, reload and concentration loss', () => {
  const { s, c, t, cast, b } = setup('wild-magic', 11);
  const sp = readySpell(decompose('wall-of-thorns', 'thorns'));
  sp.relation = 'enemy';
  c.spells.push(sp);
  cast(sp.id, 6, { point: { x: b.x - 48, y: b.y }, angle: 0, targetIds: [t.id] });
  const saved = campaignSchema.parse(s);
  const foe = saved.characters.find((x) => x.id === t.id)!;
  const from = { x: b.x, y: b.y - 48 },
    to = { x: b.x, y: b.y + 48 };
  const sight = (altitude: number) =>
    obscuredPath(saved.combat, s.scene.grid.size, { ...from, altitude }, { ...to, altitude });
  expect(sight(0)).toBe(true);
  expect(sight(15)).toBe(false);
  expect(movementTrace(s.scene, saved.combat, from, to).cost).toBeCloseTo(25);
  const hp = foe.hp.current;
  pulseSteps(saved, foe, 'enter', () => 1, { from, to });
  pulseSteps(saved, foe, 'enter', () => 1, { from, to });
  expect(foe.hp.current).toBe(hp - 7);
  pulseSteps(saved, foe, 'end', () => 1);
  expect(foe.hp.current).toBe(hp - 14);
  endConcentration(saved, c.id, 'test');
  expect(sight(0)).toBe(false);
});

it('a flame hit burns only the affected web cell for one round, then frees the target', () => {
  const { s, c, t, b, cast, turn, attack } = setup('wild-magic', 5);
  const sp = readySpell(decompose('web', 'burn-zone'));
  sp.relation = 'enemy';
  c.spells.push(sp);
  cast(sp.id, 2, { point: { x: b.x, y: b.y }, targetIds: [t.id] });
  turn(c);
  attack(c, 19, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(s.combat.concentrations[0].burns).toHaveLength(1);
  const hp = t.hp.current;
  pulseSteps(s, t, 'start', () => 1);
  expect(t.hp.current).toBe(hp - 2);
  s.combat.round++;
  pulseSteps(s, c, 'start', () => 1);
  pulseSteps(s, t, 'start', () => 1);
  expect(t.hp.current).toBe(hp - 2);
  expect(s.combat.effects.some((e) => e.tags.includes('zone-bind'))).toBe(false);
  expect(movementTrace(s.scene, s.combat, b, { x: b.x + 48, y: b.y }).cost).toBeCloseTo(7.5);
  campaignSchema.parse(s);
});
it('a ring leaves the centre open and charges only for crossing its two edges', () => {
  const { s, c, b, cast } = setup('wild-magic', 11);
  const sp = readySpell(decompose('wall-of-thorns', 'ring'));
  Object.assign(sp.targeting, { shape: 'circle', sizeFeet: 10, ring: true, heightFeet: 20 });
  c.spells.push(sp);
  cast(sp.id, 6, { point: { x: b.x, y: b.y }, targetIds: [] });
  const at = (dx: number) => ({ x: b.x + dx, y: b.y });
  expect(obscuredPath(s.combat, 48, at(-20), at(20))).toBe(false);
  expect(obscuredPath(s.combat, 48, at(-144), at(144))).toBe(true);
  expect(movementTrace(s.scene, s.combat, at(-144), at(144)).cost).toBeCloseTo(60);
});

it('a drag across a binding zone has to resolve the entry save inside it', () => {
  const { s, c, t, cast, b } = setup('wild-magic', 5);
  const sp = readySpell(decompose('web', 'sticky'));
  sp.relation = 'enemy';
  c.spells.push(sp);
  cast(sp.id, 2, { point: { x: b.x, y: b.y }, targetIds: [t.id] });
  expect(bindingEntry(s, t, { x: b.x - 192, y: b.y }, { x: b.x + 192, y: b.y })).toMatchObject({
    x: b.x - 96,
    y: b.y,
  });
  expect(bindingEntry(s, c, { x: b.x - 192, y: b.y }, { x: b.x + 192, y: b.y })).toBeUndefined();
});
it('stealth on a forged aura follows the caster and ends on concentration loss', () => {
  const { s, c, t, cast, b } = setup('wild-magic', 5);
  const sp = readySpell(decompose('pass-without-trace', 'shadow'));
  c.spells.push(sp);
  cast(sp.id, 2, { targetIds: [t.id] });
  const active = () => {
    syncEffectState(s);
    return t.modifiers.some((m) => m.id === 'effect:pass-without-trace' && m.value === 10);
  };
  expect(active()).toBe(true);
  b.x += 480;
  expect(active()).toBe(false);
  b.x -= 480;
  expect(active()).toBe(true);
  endConcentration(s, c.id, 'test');
  expect(active()).toBe(false);
});

it('web automatically finds opposed supports, lays flat without them and collapses over a gap', () => {
  const { s, c, t, b, cast, cmd } = setup('wild-magic', 5);
  const sp = readySpell(decompose('web', 'suspended'));
  c.spells.push(sp);
  const point = { x: b.x + 144, y: b.y };
  const area = { ...point, shape: 'cube' as const, sizeFeet: 20, widthFeet: 5, angle: 0 };
  expect(supportFor(s, area, 'auto')).toBe('surface');
  s.combat.zones.push({
    actorId: t.id,
    id: 'pit',
    label: 'Szczelina',
    area,
    spellId: 'terrain-gap',
    expiresRound: null,
  });
  expect(supportFor(s, area, 'auto')).toBe('none');
  for (const i of [-1, 1])
    s.combat.zones.push({
      id: 'stone' + i,
      actorId: t.id,
      spellId: 'terrain-stone',
      area: { ...area, sizeFeet: 5, x: point.x + 96 * i },
      label: 'Filar',
      expiresRound: null,
    });
  expect(supportFor(s, area, 'auto')).toBe('anchored');
  s.combat.zones.splice(1);
  cast(sp.id, 2, { point, targetIds: [] });
  expect(c.concentration).toBeTruthy();
  cmd({ kind: 'next' });
  cmd({ kind: 'next' });
  expect(c.concentration).toBeFalsy();
});
it('targets one empty flammable cell and rejects invalid points without hitting the caster', () => {
  const { s, c, t, b, cast, turn } = setup('wild-magic', 5);
  const web = readySpell(decompose('web', 'nets'));
  c.spells.push(web);
  const point = { x: b.x + 144, y: b.y };
  cast(web.id, 2, { point, targetIds: [] });
  expect(s.combat.concentrations[0].area?.heightFeet).toBe(5);
  turn(c);
  const burn = (x: number) =>
    cast('fire-bolt', 0, { point: { ...point, x }, targetIds: [], igniteCell: true });
  expect(() => burn(point.x + 300)).toThrow(/palnej/);
  expect(() => burn(b.x)).toThrow(/zajęte/);
  burn(point.x);
  expect(s.combat.concentrations[0].burns).toHaveLength(1);
  expect([c.hp.current, t.hp.current]).toEqual([100, 100]);
  turn(c);
  expect(() => burn(point.x)).toThrow(/palnej/);
  campaignSchema.parse(s);
});
it('fireball ignites multiple empty anchored web cells through the normal cast pipeline', () => {
  const { s, c, b, cast, turn } = setup('wild-magic', 5);
  const sp = readySpell(decompose('web', 'web2'));
  c.spells.push(sp);
  const point = { x: b.x + 288, y: b.y };
  cast(sp.id, 2, { point, targetIds: [], support: 'anchored' });
  turn(c);
  cast('fireball', 3, { point, targetIds: [] });
  const k = campaignSchema.parse(s).combat.concentrations[0];
  expect(k.area?.heightFeet).toBe(20);
  expect(k.burns!.length).toBeGreaterThan(10);
  expect(k.burns!.some((x) => (x.top ?? 0) >= 10)).toBe(true);
});
it('forged lock, knock and object manipulation interact on a single door', () => {
  const { s, c, t, cast, turn } = setup('wild-magic', 5);
  t.creatureType = 'object';
  for (const key of ['arcane-lock', 'knock', 'mage-hand'])
    c.spells.push(readySpell(decompose(key, key + '2')));
  cast('arcane-lock2', 2);
  expect(t.objectOpen).toBe(false);
  // Model the same lock made by a different owner. Its creator can always open it.
  s.combat.effects.find((e) => e.tags.includes('power-arcane-lock'))!.sourceId = 'other-owner';
  turn(c);
  expect(() => cast('mage-hand2', 0)).toThrow(/zamknięty magicznie/);
  expect(t.objectOpen).toBe(false);
  turn(c);
  cast('knock2', 2);
  expect(t.objectOpen).toBe(true);
  turn(c);
  cast('mage-hand2', 0);
  expect(t.objectOpen).toBe(false);
});
it('swapping power blocks preserves name and steps, summons share concentration', () => {
  const { s, c, cast } = setup('wild-magic', 7);
  const sp = decompose('comprehend-languages', 'custom-swarm');
  sp.steps = [newStep('fx1', 'heal')];
  const variant = readySpell(withPower({ ...sp, level: 4 }, 'giant-insect'));
  expect(variant.name).toBe(sp.name);
  expect(variant.steps).toEqual(sp.steps);
  expect(variant.effectTags).not.toContain('power-comprehend-languages');
  c.spells.push(variant);
  cast(variant.id, 4, { targetIds: [c.id], powerChoice: '1', powerCount: 2 });
  expect(s.characters.filter((x) => x.summon)).toHaveLength(2);
  endConcentration(s, c.id, 'test');
  expect(s.characters.filter((x) => x.summon)).toHaveLength(0);
});
it('a forged force wall blocks a path only during concentration', () => {
  const { s, c, cast } = setup('wild-magic', 9);
  const sp = readySpell(decompose('wall-of-force', 'barrier'));
  c.spells.push(sp);
  cast(sp.id, 5, { point: { x: 650, y: 504 }, angle: 0, targetIds: [] });
  const blocked = () => crossesWall(s, { x: 720, y: 456 }, { x: 720, y: 552 });
  expect(blocked()).toBe(true);
  endConcentration(s, c.id, 'test');
  expect(blocked()).toBe(false);
});

it.each(powerIds)('casts and persists a renamed %s power from the forge', (key) => {
  const { s, c, t, cast, b } = setup('wild-magic', 15);
  const sp = readySpell(decompose(key, 'custom-' + key));
  sp.name = 'Wariant ' + key;
  c.spells.push(sp);
  if (objectSpells.includes(key)) t.creatureType = 'object';
  if (key === 'awaken') {
    t.creatureType = 'beast';
    t.abilities.int = 2;
  }
  const targetIds =
    sp.targeting.kind === 'self' ? [c.id] : sp.targeting.kind === 'area' ? [] : [t.id];
  cast(sp.id, sp.level, { targetIds, point: { x: b.x + 96, y: b.y }, powerChoice: '0' });
  const saved = campaignSchema.parse(s);
  expect(saved.characters.find((p) => p.id === c.id)?.spells.some((x) => x.id === sp.id)).toBe(
    true,
  );
  if (sp.concentration) expect(c.concentration).toBe(sp.name);
});
it('rechecks automatic supports on caster turn after one pillar disappears', () => {
  const { s, c, t, b, cast, cmd } = setup('wild-magic', 5);
  const sp = readySpell(decompose('web', 'bridge'));
  c.spells.push(sp);
  const point = { x: b.x + 192, y: b.y };
  for (const i of [-1, 1])
    s.combat.zones.push({
      actorId: t.id,
      id: 'column' + i,
      label: 'Filar',
      area: { x: point.x, y: b.y + i * 96, shape: 'cube', angle: 0, widthFeet: 5, sizeFeet: 5 },
      spellId: 'terrain-stone',
      expiresRound: null,
    });
  cast(sp.id, 2, { point, targetIds: [] });
  expect(s.combat.concentrations[0].autoAnchored).toBe(true);
  s.combat.zones.pop();
  cmd({ kind: 'next' });
  cmd({ kind: 'next' });
  expect(s.combat.concentrations[0].area?.heightFeet).toBe(5);
});

it.each([...battleSpells(newStep).map((x) => x.id), 'enlarge-reduce', 'hex', 'thorn-whip'])(
  'casts and persists a forged %s variant',
  (key) => {
    const { s, c, t, b, attack } = setup('wild-magic', 17);
    const sp = readySpell(decompose(key, 'custom-' + key));
    sp.name = 'Wariant ' + key;
    c.spells.push(sp);
    if (key === 'prayer-of-healing' || key === 'foresight') s.combat.active = false;
    if (key === 'color-spray') t.hp.current = 5;
    if (key === 'lesser-restoration') addCondition(s, t.id, 'poisoned', 'Trucizna');
    if (key === 'dominate-person') t.creatureType = 'humanoid';
    const targetIds = sp.targeting.kind === 'self' ? [c.id] : [t.id];
    attack(c, sp.kind === 'attack' ? 19 : 1, {
      kind: 'spell',
      key: sp.id,
      slotLevel: sp.level,
      targetIds,
      point: { x: b.x, y: b.y },
      angle: 0,
    });
    campaignSchema.parse(s);
    if (sp.concentration) expect(c.concentration).toBe(sp.name);
  },
);
it('thunderwave forces a target into an upcast beam without interrupting concentration', () => {
  const { s, c, t, cast, b, turn, attack } = setup('wild-magic', 9);
  const beam = readySpell(decompose('moonbeam', 'beam')),
    wave = readySpell(decompose('thunderwave', 'wave'));
  c.spells.push(beam, wave);
  const x = b.x;
  cast(beam.id, 3, { point: { x: b.x + 144, y: b.y }, targetIds: [] });
  turn(c);
  attack(c, 1, { kind: 'spell', key: wave.id, slotLevel: 1, angle: 0 });
  expect(b.x).toBe(x + 96);
  expect(t.hp.current).toBeLessThan(94);
  const hp = t.hp.current;
  pulseSteps(s, t, 'start', () => 1);
  expect(t.hp.current).toBe(hp - 3);
  endConcentration(s, c.id, 'test');
  pulseSteps(s, t, 'start', () => 1);
  expect(t.hp.current).toBe(hp - 3);
});
it('temporary hp replaces only a smaller pool, survives reload and expires', () => {
  const { s, c, cast, turn } = setup('wild-magic', 7);
  const sp = readySpell(decompose('false-life', 'temp'));
  c.spells.push(sp);
  cast(sp.id, 3, { targetIds: [c.id] });
  expect(c.hp.temp).toBe(17);
  turn(c);
  cast(sp.id, 1, { targetIds: [c.id] });
  expect(c.hp.temp).toBe(17);
  const saved = campaignSchema.parse(s);
  syncEffectState(saved);
  const owner = saved.characters.find((x) => x.id === c.id)!;
  expect(owner.hp.temp).toBe(17);
  saved.combat.effects = [];
  syncEffectState(saved);
  expect(owner.hp.temp).toBe(0);
});
it('stun checks current hp without temp hp and creates a repeat save', () => {
  for (const hp of [150, 151]) {
    const { s, c, t, cast, turn, cmd } = setup('wild-magic', 15);
    const sp = readySpell(decompose('power-word-stun', 'word'));
    c.spells.push(sp);
    t.hp = { current: hp, max: 200, temp: 10 };
    cast(sp.id, 8);
    expect(s.combat.effects.some((e) => e.condition === 'stunned')).toBe(hp === 150);
    if (hp === 150) {
      expect(s.combat.effects.find((e) => e.condition === 'stunned')?.expiresRound).toBeNull();
      turn(t);
      expect(() => movementAllowed(s, t.id)).toThrow();
      cmd({ kind: 'next' });
      expect(s.combat.checks.some((x) => x.ability === 'con' && x.condition === 'stunned')).toBe(
        true,
      );
    }
  }
});
it('healing clears two senses while lesser restoration removes just the selected one', () => {
  const { s, c, t, cast, turn } = setup('wild-magic', 15);
  const lesser = readySpell(decompose('lesser-restoration', 'restore')),
    heal = readySpell(decompose('heal', 'heal2'));
  c.spells.push(lesser, heal);
  t.hp.current = 5;
  addCondition(s, t.id, 'blinded', 'A');
  addCondition(s, t.id, 'deafened', 'B');
  addCondition(s, t.id, 'poisoned', 'C');
  cast(lesser.id, 2, { powerChoice: 'poisoned' });
  expect(s.combat.effects.map((e) => e.condition)).toEqual(['blinded', 'deafened']);
  turn(c);
  cast(heal.id, 7);
  expect(t.hp.current).toBe(85);
  expect(s.combat.effects).toHaveLength(0);
});
it('cloud drifts once per caster turn, preserving the point on reload', () => {
  const { s, c, b, cast, cmd, turn } = setup('wild-magic', 11);
  const sp = readySpell(decompose('cloudkill', 'cloud'));
  c.spells.push(sp);
  const x = b.x + 240;
  cast(sp.id, 5, { point: { x, y: b.y }, targetIds: [] });
  cmd({ kind: 'next' });
  cmd({ kind: 'next' });
  turn(c);
  expect(campaignSchema.parse(s).combat.concentrations[0].area?.x).toBe(x + 96);
});
it('acid splash enforces target separation', () => {
  const { c, t, b, cast } = setup('wild-magic', 5);
  const sp = readySpell(decompose('acid-splash', 'acid'));
  c.spells.push(sp);
  b.x += 48;
  expect(() => cast(sp.id, 0, { targetIds: [t.id, c.id] })).toThrow(/odległości/);
});

it.each([true, false])('optional pull respects cast decision %s', (thornPull) => {
  const { c, b, t, attack } = setup('wild-magic', 5);
  const sp = readySpell(decompose('thorn-whip', 'custom-whip'));
  c.spells.push(sp);
  b.x += 144;
  const x = b.x;
  attack(c, 19, { kind: 'spell', key: sp.id, slotLevel: 0, targetIds: [t.id], thornPull });
  expect(b.x).toBe(x - (thornPull ? 96 : 0));
});

it('cleansing a linked condition triggers its successor exactly once', () => {
  const { s, c, cast, turn } = setup('wild-magic', 7);
  const mark = decompose('false-life', 'mark');
  mark.steps = [
    { ...newStep('fx1', 'condition'), condition: 'poisoned' },
    { ...newStep('fx2', 'heal'), when: 'after', parent: 'fx1', count: 0, bonus: 4 },
  ];
  const cure = readySpell(decompose('lesser-restoration', 'cure'));
  c.spells.push(readySpell(mark), cure);
  c.hp.current = 8;
  cast(mark.id, 1, { targetIds: [c.id] });
  expect(s.combat.effects.some((e) => e.condition === 'poisoned')).toBe(true);
  turn(c);
  cast(cure.id, 2, { targetIds: [c.id], powerChoice: 'poisoned' });
  finishSteps(s);
  expect(c.hp.current).toBe(12);
});

it('each removal block has its own validated choice', () => {
  const { s, c, t, cast } = setup('wild-magic', 7);
  const cure = decompose('lesser-restoration', 'double-cure');
  cure.steps = [
    { ...newStep('fx1', 'cleanse'), condition: 'blinded', choices: ['poisoned'] },
    { ...newStep('fx2', 'cleanse'), condition: 'deafened', choices: ['paralyzed'] },
  ];
  c.spells.push(readySpell(cure));
  for (const k of ['blinded', 'deafened', 'poisoned', 'paralyzed'] as const)
    addCondition(s, t.id, k, k);
  expect(() => cast(cure.id, 2, { stepChoices: { fx1: 'paralyzed' } })).toThrow(/stan/);
  cast(cure.id, 2, { stepChoices: { fx1: 'poisoned', fx2: 'paralyzed' } });
  expect(s.combat.effects.map((e) => e.condition)).toEqual(['blinded', 'deafened']);
});

it('relocates the beam without immediate damage, preserves scale and charges one action', () => {
  const { s, c, t, b, cast, turn } = setup('wild-magic', 9);
  const sp = readySpell(decompose('moonbeam', 'movable'));
  c.spells.push(sp);
  cast(sp.id, 3, { point: { x: b.x + 144, y: b.y }, targetIds: [] });
  const k = s.combat.concentrations[0],
    move = (x: number) => directPower(s, c, '', k.id, () => 1, { x, y: b.y });
  expect(() => move(b.x)).toThrow();
  turn();
  expect(() => move(b.x + 900)).toThrow();
  const hp = t.hp.current;
  move(b.x);
  expect(t.hp.current).toBe(hp);
  expect(() => move(b.x + 48)).toThrow();
  pulseSteps(s, t, 'start', () => 1);
  expect(t.hp.current).toBe(hp - 3);
  endConcentration(s, c.id);
  turn();
  expect(() => move(b.x)).toThrow();
});
it('killed humanoid rises once after reload under permanent control', () => {
  const { s, c, t, b, attack, turn } = setup('wild-magic', 15);
  const sp = readySpell(decompose('finger-of-death', 'finger'));
  c.spells.push(sp);
  b.kind = 'creature';
  t.creatureType = 'humanoid';
  t.hp.current = 3;
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 7 });
  expect(t.pendingRise?.casterId).toBe(c.id);
  expect(t.lifeState).toBe('dead');
  Object.assign(s, campaignSchema.parse(s));
  turn();
  advanceUndeadTime(s, 1441);
  const zombies = s.characters.filter((v) => v.undeadControl?.permanent);
  expect(zombies).toHaveLength(1);
  expect(zombies[0].ownerId).toBe(c.ownerId);
  expect(s.combat.actors.some((v) => v.id === zombies[0].id)).toBe(true);
  turn();
  expect(s.characters.filter((v) => v.undeadControl)).toHaveLength(1);
  campaignSchema.parse(s);
});
it.each(['object', 'humanoid'] as const)('dust leaves no reusable corpse %s', (type) => {
  const { s, c, t, b, attack } = setup('wild-magic', 15);
  const sp = readySpell(decompose('disintegrate', 'dust'));
  c.spells.push(sp);
  t.creatureType = type;
  t.hp.current = type === 'object' ? 100 : 4;
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 6 });
  expect(t.remains).toBe('dust');
  expect(b.visible).toBe(false);
  expect(t.lifeState).toBe('dead');
  campaignSchema.parse(s);
});
it('force barrier is a separate target and consumes the slot', () => {
  const { s, c, t, b, cast } = setup('wild-magic', 15);
  const sp = readySpell(decompose('disintegrate', 'dust'));
  c.spells.push(sp);
  s.combat.concentrations.push({
    id: 'barrier',
    actorId: t.id,
    label: 'Mur',
    spellId: 'wall-of-force',
    expiresRound: 6,
    targetIds: [],
    area: { x: b.x, y: b.y, shape: 'line', angle: 0, sizeFeet: 30, widthFeet: 5 },
  });
  t.concentration = 'Mur';
  const before = c.slots[5].remaining;
  cast(sp.id, 6, { targetIds: [], wallId: 'barrier' });
  expect(s.combat.concentrations).toHaveLength(0);
  expect(c.slots[5].remaining).toBe(before - 1);
});

it.each(['power-word-kill', 'disintegrate'])('death ward stops %s exactly once', (key) => {
  const { s, c, t, attack, cast, turn } = setup('wild-magic', 20);
  const ward = readySpell(decompose('death-ward', 'guard')),
    spell = readySpell(decompose(key, 'destroy'));
  c.spells.push(ward, spell);
  t.hp.current = 5;
  cast(ward.id, 4);
  turn();
  attack(c, 1, { kind: 'spell', key: spell.id, slotLevel: spell.level });
  expect(t.hp.current).toBe(key === 'disintegrate' ? 1 : 5);
  expect(t.remains).toBeUndefined();
  expect(s.combat.effects.some((e) => e.tags.includes('ward-death'))).toBe(false);
  turn();
  receiveDamage(s, t, 200);
  expect(t.lifeState).toBe('dead');
});
it('independent darkvision, shield, energy resistance and immunity survive a save and end selectively', () => {
  const { s, c, t, cast, turn } = setup('wild-magic', 20);
  const ac = armorClass(t);
  for (const key of ['darkvision', 'mind-blank', 'shield-of-faith', 'protection-from-energy']) {
    const sp = readySpell(decompose(key, 'test-' + key));
    c.spells.push(sp);
    turn();
    cast(sp.id, sp.level, { energyType: 'cold' });
    syncEffectState(s);
    if (key === 'shield-of-faith') expect(armorClass(t)).toBe(ac + 2);
  }
  const target = campaignSchema.parse(s).characters.find((v) => v.id === t.id)!;
  expect(armorClass(target)).toBe(ac);
  expect(darkvisionFeet(target)).toBeGreaterThanOrEqual(60);
  expect(damageAdjustment(target, 13, 'cold', true).amount).toBe(6);
  expect(damageAdjustment(target, 13, 'psychic', true).amount).toBe(0);
  endConcentration(s, c.id);
  syncEffectState(s);
  expect(damageAdjustment(t, 13, 'cold', true).amount).toBe(13);
});
it('heroism gives temporary hp on the target turn and removes them on loss of concentration', () => {
  const { s, c, t, cast, turn } = setup('wild-magic', 7);
  c.spellAbility = 'cha';
  c.abilities.cha = 18;
  const sp = readySpell(decompose('heroism', 'hero'));
  c.spells.push(sp);
  cast(sp.id, 1);
  turn(t);
  syncEffectState(s);
  expect(t.hp.temp).toBeGreaterThan(0);
  endConcentration(s, c.id);
  syncEffectState(s);
  expect(t.hp.temp).toBe(0);
});
it('hypnotic incapacitation ends on damage', () => {
  const { s, c, t, b, attack } = setup('wild-magic', 7);
  const sp = readySpell(decompose('hypnotic-pattern', 'pattern'));
  c.spells.push(sp);
  b.x += 240;
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 3, point: { x: b.x, y: b.y } });
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'incapacitated')).toBe(
    true,
  );
  receiveDamage(s, t, 2);
  expect(s.combat.effects.filter((e) => e.actorId === t.id)).toHaveLength(0);
});
it('spare the dying stabilizes without healing or raising', () => {
  const { c, t, cast } = setup('wild-magic', 7);
  const sp = readySpell(decompose('spare-the-dying', 'stable'));
  c.spells.push(sp);
  t.hp.current = 0;
  t.lifeState = 'unconscious';
  t.deathSaves.failures = 2;
  cast(sp.id, 0);
  expect(t.deathSaves.stable).toBe(true);
  expect(t.hp.current).toBe(0);
});

it('grease retains independent pulses alongside a moving concentration spell', () => {
  const { s, c, t, b, cast, turn } = setup('wild-magic', 7);
  const grease = readySpell(decompose('grease', 'oil')),
    beam = readySpell(decompose('moonbeam', 'beam'));
  c.spells.push(grease, beam);
  cast(beam.id, 2, { point: { x: b.x + 300, y: b.y }, targetIds: [] });
  turn();
  cast(grease.id, 1, { point: { x: b.x + 144, y: b.y }, targetIds: [] });
  expect(s.combat.concentrations[0].label).toBe(beam.name);
  const saved = campaignSchema.parse(s);
  const v = saved.characters.find((x) => x.id === t.id)!;
  pulseSteps(saved, v, 'enter', () => 1, { from: b, to: { x: b.x + 144, y: b.y } });
  expect(
    saved.combat.effects.some(
      (e) => e.actorId === v.id && e.condition === 'prone' && !e.concentrationId,
    ),
  ).toBe(true);
});

it.each(['beast', 'unconscious'] as const)('no zombie from %s', (scenario) => {
  const { s, c, t, b, attack, turn } = setup('wild-magic', 15);
  const sp = readySpell(decompose('finger-of-death', 'finger'));
  c.spells.push(sp);
  b.kind = scenario === 'beast' ? 'creature' : 'hero';
  t.creatureType = scenario === 'beast' ? 'beast' : 'humanoid';
  t.hp = { current: 4, max: 120, temp: 0 };
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 7 });
  expect(t.lifeState).toBe(scenario === 'beast' ? 'dead' : 'unconscious');
  expect(t.pendingRise).toBeUndefined();
  turn();
  expect(s.characters).toHaveLength(2);
});
it('successful save prevents dust and leaves inventory intact', () => {
  const { c, t, b, attack } = setup('wild-magic', 15);
  const sp = readySpell(decompose('disintegrate', 'dust'));
  c.spells.push(sp);
  t.hp.current = 1;
  t.abilities.dex = 22;
  attack(c, 20, { kind: 'spell', key: sp.id, slotLevel: 6 });
  expect(t.hp.current).toBe(1);
  expect(b.visible).toBe(true);
});
it('a protected object is not consumed and a huge one only loses a section', () => {
  const { c, t, b, cast } = setup('wild-magic', 15);
  const sp = readySpell(decompose('disintegrate', 'dust'));
  c.spells.push(sp);
  t.creatureType = 'object';
  t.features.push(
    featureSchema.parse({
      name: 'Relikt',
      id: 'relic',
      description: 'Ochrona',
      enabled: true,
      tags: ['magical'],
    }),
  );
  const slots = c.slots[5].remaining;
  expect(() => cast(sp.id, 6)).toThrow(/chroniony/);
  expect(c.slots[5].remaining).toBe(slots);
  t.features = [];
  t.size = 'huge';
  cast(sp.id, 6);
  expect(b.visible).toBe(true);
  expect(t.notes).toContain('Ubytek 10');
});
it('a custom death rider can create a skeleton with a bow instead', () => {
  const { s, c, t, b, attack, turn } = setup('wild-magic', 15);
  const sp = readySpell(decompose('finger-of-death', 'bone'));
  sp.effectTags = ['raise-skeleton'];
  c.spells.push(sp);
  t.creatureType = 'humanoid';
  t.hp.current = 1;
  b.kind = 'creature';
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 7 });
  turn();
  expect(
    s.characters
      .find((v) => v.undeadControl?.permanent)
      ?.weapons.some((w) => w.id === 'skeleton-bow'),
  ).toBe(true);
});

it('two joined 10-foot cuts open a passage but preserve the upper floor and adjacent stone', () => {
  const { s, c, t, b, a, cast, turn } = setup('wild-magic', 17);
  const sp = readySpell(decompose('disintegrate', 'excavate'));
  c.spells.push(sp);
  t.creatureType = 'object';
  t.size = 'gargantuan';
  t.objectOpen = false;
  b.x = a.x + 192;
  b.y = a.y + 48;
  const end = { x: b.x + 144, y: a.y };
  cast(sp.id, 6, { cut: { x: 0, y: 0, z: 0 } });
  expect(() => spendMovement(s, c.id, a, end)).toThrow(/blokuje/);
  expect(shotBlocked(s, a, end)).toBe(true);
  turn();
  cast(sp.id, 7, { cut: { x: 2, y: 0, z: 0 } });
  const loaded = campaignSchema.parse(s);
  loaded.combat.active = false;
  expect(shotBlocked(loaded, a, end)).toBe(false);
  expect(shotBlocked(loaded, { ...a, altitude: 12 }, { ...end, altitude: 12 })).toBe(true);
  expect(() => spendMovement(loaded, c.id, a, end)).not.toThrow();
  expect(() => spendMovement(loaded, c.id, { ...a, y: a.y + 96 }, { ...end, y: a.y + 96 })).toThrow(
    /blokuje/,
  );
});
it('laughter saves on each damaging event with advantage and drops pending checks on success', () => {
  const { s, c, t, attack, dm } = setup('wild-magic', 7);
  const sp = readySpell(decompose('hideous-laughter', 'laugh'));
  c.spells.push(sp);
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 1 });
  receiveDamage(s, t, 0);
  expect(s.combat.checks.filter((q) => q.advantage)).toHaveLength(0);
  receiveDamage(s, t, 2);
  receiveDamage(s, t, 3);
  const checks = s.combat.checks.filter((q) => q.advantage);
  expect(checks).toHaveLength(2);
  const dice = [1, 20];
  resolveCheck(s, dm, checks[0].id, 'normal', 'roll', () => dice.shift()!);
  expect(dice).toHaveLength(0);
  expect(s.combat.effects.some((e) => e.condition === 'incapacitated')).toBe(false);
  expect(s.combat.checks.some((q) => q.id === checks[1].id)).toBe(false);
  expect(c.concentration).toBeFalsy();
});
it('laughter skips low intelligence targets', () => {
  const { s, c, t, attack } = setup('wild-magic', 7);
  t.abilities.int = 4;
  const sp = readySpell(decompose('hideous-laughter', 'laugh'));
  c.spells.push(sp);
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 1 });
  expect(s.combat.effects.some((e) => e.actorId === t.id)).toBe(false);
});
it.each([0, 20])('wind wall checks missile height %i', (height) => {
  const { s, c, t, a, b, attack } = setup('wild-magic', 7);
  b.x = a.x + 192;
  a.altitude = height;
  b.altitude = height;
  s.combat.concentrations.push({
    id: 'wind',
    label: 'Mur',
    actorId: t.id,
    expiresRound: 9,
    targetIds: [],
    tags: ['block-missiles'],
    area: {
      shape: 'line',
      angle: Math.PI / 2,
      x: a.x + 96,
      y: a.y - 48,
      widthFeet: 5,
      sizeFeet: 50,
      heightFeet: 15,
    },
  });
  c.weapons.push({
    id: 'shot',
    name: 'Pocisk',
    ranged: true,
    ability: 'dex',
    proficient: true,
    equipped: true,
    range: '80/320',
    attackBonus: 5,
    damage: { count: 1, sides: '6', bonus: 0, type: 'piercing' },
  });
  const hp = t.hp.current;
  attack(c, 19, { key: 'shot' });
  expect(t.hp.current < hp).toBe(height > 0);
});

it('silence blocks verbal casting and thunder only while inside', () => {
  const { s, c, t, b, cast, turn } = setup('wild-magic', 9);
  const sp = readySpell(decompose('silence', 'quiet'));
  c.spells.push(sp);
  cast(sp.id, 2, { point: { x: b.x, y: b.y }, targetIds: [] });
  turn();
  syncEffectState(s);
  expect(damageAdjustment(t, 10, 'thunder', true).amount).toBe(0);
  expect(() => cast('fire-bolt', 0)).toThrow(/Cisza/);
  b.x += 288;
  syncEffectState(s);
  expect(damageAdjustment(t, 10, 'thunder', true).amount).toBe(10);
});
it('independent lamp and speed persist after a concentration spell ends', () => {
  const { s, c, t, cast, turn } = setup('wild-magic', 9);
  const base = effectiveSpeed(t, s.combat);
  for (const key of ['daylight', 'longstrider', 'guidance']) {
    const sp = readySpell(decompose(key, 'custom-' + key));
    c.spells.push(sp);
    turn();
    cast(sp.id, sp.level);
  }
  endConcentration(s, c.id);
  syncEffectState(s);
  expect(lightRadii(t)).toEqual({ bright: 60, outer: 120 });
  expect(effectiveSpeed(t, s.combat)).toBe(base + 10);
});
it('a skill boost is consumed only by the next ability check', () => {
  const { c, s, cast, attack } = setup('wild-magic', 9);
  const sp = readySpell(decompose('guidance', 'boost'));
  c.spells.push(sp);
  cast(sp.id, 0, { targetIds: [c.id] });
  attack(c, 10, { kind: 'save', key: 'dex', targetIds: [] });
  expect(c.concentration).toBeTruthy();
  const test = () => attack(c, 10, { kind: 'ability', key: 'dex', targetIds: [] }).roll!.result;
  const first = test();
  expect(first - test()).toBe(3);
  expect(s.combat.concentrations).toHaveLength(0);
});
it.each(['hunter-s-mark', 'divine-favor', 'hex'])(
  'weapon riders from a renamed %s expire with concentration',
  (key) => {
    const { c, t, cast, s, attack, turn } = setup('wild-magic', 7);
    const sp = readySpell(decompose(key, 'custom-' + key));
    c.spells.push(sp);
    cast(sp.id, 1, { targetIds: [key === 'divine-favor' ? c.id : t.id] });
    turn();
    const first = attack(c, 19).action!.parts.length;
    endConcentration(s, c.id);
    turn();
    expect(attack(c, 19).action!.parts.length).toBe(first - 1);
  },
);

it('custom on-hit dice survive reload and only apply to the caster against the mark', () => {
  const { s, c, cast, attack, turn } = setup('wild-magic', 9);
  const sp = readySpell(decompose('hunter-s-mark', 'frost-mark'));
  sp.effectTags = ['onhit-marked-2-8-cold'];
  c.spells.push(sp);
  cast(sp.id, 1);
  Object.assign(s, campaignSchema.parse(s));
  turn();
  expect(attack(c, 19).action?.parts).toContainEqual({
    count: 2,
    sides: '8',
    type: 'cold',
    bonus: 0,
  });
});

it('a forged wall spends arrows without damage, passes a fire bolt, then releases the line', () => {
  const { s, c, t, a, b, cast, turn, attack } = setup('wild-magic', 9);
  const sp = readySpell(decompose('wind-wall', 'breeze'));
  c.spells.push(sp);
  b.x = a.x + 192;
  cast(sp.id, 3, { targetIds: [], point: { x: a.x + 96, y: a.y - 48 }, angle: Math.PI / 2 });
  const arrow = inventoryItemSchema.parse({
    id: 'arrow',
    name: 'Arrow',
    quantity: 3,
    location: 'equipment',
    ammo: { kind: 'arrows', attackBonus: 1, magical: true },
  });
  c.inventory.push(arrow);
  c.weapons.push({
    id: 'bow',
    name: 'Bow',
    ability: 'dex',
    proficient: true,
    equipped: true,
    magical: true,
    ammunition: 'arrows',
    attackBonus: 5,
    range: '80/320',
    damage: { count: 1, sides: '6', bonus: 0, type: 'piercing' },
  });
  turn();
  const hp = t.hp.current;
  attack(c, 19, { key: 'bow', ammoId: 'arrow' });
  expect(t.hp.current).toBe(hp);
  expect(arrow.quantity).toBe(2);
  turn();
  attack(c, 19, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(t.hp.current).toBeLessThan(hp);
  const after = t.hp.current;
  endConcentration(s, c.id);
  turn();
  attack(c, 19, { key: 'bow', ammoId: 'arrow' });
  expect(t.hp.current).toBeLessThan(after);
});
it('laughter damage save failure leaves the ordinary end save in place', () => {
  const { s, c, t, attack, dm, turn, cmd } = setup('wild-magic', 7);
  const sp = readySpell(decompose('hideous-laughter', 'laugh'));
  c.spells.push(sp);
  attack(c, 1, { kind: 'spell', key: sp.id, slotLevel: 1 });
  turn(t);
  receiveDamage(s, t, 1);
  const q = s.combat.checks.find((q) => q.advantage)!;
  resolveCheck(s, dm, q.id, 'normal', 'roll', () => 1);
  cmd({ kind: 'next' });
  const pending = s.combat.checks.filter((r) => r.effectId === q.effectId && r.success === null);
  expect(pending).toHaveLength(1);
  expect(pending[0].advantage).toBeFalsy();
});
