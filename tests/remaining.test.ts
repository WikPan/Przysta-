import { it, expect } from 'vitest';
import { setup } from './subclass-fixture';
import { campaignSchema } from '../src/shared/model';
import { receiveDamage, addCondition } from '../src/server/combat-rules';
import { offerOpportunity } from '../src/server/opportunity';
import { applySurge } from '../src/server/origin-rules';
import { wildShape } from '../src/server/wild-shape';
const spawn = { points: [{ x: 648, y: 504 }] };
it('echo position, attack action and a single extra attack, save and disappearance', () => {
  const { s, c, t, b, use, attack, pool, turn, cmd } = setup('echo-knight', 5);
  b.x = 696;
  use('projection', spawn);
  const e = s.characters.at(-1)!;
  expect(e.summon?.projection).toBe(true);
  expect(e.armor.base).toBe(17);
  expect(() => attack()).toThrow();
  attack(c, 15, { deliveryId: e.id });
  attack(c, 15, { deliveryId: e.id, unleash: true });
  expect(t.hp.current).toBe(94);
  expect(() => attack(c, 15, { deliveryId: e.id, unleash: true })).toThrow();
  expect(pool('unleash-incarnation')).toBe(0);
  campaignSchema.parse(s);
  turn();
  use('projection', { choice: 'swap' });
  expect(s.combat.actors.find((x) => x.id === c.id)?.moved).toBe(15);
  use('projection', { choice: 'move', points: [{ x: 264, y: 504 }] });
  cmd({ kind: 'next' });
  expect(s.characters.includes(e)).toBe(false);
});
it('duality, prevention of conditions, reclaim and competing reactions', () => {
  const { c, s, t, use, attack, pool } = setup('echo-knight');
  use('projection', { points: [...spawn.points, { x: 504, y: 456 }] });
  const [one, two] = s.characters.slice(-2);
  expect(addCondition(s, one.id, 'prone', 'Test', c.id)).toBe(false);
  use('projectionLife', { mode: 'on' });
  use('projectionGuard', { mode: 'on', targets: [{ id: t.id }] });
  const actor = s.combat.actors.find((a) => a.id === c.id)!;
  expect(actor.reaction).toBe(true);
  const before = t.hp.current;
  attack(c, 20);
  expect(actor.reaction).toBe(false);
  expect(t.hp.current).toBe(before);
  expect(c.hp.temp).toBeGreaterThan(0);
  expect(s.characters.includes(one)).toBe(false);
  expect(s.characters.includes(two)).toBe(true);
  expect(pool('projectionGuard')).toBe(0);
  campaignSchema.parse(s);
});
it('an enemy leaving the echo opens an opportunity only for its owner', () => {
  const { s, c, t, b, use, attack } = setup('echo-knight', 5);
  b.x = 696;
  use('projection', spawn);
  expect(offerOpportunity(s, t.id, b, { x: 792, y: 504 }, 10)).toBe(true);
  const o = s.combat.opportunities![0];
  expect(o.projectionId).toBe(s.characters.at(-1)!.id);
  attack(c, 15, { opportunityId: o.id });
  expect(t.hp.current).toBe(97);
});

it('seven missiles validate allocation and respect shield per target', () => {
  const { s, c, t, use } = setup('wild-magic', 5);
  applySurge(
    s,
    c,
    9,
    () => 1,
    () => 1,
  );
  applySurge(
    s,
    c,
    51,
    () => 1,
    () => 1,
  );
  const send = (amount: number) =>
    use('surge', {
      choice: 'wild-missiles',
      targets: [
        { id: c.id, amount: 2 },
        { id: t.id, amount },
      ],
    });
  const hp = c.hp.current;
  expect(() => send(6)).toThrow();
  send(5);
  expect(c.hp.current).toBe(hp);
  expect(t.hp.current).toBe(80);
  expect(() => send(5)).toThrow();
  campaignSchema.parse(s);
});
it('polymorph respects wisdom and carries excess damage without voluntary revert', () => {
  const { s, c } = setup('wild-magic', 5);
  const hp = c.hp.current;
  applySurge(
    s,
    c,
    77,
    () => 1,
    () => 20,
  );
  expect(c.wildShape).toBeFalsy();
  applySurge(
    s,
    c,
    78,
    () => 1,
    () => 1,
  );
  expect(c.wildShape?.formId).toBe('sheep');
  expect(() => wildShape(s, c, 'revert')).toThrow();
  campaignSchema.parse(s);
  receiveDamage(s, c, 7, () => 1, 'slashing');
  expect(c.hp.current).toBe(hp - 3);
  expect(c.wildShape).toBeFalsy();
});
it('mirror consumes a duplicate and prevents damage and smite expenditure', () => {
  const { s, c, t, attack } = setup('devotion', 5);
  applySurge(
    s,
    t,
    85,
    () => 1,
    () => 1,
  );
  attack(c, 18, { smiteSlot: 1 });
  expect(t.hp.current).toBe(100);
  expect(c.slots[0].remaining).toBe(4);
  expect(s.combat.effects.filter((e) => e.tags.includes('mirror'))).toHaveLength(2);
});
it('glow blinds only creatures that start adjacent, confusion denies reactions and can end', () => {
  const { s, c, t, turn, cmd } = setup('wild-magic', 5);
  applySurge(
    s,
    c,
    75,
    () => 1,
    () => 1,
  );
  applySurge(
    s,
    c,
    13,
    () => 1,
    () => 1,
  );
  turn(t);
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'blinded')).toBe(true);
  expect(s.combat.actors.find((a) => a.id === t.id)?.reaction).toBe(false);
  cmd({ kind: 'next' }, () => 20);
  expect(
    s.combat.effects.some(
      (e) => e.actorId === t.id && e.tags.some((k) => k.startsWith('confusion-')),
    ),
  ).toBe(false);
});
it('grease, fog, enlargement and flight have persistent mechanical state', () => {
  const { s, c, t, b } = setup('wild-magic', 5);
  for (const n of [19, 63, 93, 87])
    applySurge(
      s,
      c,
      n,
      () => 2,
      () => 1,
    );
  expect(s.combat.zones.map((z) => z.spellId)).toEqual(['dose-grease', 'wild-fog']);
  expect(t.flight.active && b.flying).toBe(true);
  expect(s.combat.effects.some((e) => e.condition === 'enlarged')).toBe(true);
  campaignSchema.parse(s);
});
it('mammoth knocks down only after straight movement and spends a bonus on trample', () => {
  const { s, c, t, attack, a, b, turn } = setup('moon', 18);
  wildShape(s, c, 'mammoth');
  turn();
  const actor = s.combat.actors.find((v) => v.id === c.id)!;
  actor.walked = 20;
  a.x += 192;
  b.x += 192;
  attack(c, 12, { key: 'beast-attack' });
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'prone')).toBe(true);
  attack(c, 12, { key: 'beast-attack', trample: true });
  expect(actor.bonus).toBe(false);
  expect(t.hp.current).toBeLessThan(75);
  campaignSchema.parse(s);
});
it('boar endurance cannot trigger twice from one pool', () => {
  const { s, c } = setup('moon', 6);
  wildShape(s, c, 'giant-boar');
  c.wildShape!.hp = 2;
  const hp = c.hp.current;
  receiveDamage(s, c, 7);
  expect(c.wildShape?.hp).toBe(1);
  expect(c.hp.current).toBe(hp);
  receiveDamage(s, c, 3);
  expect(c.wildShape).toBeFalsy();
  expect(c.hp.current).toBe(hp - 2);
});

it('vortex hits nearby creatures, displaces and locks until recharge', () => {
  const { s, c, t, b, use } = setup('moon', 12);
  wildShape(s, c, 'element-air');
  const x = b.x;
  use('elements');
  expect(t.hp.current).toBe(89);
  expect(b.x).toBeGreaterThan(x);
  expect(c.turnUses.vortex).toBe('spent');
  expect(() => use('elements')).toThrow();
  campaignSchema.parse(s);
});
it('wild guests occupy separate spaces and expire after ten rounds', async () => {
  const { advanceItemSummons } = await import('../src/server/entity-lifecycle');
  const { s, c } = setup('wild-magic', 5);
  applySurge(
    s,
    c,
    37,
    () => 4,
    () => 1,
  );
  expect(s.characters.filter((v) => v.summon?.wildGuest)).toHaveLength(4);
  expect(new Set(s.scene.tokens.map((t) => t.x + ',' + t.y)).size).toBe(6);
  campaignSchema.parse(s);
  advanceItemSummons(s, 10);
  expect(s.characters.length).toBe(2);
  expect(s.combat.actors.length).toBe(2);
});
it('the maneuvered ally does not provoke the hit foe but still provokes its neighbour', () => {
  const { s, c, t, b } = setup('battle-master', 5, { maneuvers: ['Maneuvering Attack'] });
  const copy = structuredClone(c);
  copy.id = 'other';
  s.characters.push(copy);
  s.scene.tokens.push({
    ...s.scene.tokens.find((x) => x.id === c.id)!,
    id: copy.id,
    x: b.x,
    y: b.y + 48,
  });
  s.combat.actors.push({ ...s.combat.actors.find((x) => x.id === c.id)!, id: copy.id });
  expect(offerOpportunity(s, t.id, b, { x: b.x + 96, y: b.y }, 0, false, c.id)).toBe(true);
  expect(s.combat.opportunities?.map((v) => v.actorId)).toEqual([copy.id]);
});
it('Avatar extends the tether, breaking it restores senses and no temporary HP', () => {
  const { s, c, use, cmd, turn } = setup('echo-knight', 15);
  use('projection', spawn);
  use('projectionSight');
  use('projectionLife', { mode: 'on' });
  use('projection', { choice: 'move', points: [{ x: 888, y: 504 }] });
  cmd({ kind: 'next' });
  expect(s.characters.length).toBe(3);
  turn();
  use('projectionSight');
  cmd({ kind: 'next' });
  expect(s.characters.length).toBe(2);
  expect(c.hp.temp).toBe(0);
  expect(s.combat.effects.some((e) => e.tags.includes('avatar-sight'))).toBe(false);
});

it('confusion rolls a real weapon attack and then locks the action', async () => {
  const { originTurn } = await import('../src/server/origin-rules');
  const { s, c, t } = setup('wild-magic', 5);
  applySurge(
    s,
    c,
    13,
    () => 1,
    () => 1,
  );
  originTurn(
    s,
    c,
    () => 17,
    (n) => (n === 10 ? 7 : n === 1 ? 1 : 3),
  );
  expect(t.hp.current).toBe(97);
  expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(false);
});
it('ranged origin changes prone advantage and a disabled owner loses the echo', () => {
  const { s, c, t, b, use, attack } = setup('echo-knight', 5);
  b.x = 696;
  use('projection', spawn);
  const e = s.characters.at(-1)!;
  addCondition(s, t.id, 'prone', 'Test');
  expect(attack(c, 14, { deliveryId: e.id }).roll?.mode).toBe('advantage');
  addCondition(s, c.id, 'stunned', 'Test');
  expect(s.characters.includes(e)).toBe(false);
});

it('confused movement provokes a reaction and remains paused until it is resolved', async () => {
  const { originTurn } = await import('../src/server/origin-rules');
  const { s, c, t, a } = setup('wild-magic', 5);
  t.abilities.wis = 20;
  t.saveProficiencies = ['wis'];
  applySurge(
    s,
    c,
    13,
    () => 1,
    () => 13,
  );
  expect(
    s.combat.effects
      .filter((e) => e.tags.some((t) => t.startsWith('confusion-')))
      .map((e) => e.actorId),
  ).toEqual([c.id]);
  originTurn(
    s,
    c,
    () => 15,
    (n) => (n === 8 ? 5 : 1),
  );
  expect(s.combat.opportunities?.[0].actorId).toBe(t.id);
  expect(s.combat.pendingMovement?.actorId).toBe(c.id);
  expect(a.x).toBe(504);
  expect(s.combat.pendingMovement!.to.x).toBeLessThan(504);
  campaignSchema.parse(s);
});
