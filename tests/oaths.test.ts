import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

import { combatCommandSchema } from '../src/server/combat-actions';

import { spellLibrary } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { applyProgression } from '../src/shared/rule-packs';

import { campaignSchema } from '../src/shared/model';

import { powerList } from '../src/shared/domain-powers';

import { setup } from './subclass-fixture';
import { addCondition } from '../src/server/combat-rules';

import { receiveDamage } from '../src/server/combat-rules';
import { companion, tagged } from '../src/server/oath-rules';
import { effectiveSpeed } from '../src/shared/effects';
import { oaths, hunterChoices } from '../src/shared/oaths';
import { lightRadii } from '../src/shared/item-light';
import { syncEffectState } from '../src/server/effect-state';
const on = { mode: 'on' };
for (const branch of ['devotion', 'ancients', 'vengeance', 'hunter', 'beast-master'])
  it('progression and spell lists ' + branch, () => {
    for (const level of [3, 7, 11, 15, 18, 20]) {
      const { c, s } = setup(branch, level);
      const got = powerList(c.progression);
      expect(got.map((x) => x.id)).toEqual(
        oaths
          .filter(
            (x) =>
              x.branch === branch &&
              x.level <= level &&
              (branch !== 'hunter' || hunterChoices.some((g) => g.keys[0] === x.id)),
          )
          .map((x) => x.id),
      );
      for (const x of got) if (x.pool) expect(c.resources.some((v) => v.id === x.pool)).toBe(true);
      if (c.progression?.classes[0].classId === 'paladin')
        expect(c.spells.filter((sp) => sp.castingClass === 'paladin' && sp.prepared)).toHaveLength(
          2 * [3, 5, 9, 13, 17].filter((n) => level >= n).length,
        );
      campaignSchema.parse(s);
    }
  });
it('sacred weapon shares channel, grants magical attack and light', () => {
  const { s, c, t, attack, use, pool, target, turn } = setup('devotion');
  use('sacredWeapon', { choice: 'club' });
  syncEffectState(s);
  expect(lightRadii(c)?.bright).toBe(20);
  expect(pool()).toBe(0);
  turn();
  const r = attack();
  expect(r.action?.magical).toBe(true);
  expect(r.roll?.bonus).toBe(10);
  t.creatureType = 'undead';
  expect(() => use('turnUnholy', target)).toThrow();
});
for (const [branch, key, type] of [
  ['ancients', 'turnFaithless', 'fey'],
  ['devotion', 'turnUnholy', 'undead'],
] as const)
  it(key + ' ends on damage', () => {
    const { s, t, attack, use, target, turn } = setup(branch);
    t.creatureType = type;
    use(key, target);
    turn(t);
    expect(() => attack(t)).toThrow();
    receiveDamage(s, t, 1);
    expect(tagged(s, t, key)).toBeFalsy();
  });
it('devotion aura range and purity', () => {
  const { s, c, t, b, turn, attack } = setup('devotion', 7);
  t.ownerId = c.ownerId;
  expect(addCondition(s, t.id, 'charmed', 'test', c.id)).toBe(false);
  b.x += 400;
  expect(addCondition(s, t.id, 'charmed', 'test', c.id)).toBe(true);
  b.x -= 400;
  t.ownerId = 'dm';
  t.creatureType = 'fiend';
  s.combat.effects = [];
  c.progression!.classes[0].level = 15;
  turn(t);
  expect(attack(t).roll?.mode).toBe('disadvantage');
  expect(addCondition(s, c.id, 'frightened', 'test', t.id)).toBe(false);
});
it('nimbus hurts only enemies in range and emits light', () => {
  const { s, c, t, turn, use } = setup('devotion');
  use('nimbus');
  syncEffectState(s);
  expect(lightRadii(c)?.outer).toBe(60);
  turn(t);
  expect(t.hp.current).toBe(90);
  t.ownerId = c.ownerId;
  turn(t);
  expect(t.hp.current).toBe(90);
});
it('ward aura halves spell only', () => {
  const { c, t, turn, attack } = setup('ancients');
  t.spells = [structuredClone(spellLibrary.find((sp) => sp.id === 'fire-bolt')!)];
  t.spells[0].prepared = true;
  turn(t);
  attack(t, 18, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(c.hp.current).toBe(99);
  turn(t);
  attack(t);
  expect(c.hp.current).toBe(96);
});
it('sentinel leaves 1 hp and elder heals 10, cannot prevent massive damage', () => {
  const { c, s, use, pool, turn } = setup('ancients');
  use('sentinelLife', on);
  use('elder');
  receiveDamage(s, c, 100);
  expect(c.hp.current).toBe(1);
  expect(pool('sentinelLife')).toBe(0);
  turn();
  expect(c.hp.current).toBe(11);
  const other = setup('ancients');
  other.use('sentinelLife', on);
  receiveDamage(other.s, other.c, 200);
  expect(other.c.hp.current).toBe(0);
  expect(other.pool('sentinelLife')).toBe(1);
});
it('nature wrath selects dex and repeats', () => {
  const { s, t, use, target } = setup('ancients');
  use('natureWrath', { ...target, choice: 'dex' });
  expect(tagged(s, t, 'natureWrath')).toMatchObject({
    condition: 'restrained',
    saveAbility: 'dex',
    timing: 'end',
  });
});
it('abjure halves speed on save, stops on failure and ends on damage', () => {
  for (const n of [1, 20]) {
    const { s, t, use, target } = setup('vengeance');
    use('abjureEnemy', target, n);
    expect(effectiveSpeed(t, s.combat)).toBe(n === 20 ? 15 : 0);
    receiveDamage(s, t, 2);
    expect(effectiveSpeed(t, s.combat)).toBe(30);
  }
});
it('vow grants advantage and triggers soul on attack', () => {
  const { s, c, t, attack, use, target, turn } = setup('vengeance');
  use('vow', target);
  expect(attack().roll?.mode).toBe('advantage');
  turn(t);
  attack(t);
  expect(c.turnUses.soulStrike).toBe(t.id);
  const hp = t.hp.current;
  use('soulStrike', { choice: 'club' }, 16);
  expect(t.hp.current).toBeLessThan(hp);
  expect(s.combat.actors.find((a) => a.id === c.id)?.reaction).toBe(false);
});
it('angel grants flight and fear', () => {
  const { s, c, t, turn, use } = setup('vengeance');
  use('angel');
  turn(t);
  expect(effectiveSpeed(c, s.combat)).toBe(60);
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'frightened')).toBe(
    true,
  );
});
it('colossus strikes only wounded target once per turn', () => {
  const { t, attack, use, turn } = setup('hunter');
  use('colossus', on);
  attack();
  expect(t.hp.current).toBe(97);
  attack();
  expect(t.hp.current).toBe(91);
  turn();
  attack();
  attack();
  expect(t.hp.current).toBe(82);
});
it('giant killer and uncanny dodge compete for reaction', () => {
  const { t, c, attack, use, turn } = setup('hunter', 15, {
    hunt3: ['giantKiller'],
    hunt15: ['uncannyHunter'],
  });
  t.size = 'large';
  turn(t);
  use('uncannyHunter', on);
  attack(t);
  expect(c.hp.current).toBe(99);
  expect(() => use('giantKiller', { choice: 'club' }, 14)).toThrow();
});
it('multi defense applies only to later hits in same turn', () => {
  const { t, c, attack, turn } = setup('hunter', 7, { hunt7: ['multiDefense'] });
  t.attacksPerAction = 2;
  turn(t);
  attack(t, 9);
  attack(t, 9);
  expect(c.hp.current).toBe(97);
  turn(t);
  attack(t, 9);
  expect(c.hp.current).toBe(94);
});
function extra(ctx: ReturnType<typeof setup>) {
  const v = structuredClone(ctx.t);
  v.id = 'other';
  ctx.s.characters.push(v);
  ctx.s.scene.tokens.push({ ...ctx.b, id: v.id, x: ctx.a.x, y: ctx.a.y + 48 });
  return v;
}
for (const key of ['volley', 'whirlwind'])
  it(key + ' attacks each once', () => {
    const ctx = setup('hunter', 11, { hunt11: [key] }),
      { t, c, use, attack } = ctx;
    const other = extra(ctx);
    if (key === 'volley') {
      c.weapons[0].ranged = true;
      c.weapons[0].range = '80/320';
    }
    use(key, { choice: 'club', targets: [{ id: t.id }, { id: other.id }] }, 15);
    expect(t.hp.current).toBe(97);
    expect(other.hp.current).toBe(97);
    expect(() => attack()).toThrow();
  });
it('horde breaker never repeats on same target', () => {
  const ctx = setup('hunter', 5, { hunt3: ['horde'] }),
    { use, attack, target, b, a } = ctx;
  const v = extra(ctx);
  ctx.s.scene.tokens.at(-1)!.x = b.x;
  ctx.s.scene.tokens.at(-1)!.y = a.y + 48;
  ctx.c.weapons[0].range = '10';
  attack();
  expect(() => use('horde', target)).toThrow();
  use('horde', { targets: [{ id: v.id }] }, 15);
  expect(v.hp.current).toBe(97);
  expect(() => use('horde', { targets: [{ id: v.id }] }, 15)).toThrow();
});
function pack() {
  const ctx = setup('beast-master', 15),
    { c, s, t, use, cmd } = ctx;
  cmd({ kind: 'end' });
  use('companion', { choice: 'wolf' });
  const pet = companion(s, c)!;
  cmd(
    { kind: 'start', tokenIds: [c.id, t.id, pet.id] },
    vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
  );
  return { ...ctx, pet };
}
it('beast gets bonus stats and attacks twice on command, dodges otherwise', () => {
  const { c, s, pet, use, turn, attack, t } = pack();
  expect(pet.hp.max).toBe(60);
  expect(pet.armor.base).toBe(18);
  expect(pet.weapons[0].magical).toBe(true);
  use('companion', { choice: 'attack' });
  attack();
  expect(() => attack()).toThrow();
  turn(pet);
  const b = s.scene.tokens.find((x) => x.id === pet.id)!;
  Object.assign(b, { x: 552, y: 552 });
  for (let i = 0; i < 2; i++) attack(pet, 15, { key: 'beast-bite', targetIds: [t.id] });
  expect(t.hp.current).toBeLessThan(90);
  turn(c);
  turn(pet);
  expect(s.combat.effects.some((e) => e.actorId === pet.id && e.condition === 'dodging')).toBe(
    true,
  );
  campaignSchema.parse(s);
});
it('exceptional training dash and share healing', () => {
  const { c, pet, use, turn, cast, s } = pack();
  use('companion', { choice: 'dash' });
  expect(s.combat.actors.find((a) => a.id === c.id)?.bonus).toBe(false);
  use('sharePet', on);
  c.hp.current = 60;
  pet.hp.current = 10;
  cast('cure-wounds', 1, { targetIds: [c.id] });
  expect(c.hp.current).toBeGreaterThan(60);
  expect(pet.hp.current).toBeGreaterThan(10);
  turn(pet);
  expect(s.combat.actors.find((a) => a.id === pet.id)?.extraMovement).toBe(40);
});

import { inventoryItemSchema } from '../src/shared/character-extras';
import { endConcentration, addCheck, resolveCheck } from '../src/server/combat-rules';
it('volley spends one real arrow for each target, rejects shortage before spending action', () => {
  const ctx = setup('hunter', 11, { hunt11: ['volley'] }),
    { c, t, use, s } = ctx;
  const other = extra(ctx);
  Object.assign(c.weapons[0], { ammunition: 'arrows', ranged: true, range: '80/320' });
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Jad',
      id: 'venom',
      category: 'ammunition',
      location: 'backpack',
      quantity: 1,
      ammo: { kind: 'arrows', magical: true, attackBonus: 2, damageType: 'fire' },
    }),
  ];
  const fire = () =>
    use('volley', { choice: 'club', targets: [{ id: t.id }, { id: other.id }] }, 15);
  expect(fire).toThrow();
  expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  c.inventory[0].quantity = 2;
  fire();
  expect(c.inventory[0].quantity).toBe(0);
  expect(t.hp.current).toBe(95);
  expect(other.hp.current).toBe(95);
});
it('tide redirects a missed weapon strike to another target in reach', () => {
  const ctx = setup('hunter', 15, { hunt15: ['tide'] }),
    { t, use, attack, turn, s, b } = ctx;
  const v = extra(ctx);
  s.scene.tokens.at(-1)!.x = b.x;
  turn(t);
  attack(t, 1);
  use('tide', { targets: [{ id: v.id }] }, 15);
  expect(v.hp.current).toBe(97);
});
it('relentless movement follows an opportunity hit only once', () => {
  const { s, c, t, turn, use, attack, a, b } = setup('vengeance');
  turn(t);
  s.combat.opportunities = [
    { id: 'chance', actorId: c.id, targetId: t.id, weaponId: 'club', from: { x: b.x, y: b.y } },
  ];
  attack(c, 15, { opportunityId: 'chance' });
  const x = a.x - s.scene.grid.size;
  use('avengerStep', { points: [{ x, y: a.y }] });
  expect(a.x).toBe(x);
  expect(() => use('avengerStep', { points: [{ x: x - 48, y: a.y }] })).toThrow();
});
it('escape the horde imposes disadvantage on opportunity attack', () => {
  const { s, c, t, attack, a } = setup('hunter');
  s.combat.opportunities = [
    { id: 'chance', actorId: t.id, targetId: c.id, weaponId: 'club', from: { x: a.x, y: a.y } },
  ];
  expect(attack(t, 14, { opportunityId: 'chance' }).roll?.mode).toBe('disadvantage');
});
it('steel will and a paladin fear effect use an advantaged saving throw', () => {
  const { s, c, dm } = setup('hunter', 7, { hunt7: ['steelWill'] });
  const check = addCheck(s, {
    actorId: c.id,
    ability: 'wis',
    dc: 15,
    label: 'Fear',
    kind: 'save',
    entryId: 'fear',
    effectId: null,
    concentrationId: null,
    condition: 'frightened',
  });
  resolveCheck(
    s,
    dm,
    check.id,
    'normal',
    'roll',
    vi.fn().mockReturnValueOnce(1).mockReturnValue(20),
  );
  expect(check.success).toBe(true);
});
it('hunter mark and colossus add separate dice then concentration removes mark', () => {
  const { s, c, t, attack, cast, turn } = setup('vengeance', 10);
  c.progression!.classes.push({ classId: 'ranger', level: 5, subclassId: 'hunter' });
  c.autoTraits.colossus = 'on';
  t.hp.current = 90;
  cast('hunter-s-mark', 1);
  attack();
  expect(t.hp.current).toBe(81);
  endConcentration(s, c.id);
  turn();
  attack();
  expect(t.hp.current).toBe(75);
});
it('ensnaring strike restrains on failed save, damages then ends with concentration', () => {
  const { s, c, t, attack, cast, turn } = setup('ancients');
  cast('ensnaring-strike', 2, { targetIds: [c.id] });
  attack(c, 12);
  expect(s.combat.effects.some((e) => e.tags.includes('vine-hit'))).toBe(true);
  const hp = t.hp.current;
  turn(t);
  expect(t.hp.current).toBeLessThan(hp);
  endConcentration(s, c.id);
  expect(s.combat.effects.some((e) => e.tags.includes('vine-hit'))).toBe(false);
});
it('elder allows paladin healing after activation', () => {
  const { c, s, use, cast } = setup('ancients');
  c.hp.current = 60;
  c.spells.find((v) => v.id === 'cure-wounds')!.castingClass = 'paladin';
  use('elder');
  cast('cure-wounds', 1, { targetIds: [c.id] });
  expect(c.hp.current).toBeGreaterThan(60);
  expect(s.combat.actors.find((a) => a.id === c.id)?.bonus).toBe(false);
});
it('share spells cannot reach distant pet', () => {
  const { s, c, pet, use, cast } = pack();
  s.scene.tokens.find((t) => t.id === pet.id)!.x += 500;
  use('sharePet', on);
  pet.hp.current = 10;
  c.hp.current = 70;
  cast('cure-wounds', 1, { targetIds: [c.id] });
  expect(pet.hp.current).toBe(10);
});

import { submitCombat, actionDecision, decisionSchema } from '../src/server/action-workflow';
it('player multiattack waits for approval and rejection costs nothing', () => {
  const { s, c, t, dm } = setup('hunter', 11, { hunt11: ['whirlwind'] });
  s.settings.actionApproval = true;
  const player = s.identities.find((v) => v.id === c.ownerId)!;
  const submit = () => {
    const id = randomUUID();
    submitCombat(
      s,
      player,
      combatCommandSchema.parse({
        kind: 'domain',
        actorId: c.id,
        requestId: id,
        revision: s.combat.revision,
        power: { key: 'whirlwind', choice: 'club', targets: [{ id: t.id }] },
      }),
      () => 15,
      () => 3,
    );
    return id;
  };
  const decide = (id: string, kind: string) =>
    actionDecision(
      s,
      dm,
      decisionSchema.parse({ id, kind, requestId: randomUUID() }),
      () => 15,
      () => 3,
    );
  decide(submit(), 'reject');
  expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  const id = submit();
  campaignSchema.parse(s);
  expect(t.hp.current).toBe(100);
  decide(id, 'approve');
  expect(t.hp.current).toBe(97);
});
it('forged colossus works on paladin with a custom die alongside smite', () => {
  const { s, c, t, use, attack } = setup('devotion', 8);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'paladin',
        name: 'Przysięga łowcy',
        die: '10',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Cios',
            level: 4,
            effect: 'domainPower',
            key: 'colossus',
            value: 1,
            quantity: 2,
            sides: '4',
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
          },
        ],
      },
    ],
  });
  applyProgression(c);
  use('colossus', on);
  t.hp.current = 90;
  const before = c.slots[0].remaining;
  attack(c, 16, { smiteSlot: 1 });
  expect(c.slots[0].remaining).toBe(before - 1);
  expect(t.hp.current).toBe(75);
  campaignSchema.parse(s);
});

import { pulseOaths } from '../src/server/oath-rules';
it('angel tests once on entry, without a second save at turn start', () => {
  const { s, c, t, turn, use } = setup('vengeance');
  use('angel');
  const anchor = s.scene.tokens.find((v) => v.id === c.id)!;
  pulseOaths(
    s,
    t,
    () => 1,
    () => 1,
    { from: { x: anchor.x + s.scene.grid.size * 8, y: anchor.y }, to: anchor },
  );
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.tags.includes('angel-fear'))).toBe(
    true,
  );
  turn(t);
  expect(
    s.combat.effects.filter((e) => e.actorId === t.id && e.tags.includes('angel-tested')),
  ).toHaveLength(1);
});

it('Hunter Evasion negates a successful DEX save and halves damage on failure', () => {
  const { c, t, turn, attack } = setup('hunter');
  t.spells = [structuredClone(spellLibrary.find((sp) => sp.id === 'fire-bolt')!)];
  Object.assign(t.spells[0], { prepared: true, kind: 'save', saveAbility: 'dex', saveHalf: true });
  turn(t);
  attack(t, 20, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(c.hp.current).toBe(100);
  turn(t);
  attack(t, 1, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(c.hp.current).toBe(99);
});
