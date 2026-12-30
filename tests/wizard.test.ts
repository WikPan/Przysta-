import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
import { receiveDamage } from '../src/server/combat-rules';
import { blankCharacter, spellLibrary, type Character } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { applyProgression } from '../src/shared/rule-packs';
import { finishDevelopment } from '../src/server/development';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction, actionDecision, decisionSchema } from '../src/server/action-workflow';
import { campaignSchema } from '../src/shared/model';
import { animateDead } from '../src/server/undead';
import { advanceCommands } from '../src/server/domain-powers';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { endConcentration } from '../src/server/combat-rules';
import { powerList } from '../src/shared/domain-powers';
import { spellSchools } from '../src/shared/spell-schools';
import { subclassFeatures } from '../src/shared/subclass-tracks';

function setup(subclassId: string, level = 17) {
  const s = createCampaign(),
    dm = s.identities.find((x) => x.role === 'dm')!;
  const c = blankCharacter('lira', 'lira', 'Klara'),
    t = blankCharacter('kobold-1', 'dm', 'Cel');
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'wizard', subclassId, level }],
  });
  c.abilities.int = 18;
  applyProgression(c);
  finishDevelopment(c);
  applyProgression(c);
  for (const p of [c, t]) {
    p.hp = { current: 100, max: 100, temp: 0 };
    p.weapons = [
      {
        id: 'club',
        name: 'Club',
        ability: 'str',
        proficient: true,
        equipped: true,
        range: '5 stóp',
        attackBonus: 0,
        damage: { count: 1, sides: '6', bonus: 0, type: 'Bludgeoning' },
      },
    ];
  }
  c.spells = structuredClone(spellLibrary);
  c.spells.forEach((sp) => (sp.prepared = true));
  s.characters = [c, t];
  s.scene.tokens = s.scene.tokens.filter((x) => [c.id, t.id].includes(x.id));
  const a = s.scene.tokens.find((x) => x.id === c.id)!,
    b = s.scene.tokens.find((x) => x.id === t.id)!;
  Object.assign(a, { x: 504, y: 504 });
  Object.assign(b, { x: 552, y: 504 });
  s.settings.reviewRolls = false;
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  const cmd = (v: object, d20 = () => 1) =>
    combatCommand(
      s,
      dm,
      combatCommandSchema.parse({ requestId: randomUUID(), revision: s.combat.revision, ...v }),
      d20,
      () => 3,
    );
  cmd(
    { kind: 'start', tokenIds: [c.id, t.id] },
    vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
  );
  const turn = (p = c) => {
    s.combat.currentId = p.id;
    beginTurn(s, p.id, () => 1);
  };
  const use = (key: string, extra: object = {}, n = 1) =>
    cmd({ kind: 'domain', actorId: c.id, power: { key, ...extra } }, () => n);
  const attack = (who: Character = c, n = 15, extra: object = {}) => {
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: who.id,
      kind: 'weapon',
      key: 'club',
      mode: 'normal',
      targetIds: [who === c ? t.id : c.id],
      targeted: true,
      combatRevision: s.combat.revision,
      ...extra,
    });
    submitAction(
      s,
      dm,
      input,
      () => n,
      () => 3,
    );
    return s.chat.find((e) => e.id === input.requestId)!;
  };
  const pool = (id = 'channel-divinity') => c.resources.find((r) => r.id === id)!.remaining;
  const target = { targets: [{ id: t.id }] };
  const cast = (key: string, slotLevel: number, opts: object = {}) =>
    attack(c, 15, { kind: 'spell', key, slotLevel, ...opts });
  return { dm, s, c, t, use, a, b, pool, attack, turn, target, cast };
}

it('ward precedes resistance, temporary health and concentration', () => {
  const { s, c, cast, turn } = setup('abjuration', 10);
  cast('mage-armor', 1, { targetIds: [c.id] });
  expect(c.arcana.ward).toBe(24);
  c.arcana.stone = 'fire';
  c.hp.temp = 4;
  c.concentration = 'Test';
  receiveDamage(s, c, 20, () => 1, 'fire');
  expect(c.arcana.ward).toBe(4);
  expect(s.combat.checks).toHaveLength(0);
  receiveDamage(s, c, 16, () => 1, 'fire');
  expect(c.hp.current).toBe(98);
  turn();
  cast('mage-armor', 1, { targetIds: [c.id] });
  expect(c.arcana.ward).toBe(2);
});
it('projected ward uses one reaction and preserves a stone resistance', () => {
  const { s, c, t, use, target } = setup('abjuration');
  c.arcana.ward = 10;
  t.arcana.stone = 'fire';
  use('projectWard', { mode: 'on', ...target });
  receiveDamage(s, t, 6, () => 1, 'fire');
  receiveDamage(s, t, 6, () => 1, 'fire');
  expect(t.hp.current).toBe(97);
  expect(c.arcana.ward).toBe(4);
});
it('teleport skips movement, recharges with Fog Cloud and protects its concentration', () => {
  const { s, c, a, b, cast, use, turn, pool } = setup('conjuration');
  expect(() => use('transpose', { points: [b] })).toThrow();
  use('transpose', { points: [{ x: 408, y: 504 }] });
  expect(a.x).toBe(408);
  expect(pool('transpose')).toBe(0);
  turn();
  cast('fog-cloud', 1, { point: b });
  expect(pool('transpose')).toBe(1);
  expect(c.concentration).toBeTruthy();
  receiveDamage(s, c, 33, () => 1);
  expect(s.combat.checks).toHaveLength(0);
});
it('divination restores only a lower slot and the eye costs one use', () => {
  const { c, cast, use, turn } = setup('divination');
  c.slots[0].remaining--;
  c.slots[1].remaining--;
  cast('detect-magic', 3, { targetIds: [c.id] });
  expect(c.slots[1].remaining).toBe(c.slots[1].max);
  expect(c.slots[0].remaining).toBe(3);
  turn();
  use('thirdEye', { choice: 'dark' });
  expect(c.arcana.eye).toBe('dark');
  turn();
  expect(() => use('thirdEye', { choice: 'read' })).toThrow();
});
it('gaze ends on damage, locks target and cannot be spammed', () => {
  const { s, t, use, turn, target } = setup('enchantment');
  use('gaze', target);
  expect(s.combat.effects.some((e) => e.condition === 'incapacitated')).toBe(true);
  receiveDamage(s, t, 1);
  expect(s.combat.effects.some((e) => e.condition === 'incapacitated')).toBe(false);
  turn();
  expect(() => use('gaze', target)).toThrow();
});
it('empowered fireball + sculpt + overchannel respect protected saves and backlash', () => {
  const { c, t, b, cast, use, turn } = setup('evocation');
  use('overchannel', { mode: 'on' });
  use('sculpt', { mode: 'on' });
  cast('fireball', 3, { point: b, protectedIds: [t.id] });
  expect(t.hp.current).toBe(100);
  expect(c.arcana.channels).toBe(1);
  turn();
  cast('fireball', 3, { point: b });
  expect(c.hp.current).toBe(73);
  expect(t.hp.current).toBe(48);
});
it('illusory self cancels one real hit then expires', () => {
  const { c, t, attack, turn, use, pool } = setup('illusion');
  c.spells = [];
  use('falseSelf', { mode: 'on' });
  turn(t);
  attack(t, 20);
  expect(c.hp.current).toBe(100);
  expect(pool('illusory-self')).toBe(0);
  turn(t);
  attack(t, 20);
  expect(c.hp.current).toBeLessThan(100);
});
it('necromancer controls undead after CHA save', () => {
  const { c, t, target, use } = setup('necromancy');
  t.creatureType = 'undead';
  use('commandDead', target);
  expect(t.summon?.parentId).toBe(c.id);
});
it('panacea destroys the stone and removes resistance through save/load', () => {
  const { s, c, t, target, use } = setup('transmutation');
  c.arcana.stone = 'fire';
  t.hp.current = 12;
  use('panacea', target);
  expect(t.hp.current).toBe(100);
  expect(c.arcana.stone).toBeUndefined();
  receiveDamage(s, c, 10, () => 1, 'fire');
  expect(c.hp.current).toBe(90);
  expect(campaignSchema.parse(s).characters[0].arcana.stone).toBeUndefined();
});

it('waits for Shield before spending Illusory Self', () => {
  const { s, c, dm, t, turn, use, attack, pool } = setup('illusion');
  use('falseSelf', { mode: 'on' });
  turn(t);
  const e = attack(t, 20);
  expect(e.action?.waitingReactions).toBe(true);
  expect(pool('illusory-self')).toBe(1);
  actionDecision(
    s,
    dm,
    decisionSchema.parse({ kind: 'finish', requestId: randomUUID(), id: e.id }),
    () => 20,
    () => 3,
  );
  expect(pool('illusory-self')).toBe(0);
  expect(c.hp.current).toBe(100);
});
it('can copy only the matching school, once, at reduced cost', () => {
  const { s, c, use } = setup('abjuration');
  s.combat.active = false;
  c.money.gp = 100;
  c.spells = [];
  expect(() => use('scribeAbjuration', { choice: 'fireball' })).toThrow();
  use('scribeAbjuration', { choice: 'mage-armor' });
  expect(c.money.gp).toBe(75);
  expect(c.spells[0].prepared).toBe(false);
  expect(() => use('scribeAbjuration', { choice: 'mage-armor' })).toThrow();
});
it('two corpses at level 3 gain HP and both weapons gain proficiency', () => {
  const { s, c, t, b } = setup('necromancy', 6);
  s.combat.active = false;
  t.lifeState = 'dead';
  t.size = 'medium';
  t.creatureType = 'humanoid';
  b.visible = true;
  s.characters.push({ ...structuredClone(t), id: 'corpse' });
  s.scene.tokens.push({ ...b, id: 'corpse' });
  animateDead(s, c, [t.id, 'corpse'], 'skeleton', false, 3);
  const pets = s.characters.filter((v) => v.undeadControl);
  expect(pets).toHaveLength(2);
  for (const p of pets) {
    expect(p.hp.max).toBe(19);
    expect(p.weapons.map((w) => w.damage.bonus)).toEqual([3, 3]);
  }
});
it('intelligent undead break control on an hourly success', () => {
  const { s, t, target, use } = setup('necromancy');
  t.creatureType = 'undead';
  t.abilities.int = 13;
  use('commandDead', target);
  advanceCommands(s, 59, () => 20);
  expect(t.commanded).toBeDefined();
  advanceCommands(s, 1, () => 20);
  expect(t.commanded).toBeUndefined();
  expect(t.ownerId).toBe('dm');
});
it('stone changes only after transmutation and shape ends with concentration', () => {
  const { s, c, use, turn, pool } = setup('transmutation');
  s.combat.active = false;
  use('transStone', { choice: 'speed' });
  expect(() => use('transStone', { choice: 'fire' })).toThrow();
  s.combat.active = true;
  turn();
  use('shapeSelf', { choice: 'bat' });
  expect(c.wildShape?.formId).toBe('bat');
  expect(pool('shapeSelf')).toBe(0);
  endConcentration(s, c.id);
  expect(c.wildShape).toBeFalsy();
  use('transStone', { choice: 'fire' });
  expect(c.arcana.stone).toBe('fire');
});
it('minor image can change without extending the duration', () => {
  const { s, use, turn } = setup('illusion');
  use('minorImage', { choice: 'Dzwon' });
  const e = s.combat.effects.find((e) => e.tags.includes('domain-minorImage'))!;
  const expires = e.expiresRound;
  turn();
  use('reshape', { choice: 'Ptak' });
  expect(e.label).toBe('Ptak');
  expect(e.expiresRound).toBe(expires);
});
it('split charm and then attempt one memory change', () => {
  const { s, c, t, b, use, turn, cast, target } = setup('enchantment');
  s.characters.push({ ...structuredClone(t), id: 'third' });
  s.scene.tokens.push({ ...b, id: 'third' });
  use('splitSpell', { mode: 'on' });
  cast('charm-person', 1, { targetIds: [t.id, 'third'] });
  expect(s.combat.effects.filter((e) => e.condition === 'charmed')).toHaveLength(2);
  expect(c.slots[0].remaining).toBe(3);
  turn();
  use('alterMemory', target);
  turn();
  expect(() => use('alterMemory', target)).toThrow();
});
it('instinctive charm redirects an incoming melee attack in range', () => {
  const { s, c, t, b, use, turn, attack } = setup('enchantment');
  c.spells = [];
  const other = { ...structuredClone(t), id: 'third' };
  s.characters.push(other);
  s.scene.tokens.push({ ...b, id: 'third', y: b.y + 48 });
  use('instinct', { mode: 'on' });
  turn(t);
  attack(t);
  expect(other.hp.current).toBeLessThan(100);
  expect(c.hp.current).toBe(100);
});
it('a forge variant combines projected ward with a non-abjuration school and enforces its range', () => {
  const { s, c, t, b, use, target, cast } = setup('illusion');
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'wizard',
        name: 'Strażnik',
        die: '6',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: ['arcaneWard', 'projectWard'].map((key) => ({
          name: 'Bariera',
          level: 4,
          effect: 'domainPower',
          key,
          value: 5,
          cost: 'free',
          recharge: 'short',
          scale: 'fixed',
          note: '',
        })),
      },
    ],
  });
  expect(powerList(c.progression).find((x) => x.id === 'projectWard')?.range).toBe(5);
  cast('mage-armor', 1, { targetIds: [c.id] });
  use('projectWard', { mode: 'on', ...target });
  b.x += 48;
  receiveDamage(s, t, 5);
  expect(t.hp.current).toBe(95);
  b.x -= 48;
  receiveDamage(s, t, 5);
  expect(t.hp.current).toBe(95);
});
it('long rest resets backlash, spent ward and grants three portents', () => {
  const { s, c, dm } = setup('divination');
  s.combat.active = false;
  c.arcana.ward = 0;
  c.arcana.channels = 3;
  c.arcana.eye = 'dark';
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'rest',
      rest: 'long',
      characterId: c.id,
      revision: c.revision,
      requestId: randomUUID(),
    }),
    () => 7,
  );
  expect(c.portents).toEqual([7, 7, 7]);
  expect(c.arcana.ward).toBeNull();
  expect(c.arcana.eye).toBeUndefined();
  expect(c.arcana.channels).toBe(0);
});

it('master transmuter raises a dead creature only outside combat and consumes the stone', () => {
  const { s, c, t, target, use } = setup('transmutation');
  c.arcana.stone = 'con';
  t.lifeState = 'dead';
  t.hp.current = 0;
  expect(() => use('panacea', { ...target, choice: 'life' })).toThrow();
  expect(c.arcana.stone).toBe('con');
  s.combat.active = false;
  use('panacea', { ...target, choice: 'life' });
  expect(t.lifeState).toBe('alive');
  expect(t.hp.current).toBe(1);
  expect(c.arcana.stone).toBeUndefined();
});
it('empowered evocation adds INT only once across three rays', () => {
  const { t, cast } = setup('evocation');
  cast('scorching-ray', 2);
  expect(t.hp.current).toBe(78);
});

for (const [school] of spellSchools)
  it(
    school + ' unlocks exactly the school track, persists each tier and provides its pools',
    () => {
      for (const level of [1, 2, 5, 6, 9, 10, 13, 14, 20]) {
        const { c } = setup(school, level);
        const saved = progressionSchema.parse(JSON.parse(JSON.stringify(c.progression)));
        const list = powerList(saved);
        const track = subclassFeatures(school).filter((t) => t.level <= level);
        expect(list.map((p) => p.name).sort()).toEqual(track.map((t) => t.name).sort());
        for (const p of list)
          if (p.pool)
            expect(c.resources.find((r) => r.id === p.pool)?.remaining).toBeGreaterThan(0);
      }
    },
  );
