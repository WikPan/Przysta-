import { generatedFeatures } from '../src/shared/character-build';
import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';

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
        classId: ['lore', 'valor'].includes(subclassId) ? 'bard' : 'druid',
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
  c.spells = [...c.spells, ...structuredClone(spellLibrary)];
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

import { wildShape, revertShape } from '../src/server/wild-shape';
import { lands, circleSpells, traditions } from '../src/shared/traditions';
import { terrainCost } from '../src/shared/travel-rules';
import { syncEffectState } from '../src/server/effect-state';
import { endConcentration } from '../src/server/combat-rules';
const bi = 'bardic-inspiration';
for (const branch of ['lore', 'valor', 'land', 'moon'])
  it('progression ' + branch, () => {
    for (const level of [2, 3, 6, 9, 10, 14, 20]) {
      const { c, s } = setup(branch, level);
      expect(powerList(c.progression).map((x) => x.id)).toEqual(
        traditions
          .filter(
            (x) =>
              (x.branch === branch ||
                (x.branch === 'bard' && ['lore', 'valor'].includes(branch))) &&
              x.level <= level,
          )
          .map((x) => x.id),
      );
      campaignSchema.parse(s);
    }
  });
it('inspiration grants one die and only for the selected roll', () => {
  const { s, t, use, target, pool, turn, attack } = setup('lore');
  use('inspire', target);
  expect(pool(bi)).toBe(3);
  turn();
  expect(() => use('inspire', target)).toThrow();
  turn(t);
  attack(t, 5, { kind: 'ability', key: 'str', targeted: false, targetIds: [] });
  expect(s.combat.effects.some((e) => e.tags.includes('domain-inspire'))).toBe(true);
  const roll = attack(t, 10);
  expect(roll.roll?.bonus).toBe(5);
  expect(s.combat.effects.some((e) => e.tags.includes('domain-inspire'))).toBe(false);
});
it('cutting words offsets inspiration and spends reaction only once', () => {
  const { s, c, t, use, target, pool, turn, attack } = setup('lore');
  use('inspire', target);
  use('cutWords', { ...target, mode: 'on' });
  turn(t);
  const roll = attack(t, 10);
  expect(roll.roll?.bonus).toBe(2);
  expect(pool(bi)).toBe(2);
  expect(s.combat.actors.find((a) => a.id === c.id)?.reaction).toBe(false);
});
it('cutting words skips deaf target', () => {
  const { s, t, use, target, pool, turn, attack } = setup('lore');
  use('cutWords', { ...target, mode: 'on' });
  addCondition(s, t.id, 'deafened', 'deaf');
  turn(t);
  attack(t);
  expect(pool(bi)).toBe(4);
});
it('peerless applies to checks only', () => {
  const { c, use, attack, pool } = setup('lore');
  const baseline = attack(c, 9, { kind: 'ability', targeted: false, targetIds: [], key: 'str' })
    .roll!.bonus;
  use('peerless', { mode: 'on' });
  attack(c, 9, { kind: 'save', targeted: false, targetIds: [], key: 'str' });
  expect(pool(bi)).toBe(4);
  expect(
    attack(c, 9, { kind: 'ability', targeted: false, targetIds: [], key: 'str' }).roll?.bonus,
  ).toBe((baseline ?? 0) + 3);
  expect(pool(bi)).toBe(3);
});
it('valor extra attack and damage inspiration', () => {
  const { c, t, use, target, turn, attack } = setup('valor');
  expect(c.attacksPerAction).toBe(2);
  use('inspire', { ...target, choice: 'damage' });
  turn(t);
  attack(t);
  expect(c.hp.current).toBe(94);
});
it('lore cannot grant combat inspiration', () => {
  const { use, target } = setup('lore');
  expect(() => use('inspire', { ...target, choice: 'ac' })).toThrow();
});
it('valor battle magic after bard action spell consumes bonus', () => {
  const { c, cast, s, attack } = setup('valor');
  c.spells.find((x) => x.id === 'fire-bolt')!.castingClass = 'bard';
  cast('fire-bolt', 0);
  expect(c.turnUses.battleMagic).toBe('ready');
  attack();
  expect(s.combat.actors.find((a) => a.id === c.id)?.bonus).toBe(false);
  expect(() => attack()).toThrow();
});
it('all land pairs grant prepared druid spells', () => {
  for (const land of Object.keys(lands)) {
    const { c } = setup('land', 9);
    c.progression!.choices.land = [land];
    finishDevelopment(c);
    const spells = c.spells.filter((x) => x.prepared && x.castingClass === 'druid');
    expect(spells.map((x) => x.canonicalId)).toEqual(expect.arrayContaining(circleSpells(9, land)));
  }
});
it('natural terrain does not erase magical cost and ward blocks fey', () => {
  const { s, c, t } = setup('land');
  c.terrain = { surface: 'rough' } as Character['terrain'];
  expect(terrainCost(c, 5, 5, false, false)).toBe(5);
  expect(terrainCost(c, 5, 10, false, false)).toBe(10);
  t.creatureType = 'fey';
  expect(addCondition(s, c.id, 'charmed', 'test', t.id)).toBe(false);
  expect(addCondition(s, c.id, 'poisoned', 'test', t.id)).toBe(false);
  t.creatureType = 'humanoid';
  expect(addCondition(s, c.id, 'charmed', 'test', t.id)).toBe(true);
});
it('sanctuary blocks beast until success and remembers attacker', () => {
  const { s, c, t, attack, turn } = setup('land');
  t.creatureType = 'beast';
  turn(t);
  attack(t, 5);
  expect(c.hp.current).toBe(100);
  turn(t);
  attack(t, 19);
  expect(c.hp.current).toBe(97);
  expect(s.combat.effects.some((e) => e.tags.includes('domain-land-pass'))).toBe(true);
  campaignSchema.parse(s);
});
it('moon shape preserves concentration, heals form and reverts', () => {
  const { c, s, use, turn } = setup('moon');
  use('thousand', { choice: 'water' });
  syncEffectState(s);
  expect(c.concentration).toBe('Alter Self');
  wildShape(s, c, 'brown-bear');
  expect(c.weapons[0].magical).toBe(true);
  expect(c.concentration).toBe('Alter Self');
  c.wildShape!.hp = 1;
  turn();
  use('moonShift', { choice: '2' });
  expect(c.wildShape?.hp).toBe(7);
  expect(c.slots[1].remaining).toBe(c.slots[1].max - 1);
  expect(c.hp.current).toBe(100);
  revertShape(c);
  expect(c.creatureType).toBe('humanoid');
  endConcentration(s, c.id);
  syncEffectState(s);
  expect(c.modifiers.some((m) => m.id === 'effect:alterSwim')).toBe(false);
});
for (const el of ['air', 'earth', 'water', 'fire'])
  it('moon elemental ' + el + ' spends both uses', () => {
    const { s, c, pool } = setup('moon', 10);
    wildShape(s, c, 'element-' + el);
    expect(pool('wild-shape')).toBe(0);
    expect(c.creatureType).toBe('elemental');
    expect(c.attacksPerAction).toBe(2);
    campaignSchema.parse(s);
  });
it('elements require unlock and two uses', () => {
  for (const [branch, level] of [
    ['land', 20],
    ['moon', 9],
    ['moon', 10],
  ] as const) {
    const { s, c } = setup(branch, level);
    if (level === 10) c.resources.find((r) => r.id === 'wild-shape')!.remaining = 1;
    expect(() => wildShape(s, c, 'element-fire')).toThrow();
  }
});

it('valor armor reaction turns hit into miss', () => {
  const { s, c, t, use, target, attack } = setup('valor');
  use('inspire', { ...target, choice: 'ac' });
  t.armor.base = 10;
  t.armor.addDex = false;
  attack(c, 5);
  expect(s.combat.actors.find((a) => a.id === t.id)?.reaction).toBe(false);
  expect(t.hp.current).toBe(100);
});
it('natural recovery after resting restores selected slots once', () => {
  const { s, c, dm, pool } = setup('land', 7);
  s.combat.active = false;
  const manage = (params: object) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        characterId: c.id,
        revision: c.revision,
        requestId: randomUUID(),
        ...params,
      }),
      () => 4,
    );
  c.slots[2].remaining--;
  c.slots[0].remaining--;
  const recover = () =>
    manage({
      kind: 'resource',
      resourceId: 'natural-recovery',
      recoverySlots: [1, 0, 1, 0, 0, 0, 0, 0, 0],
    });
  expect(recover).toThrow();
  manage({ kind: 'rest', rest: 'short' });
  recover();
  expect(c.slots[2].remaining).toBe(c.slots[2].max);
  expect(pool('natural-recovery')).toBe(0);
  manage({ kind: 'rest', rest: 'long' });
  expect(pool('natural-recovery')).toBe(1);
});
it('moon alter self ends when concentration breaks and claws disappear', () => {
  const { s, c, use, attack, turn, t } = setup('moon');
  use('thousand', { choice: 'claws' });
  turn();
  attack(c, 17, { key: 'alter-claws' });
  expect(t.hp.current).toBe(96);
  endConcentration(s, c.id);
  turn();
  expect(() => attack(c, 17, { key: 'alter-claws' })).toThrow();
});
it('cutting words reduces damage once and never heals the target', () => {
  const { c, t, use, target, turn, attack, pool } = setup('lore');
  use('cutWords', { ...target, mode: 'on', choice: 'damage' });
  turn(t);
  attack(t);
  expect(c.hp.current).toBe(100);
  expect(pool(bi)).toBe(3);
});

import { greaterBeasts } from '../src/shared/beast-forms';
import { effectiveFeatures } from '../src/shared/character-extras';
it('higher forms unlock at every third Moon level', () => {
  for (const form of greaterBeasts) {
    const low = setup('moon', 3 * form.cr - 1);
    expect(() => wildShape(low.s, low.c, form.id)).toThrow();
    const { s, c } = setup('moon', 3 * form.cr);
    wildShape(s, c, form.id);
    expect(c.creatureType).toBe('beast');
    expect(c.wildShape?.hp).toBe(form.hp);
    campaignSchema.parse(s);
  }
});
it('elemental immunities expire with the form', () => {
  const { s, c } = setup('moon', 10);
  wildShape(s, c, 'element-fire');
  const immune = () => effectiveFeatures(c).some((f) => f.damageImmunities?.includes('fire'));
  expect(immune()).toBe(true);
  revertShape(c);
  expect(immune()).toBe(false);
});
it('forged Cutting Words 2d4 works for a druid against an enemy within 45 feet', () => {
  const { s, c, t, turn, use, target, attack, pool } = setup('moon', 6);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'druid',
        name: 'Pieśń lasu',
        die: '8',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Pieśń',
            level: 4,
            effect: 'domainPower',
            key: 'cutWords',
            value: 45,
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
  use('cutWords', { ...target, mode: 'on' });
  turn(t);
  expect(attack(t, 10).roll?.bonus).toBe(-4);
  expect(pool(bi)).toBe(3);
  campaignSchema.parse(s);
});
