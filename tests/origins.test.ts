import { generatedFeatures } from '../src/shared/character-build';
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
import { submitAction } from '../src/server/action-workflow';
import { campaignSchema } from '../src/shared/model';

import { manageCharacter, manageSchema } from '../src/server/character-management';

import { powerList } from '../src/shared/domain-powers';

function setup(subclassId: string, level = 17) {
  const s = createCampaign(),
    dm = s.identities.find((x) => x.role === 'dm')!;
  const c = blankCharacter('lira', 'lira', 'Klara'),
    t = blankCharacter('kobold-1', 'dm', 'Cel');
  c.progression = progressionSchema.parse({
    raceId: 'human',
    choices: subclassId === 'genie' ? { genieKind: ['dao'] } : {},
    classes: [
      {
        classId: ['wild-magic', 'draconic-bloodline'].includes(subclassId) ? 'sorcerer' : 'warlock',
        subclassId,
        level,
      },
    ],
  });
  c.abilities.cha = 18;
  applyProgression(c);
  finishDevelopment(c);
  generatedFeatures(c);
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
  c.spells = c.spells.filter((sp) => !['shield', 'counterspell'].includes(sp.id));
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
  return { cmd, dm, s, c, t, use, a, b, pool, attack, turn, target, cast };
}

import { addCondition } from '../src/server/combat-rules';
import { applySurge } from '../src/server/origin-rules';
import { mentalWardReason } from '../src/shared/mind-ward';
import { origins } from '../src/shared/origins';
const on = { mode: 'on' };
for (const branch of new Set(origins.map((x) => x.branch)))
  it('unlocks ' + branch + ' and saves pools', () => {
    for (const level of [1, 5, 6, 10, 14, 18]) {
      const { s, c } = setup(branch, level);
      const list = powerList(c.progression);
      expect(list.map((x) => x.name)).toEqual(
        origins.filter((v) => v.branch === branch && v.level <= level).map((x) => x.name),
      );
      for (const x of list) if (x.pool) expect(c.resources.some((r) => r.id === x.pool)).toBe(true);
      campaignSchema.parse(s);
    }
  });
it('fey frightens and spends one use, then delirium breaks on damage', () => {
  const { s, c, t, target, use, pool, turn } = setup('archfey');
  use('feyPresence', { ...target, choice: 'fear' });
  expect(pool('fey-presence')).toBe(0);
  expect(s.combat.effects.some((e) => e.condition === 'frightened')).toBe(true);
  turn();
  use('delirium', target);
  expect(c.concentration).toBe('Dark Delirium');
  receiveDamage(s, t, 1);
  expect(c.concentration).toBeNull();
});
it('mist escape requires damage, teleports and breaks on attack', () => {
  const { s, c, a, use, attack } = setup('archfey');
  const move = { points: [{ x: 504, y: 456 }] };
  expect(() => use('mistEscape', move)).toThrow();
  receiveDamage(s, c, 2);
  use('mistEscape', move);
  expect(a.y).toBe(456);
  expect(s.combat.effects.some((e) => e.condition === 'invisible')).toBe(true);
  attack(c, 15, { kind: 'spell', key: 'fire-bolt' });
  expect(s.combat.effects.some((e) => e.condition === 'invisible')).toBe(false);
});
it('fiend sends a hit target away and returns it after next turn', () => {
  const { s, c, t, use, attack, cmd, pool } = setup('fiend');
  use('hell', on);
  attack();
  expect(t.plane?.name).toBe('Hurl Through Hell');
  expect(pool('hell')).toBe(0);
  const before = t.hp.current;
  cmd({ kind: 'next', actorId: c.id });
  expect(t.plane).toBeDefined();
  cmd({ kind: 'next', actorId: t.id });
  cmd({ kind: 'next', actorId: c.id });
  expect(t.plane).toBeUndefined();
  expect(t.hp.current).toBe(before - 30);
  expect(s.combat.active).toBe(true);
});
it('fiend resistance resets selection after short rest and luck adds d10 once', () => {
  const { s, c, dm, use, attack, pool } = setup('fiend');
  use('fiendRes', { choice: 'fire' });
  receiveDamage(s, c, 10, () => 1, 'fire');
  expect(c.hp.current).toBe(95);
  expect(() => use('fiendRes', { choice: 'cold' })).toThrow();
  use('ownLuck', on);
  const skill = { kind: 'ability', key: 'str', targetIds: [] };
  expect(attack(c, 10, skill).roll!.result - attack(c, 10, skill).roll!.result).toBe(3);
  expect(pool('fiend-luck')).toBe(0);
  s.combat.active = false;
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'rest',
      rest: 'short',
      characterId: c.id,
      revision: c.revision,
      requestId: randomUUID(),
    }),
    () => 5,
  );
  use('fiendRes', { choice: 'cold' });
  expect(pool('fiend-luck')).toBe(1);
});
it('entropic ward turns a miss into advantage only against that enemy', () => {
  const { t, use, attack, turn } = setup('great-old-one');
  use('entropicWard', on);
  turn(t);
  expect(attack(t, 2).roll?.mode).toBe('disadvantage');
  turn();
  expect(attack().roll?.mode).toBe('advantage');
});
it('thought shield reflects post resistance without recursive retaliation', () => {
  const { c, t, attack, turn } = setup('great-old-one');
  t.weapons[0].damage.type = 'psychic';
  t.weapons[0].damage.bonus = 5;
  turn(t);
  attack(t);
  expect(c.hp.current).toBe(96);
  expect(t.hp.current).toBe(96);
  expect(mentalWardReason(c, 'mind-reading', t.id)).toBeTruthy();
});
it('telepathy restricts message readers, thrall requires incapacity', () => {
  const { s, c, t, use, target } = setup('great-old-one');
  use('awaken', { ...target, choice: 'test' });
  expect(s.chat.at(-1)?.readers).toEqual([c.ownerId, t.ownerId]);
  expect(() => use('thrall', target)).toThrow();
  addCondition(s, t.id, 'incapacitated', 'test');
  use('thrall', target);
  expect(s.combat.effects.some((e) => e.condition === 'charmed')).toBe(true);
});
it('draconic affinity buffs only one ray, pays once for resistance', () => {
  const { c, s, t, use, pool, cast } = setup('draconic-bloodline');
  use('affinity', on);
  cast('scorching-ray', 2);
  expect(t.hp.current).toBe(78);
  expect(pool('sorcery-points')).toBe(16);
  receiveDamage(s, c, 10, () => 1, 'fire');
  expect(c.hp.current).toBe(95);
});
it('draconic presence checks targets at turn start, spends five points, maintains concentration', () => {
  const { c, s, t, target, use, pool, turn } = setup('draconic-bloodline', 18);
  use('dragonAura', { ...target, choice: 'fear' });
  expect(pool('sorcery-points')).toBe(13);
  turn(t);
  expect(s.combat.effects.some((e) => e.condition === 'frightened')).toBe(true);
  expect(c.concentration).toBeTruthy();
});
it('tides grants advantage and a leveled spell recharges it through controlled chaos', () => {
  const { c, use, attack, turn, pool, cast } = setup('wild-magic');
  use('tides', on);
  use('surge', on);
  expect(attack().roll?.mode).toBe('advantage');
  expect(pool('tides')).toBe(0);
  turn();
  cast('mage-armor', 1, { targetIds: [c.id] });
  expect(pool('tides')).toBe(1);
  expect(c.arcana.surge).toEqual([3, 3]);
  expect(() => use('surge', { choice: '99' })).toThrow();
  use('surge', { choice: '3' });
  expect(c.arcana.surge).toBeUndefined();
});
it('bend luck modifies only selected target and spends two points and a reaction', () => {
  const { t, use, attack, turn, target, pool, s, c } = setup('wild-magic');
  use('bend', { ...target, ...on, choice: 'minus' });
  turn(t);
  const e = attack(t);
  expect(e.roll?.result).toBe(14);
  expect(pool('sorcery-points')).toBe(15);
  expect(s.combat.actors.find((x) => x.id === c.id)?.reaction).toBe(false);
});
it('surge heals, restores points and applies timed resistance', () => {
  const { c, s } = setup('wild-magic');
  c.hp.current = 60;
  c.resources.find((r) => r.id === 'sorcery-points')!.remaining = 0;
  for (const n of [39, 99, 71])
    applySurge(
      s,
      c,
      n,
      () => 5,
      () => 1,
    );
  receiveDamage(s, c, 10, () => 1, 'cold');
  expect(c.hp.current).toBe(65);
  expect(c.resources.find((r) => r.id === 'sorcery-points')?.remaining).toBe(17);
});
it('vessel protects guests and returns them, wish casts once without consuming pact slots', () => {
  const { c, t, use, target, turn, cast, pool } = setup('genie');
  use('vessel', target);
  expect(t.plane).toBeDefined();
  use('vessel');
  expect(t.plane).toBeUndefined();
  turn();
  use('wish', { choice: 'scorching-ray' });
  cast('limited-wish', 2);
  expect(c.pactSlots.remaining).toBe(c.pactSlots.max);
  expect(pool('wish')).toBe(0);
  expect(c.arcana.wish).toBe(3);
  expect(t.hp.current).toBeLessThan(100);
});

it('pact slots pay for sorcerer spells, but only the class of the spell triggers chaos', () => {
  const { c, use, cast, turn, attack, pool } = setup('wild-magic', 14);
  c.progression = progressionSchema.parse({
    ...c.progression,
    classes: [
      { classId: 'sorcerer', subclassId: 'wild-magic', level: 14 },
      { classId: 'warlock', subclassId: 'fiend', level: 3 },
    ],
  });
  applyProgression(c);
  generatedFeatures(c);
  const armor = c.spells.find((q) => q.id === 'mage-armor')!;
  use('tides', on);
  use('surge', on);
  attack();
  turn();
  armor.castingClass = 'warlock';
  cast('mage-armor', 2, { targetIds: [c.id], slotSource: 'pact' });
  expect(c.arcana.surge).toBeUndefined();
  expect(pool('tides')).toBe(0);
  turn();
  armor.castingClass = 'sorcerer';
  cast('mage-armor', 2, { targetIds: [c.id], slotSource: 'pact' });
  expect(c.arcana.surge).toHaveLength(2);
  expect(pool('tides')).toBe(1);
  expect(c.pactSlots.remaining).toBe(0);
  expect(c.slots[1].remaining).toBe(c.slots[1].max);
});
it('a forged 2d6 luck and tides stack, then Portent prevents consuming advantage', () => {
  const { c, s, use, attack, pool } = setup('wild-magic');
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'sorcerer',
        name: 'Los',
        die: '6',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Los',
            level: 4,
            effect: 'domainPower',
            key: 'ownLuck',
            value: 1,
            quantity: 2,
            sides: '6',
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
  use('tides', on);
  use('ownLuck', on);
  const skill = { kind: 'ability', key: 'str', targetIds: [] };
  const r = attack(c, 10, skill);
  expect(r.roll?.mode).toBe('advantage');
  expect(r.roll!.result - attack(c, 10, skill).roll!.result).toBe(6);
  c.resources.find((r) => r.id === 'tides')!.remaining = 1;
  s.replacements.push({ id: randomUUID(), sourceId: c.id, targetId: c.id, value: 16 });
  expect(attack(c, 1, skill).roll?.dice).toEqual([16]);
  expect(pool('tides')).toBe(1);
});
it('fey charm bounces off another archfey and costs a reaction', () => {
  const { c, t, s, use, target } = setup('archfey');
  t.progression = structuredClone(c.progression);
  applyProgression(t);
  generatedFeatures(t);
  t.autoTraits.beguiling = 'on';
  use('feyPresence', target);
  expect(s.combat.effects.some((e) => e.condition === 'charmed')).toBe(false);
  expect(s.combat.actors.find((a) => a.id === t.id)?.reaction).toBe(false);
});
it('dragon wings allow flight, block retraction at altitude and spend a bonus', () => {
  const { a, s, c, turn, use } = setup('draconic-bloodline');
  use('wings');
  expect(a.flying).toBe(true);
  expect(s.combat.actors.find((v) => v.id === c.id)?.bonus).toBe(false);
  turn();
  a.altitude = 30;
  expect(() => use('wings')).toThrow();
  a.altitude = 0;
  use('wings');
  expect(a.flying).toBe(false);
});
it('wild table accepts every result and survives validation', () => {
  for (let n = 1; n < 101; n += 2) {
    const { s, c } = setup('wild-magic');
    applySurge(
      s,
      c,
      n,
      () => 1,
      () => 15,
    );
    campaignSchema.parse(s);
  }
});
it('a vessel rest renews pact slots and adds proficiency once to hit die healing', () => {
  const { s, c, dm, use } = setup('genie', 10);
  s.combat.active = false;
  c.hp.current = 20;
  c.pactSlots.remaining = 0;
  use('vessel');
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'rest',
      rest: 'short',
      hitDiceSpend: { warlock: 1 },
      characterId: c.id,
      revision: c.revision,
      requestId: randomUUID(),
    }),
    () => 5,
  );
  expect(c.pactSlots.remaining).toBe(2);
  expect(c.hp.current).toBe(29);
});

it('wild teleport and lightning require a real effect, range and one use', () => {
  const { s, c, t, a, use, target } = setup('wild-magic');
  const jump = { choice: 'wild-jump', points: [{ x: 408, y: 504 }] };
  expect(() => use('surge', jump)).toThrow();
  applySurge(
    s,
    c,
    29,
    () => 1,
    () => 1,
  );
  use('surge', jump);
  expect(a.x).toBe(408);
  expect(() => use('surge', jump)).toThrow();
  applySurge(
    s,
    c,
    65,
    () => 1,
    () => 1,
  );
  use('surge', { choice: 'wild-lightning', ...target });
  expect(t.hp.current).toBe(88);
  expect(() => use('surge', { choice: 'wild-lightning', ...target })).toThrow();
});
it('vulnerability and resistance both take effect once on a hit', () => {
  const { s, c, t, attack, turn } = setup('wild-magic');
  t.weapons[0].damage.type = 'piercing';
  t.weapons[0].damage.bonus = 5;
  turn(t);
  applySurge(
    s,
    c,
    95,
    () => 1,
    () => 1,
  );
  applySurge(
    s,
    c,
    71,
    () => 1,
    () => 1,
  );
  attack(t);
  expect(c.hp.current).toBe(92);
});
it('spell bombardment adds a single die across all rays', () => {
  const { s, c, t, dm, use } = setup('wild-magic', 18);
  use('bombard', on);
  submitAction(
    s,
    dm,
    sheetActionSchema.parse({
      kind: 'spell',
      mode: 'normal',
      key: 'scorching-ray',
      characterId: c.id,
      slotLevel: 2,
      requestId: randomUUID(),
      targetIds: [t.id],
      targeted: true,
      combatRevision: s.combat.revision,
    }),
    () => 15,
    (n) => n,
  );
  expect(t.hp.current).toBe(58);
});
it('genie wish recharge counts full long rests, never short rests', () => {
  const { s, c, dm, use, cast, pool } = setup('genie');
  use('wish', { choice: 'scorching-ray' });
  cast('limited-wish', 2);
  s.combat.active = false;
  for (const [rest, left] of [
    ['short', 3],
    ['long', 2],
    ['long', 1],
    ['long', 0],
  ] as const) {
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        kind: 'rest',
        rest,
        characterId: c.id,
        revision: c.revision,
        requestId: randomUUID(),
      }),
      () => 5,
    );
    expect(c.arcana.wish).toBe(left);
    expect(pool('wish')).toBe(left ? 0 : 1);
  }
});
