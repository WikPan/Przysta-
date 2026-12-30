import { chatSchema } from '../src/shared/model';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { classes, applyProgression, validateProgression } from '../src/shared/rule-packs';
import { subclassFeatures } from '../src/shared/subclass-tracks';
import {
  progressionSchema,
  campaignSettingsSchema,
  lineageSchema,
  traitBlockSchema,
} from '../src/shared/progression-schema';
import { blankCharacter, characterSchema, armorClass, skillRank } from '../src/shared/characters';
import { generatedFeatures, profileHP } from '../src/shared/character-build';
import { characterTags, darkvisionFeet, immunityReason } from '../src/shared/character-extras';
import { createCampaign } from '../src/server/campaign';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { damageAdjustment } from '../src/server/rules-runtime';
import { libraryCommand, libraryCommandSchema } from '../src/server/library';
const phb = classes.flatMap((c) =>
  c.subclasses
    .filter((x) => x.pack === 'phb-2014')
    .map((s) => ({ classId: c.id, subclassId: s.id, level: 10 })),
);
function build(rows: typeof phb) {
  const c = blankCharacter('hero', 'dm', 'Postać');
  c.progression = progressionSchema.parse({ raceId: 'human', classes: rows });
  applyProgression(c);
  generatedFeatures(c);
  return c;
}
it('covers every PHB 2014 subclass and pair of different classes at 10+10', () => {
  expect(phb.length).toBe(40);
  for (const [i, row] of phb.entries())
    for (const other of phb.slice(i + 1)) {
      if (row.classId === other.classId) continue;
      const c = build([row, other]);
      const tags = characterTags(c);
      expect(tags).toContain('subclass-' + row.subclassId);
      expect(tags).toContain('subclass-' + other.subclassId);
      expect(c.level).toBe(20);
      expect(new Set(c.resources.map((x) => x.id)).size).toBe(c.resources.length);
    }
}, 30000);
for (const row of phb)
  it('levels 1–20 · ' + row.classId + ' · ' + row.subclassId, () => {
    const features = subclassFeatures(row.subclassId);
    const unlock = classes.find((x) => x.id === row.classId)!.subclassLevel;
    expect(features[0].level).toBe(unlock);
    for (let level = 1; level <= 20; level++) {
      const c = build([{ ...row, level, subclassId: level >= unlock ? row.subclassId : '' }]);
      expect(c.features.filter((f) => f.tags?.includes('subclass')).map((f) => f.name)).toEqual(
        features.filter((t) => t.level <= level).map((t) => t.name),
      );
      expect(c.resources.every((r) => r.max === r.remaining)).toBe(true);
      expect(validateProgression(c.progression!, campaignSettingsSchema.parse({}))).toEqual([]);
      characterSchema.parse(c);
    }
  });
it('stores designs on character, applies effects and preserves spending across recomputation', () => {
  const s = createCampaign(),
    dm = s.identities.find((x) => x.role === 'dm')!;
  const block = (effect: string, key = 'fire', value = 1, level = 1) =>
    traitBlockSchema.parse({
      name: effect,
      effect,
      level,
      value,
      key,
      cost: 'free',
      recharge: 'short',
      scale: 'fixed',
      note: '',
    });
  const designs = [
    lineageSchema.parse({
      name: 'Salamandra',
      type: 'race',
      tags: ['plomien'],
      base: 'custom',
      creature: 'fey',
      size: 'tiny',
      branch: '',
      speed: 35,
      die: '8',
      blocks: [block('resist'), block('vision', '', 90), block('skill', 'arcana')],
      description: '',
    }),
    lineageSchema.parse({
      name: 'Strażnik',
      type: 'class',
      tags: [],
      base: 'fighter',
      branch: '',
      speed: 30,
      die: '12',
      blocks: [block('ac'), block('hp')],
      description: '',
    }),
    lineageSchema.parse({
      name: 'Wulkan',
      type: 'subclass',
      base: 'fighter',
      branch: 'custom',
      speed: 30,
      die: '10',
      tags: [],
      blocks: [block('pool', '', 3, 3), block('immune', 'cold', 1, 5)],
      description: '',
    }),
  ];
  for (const d of designs)
    libraryCommand(
      s,
      dm,
      libraryCommandSchema.parse({
        kind: 'save',
        requestId: randomUUID(),
        entry: {
          kind: d.type === 'race' ? 'races' : 'classes',
          name: d.name,
          id: randomUUID(),
          ownerId: dm.id,
          data: d,
        },
      }),
    );
  const id = manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'build',
      name: 'Ira',
      requestId: randomUUID(),
      plan: {
        raceId: 'custom',
        classes: [{ classId: 'fighter', level: 3, subclassId: 'custom' }],
        designs: s.compendium.map((x) => x.data),
      },
    }),
    () => 3,
  );
  const c = s.characters.find((x) => x.id === id)!;
  expect(c.className).toBe('Strażnik 3');
  expect(c.subclass).toBe('Wulkan');
  expect(c.ancestry).toBe('Salamandra');
  expect(c.speed).toBe(35);
  expect(c.creatureType).toBe('fey');
  expect(c.size).toBe('tiny');
  expect(c.hitDice[0].sides).toBe(12);
  expect(c.progression?.hpHistory[0].value).toBe(12);
  expect(c.hp.max).toBe(profileHP(c));
  expect(armorClass(c)).toBeGreaterThan(10);
  expect(characterTags(c)).toContain('plomien');
  expect(skillRank(c, 'arcana')).toBe(1);
  expect(darkvisionFeet(c)).toBe(90);
  expect(damageAdjustment(c, 13, 'fire', true).amount).toBe(6);
  expect(damageAdjustment(c, 13, 'cold', true).amount).toBe(13);
  const r = c.resources.find((r) => r.name === 'pool')!;
  const send = (kind: string) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({ kind, requestId: randomUUID(), characterId: c.id, resourceId: r.id }),
      () => 3,
    );
  send('resource');
  applyProgression(c);
  expect(c.resources.find((x) => x.id === r.id)?.remaining).toBe(2);
  send('rest');
  expect(c.resources.find((x) => x.id === r.id)?.remaining).toBe(3);
  c.progression!.classes[0].level = 5;
  applyProgression(c);
  generatedFeatures(c);
  expect(damageAdjustment(characterSchema.parse(c), 13, 'cold', true).amount).toBe(0);
});

import { installDevelopmentSpells } from '../src/shared/development-spells';
import { alwaysPrepared } from '../src/shared/class-spells';
import { readFileSync } from 'node:fs';
it('all ten domains and oaths install two spells per threshold without duplicates', () => {
  const catalog = JSON.parse(readFileSync('public/compendium/srd-spells.json', 'utf8'));
  for (const cl of phb.filter((x) => ['cleric', 'paladin'].includes(x.classId))) {
    const c = build([{ ...cl, level: 20 }]);
    const p = c.progression!;
    p.choices.guided = ['yes'];
    installDevelopmentSpells(c, catalog);
    installDevelopmentSpells(c, catalog, p);
    expect(alwaysPrepared(p.classes[0])).toHaveLength(10);
    const prepared = c.spells.filter((x) => x.prepared && x.castingClass === cl.classId);
    expect(prepared.filter((x) => x.level > 0)).toHaveLength(10);
    expect(prepared.filter((x) => x.level === 0)).toHaveLength(
      ['nature', 'light'].includes(cl.subclassId) ? 1 : 0,
    );
  }
});

for (const subclassId of ['champion', 'battle-master'])
  it('initiative · ' + subclassId, () => {
    const state = createCampaign(),
      dm = state.identities.find((x) => x.role === 'dm')!;
    const c = build([{ classId: 'fighter', level: 18, subclassId }]);
    c.id = state.scene.tokens[0].id;
    c.ownerId = dm.id;
    state.characters = [c];
    c.hp = { max: 100, current: 30, temp: 0 };
    const dice = c.resources.find((r) => r.id === 'superiority');
    if (dice) dice.remaining = 0;
    combatCommand(
      state,
      dm,
      combatCommandSchema.parse({
        kind: 'start',
        requestId: randomUUID(),
        revision: state.combat.revision,
        tokenIds: [c.id],
      }),
      () => 12,
    );
    if (subclassId === 'champion') expect(c.hp.current).toBeGreaterThan(30);
    else expect(dice?.remaining).toBe(1);
  });

for (const effect of ['healing', 'damage'])
  it('Life and Abjuration · ' + effect, () => {
    const s = createCampaign(),
      dm = s.identities.find((x) => x.role === 'dm')!;
    const caster = build([{ classId: 'cleric', subclassId: 'life', level: 6 }]);
    const target = build([{ classId: 'wizard', subclassId: 'abjuration', level: 14 }]);
    target.id = 'wizard';
    s.characters = [caster, target];
    for (const c of s.characters) c.hp = { max: 60, current: 20, temp: 0 };
    const id = randomUUID();
    s.chat.push(
      chatSchema.parse({
        id,
        at: '',
        kind: 'system',
        author: 'dm',
        text: '',
        action: {
          characterId: caster.id,
          sourceId: effect === 'healing' ? 'cure-wounds' : 'guiding-bolt',
          sourceType: 'spell',
          label: effect,
          parts: [],
          critical: false,
          resolved: true,
          targets: [{ id: target.id, applied: false, checkId: null }],
          damageTotal: 8,
          damageByType: [{ type: 'radiant', amount: 8 }],
          slotLevel: 1,
          effect,
        },
      }),
    );
    combatCommand(
      s,
      dm,
      combatCommandSchema.parse({
        kind: 'apply',
        requestId: randomUUID(),
        revision: s.combat.revision,
        id,
        targetId: target.id,
        accept: true,
      }),
      () => 10,
    );
    expect(target.hp.current).toBe(effect === 'healing' ? 31 : 16);
    expect(caster.hp.current).toBe(effect === 'healing' ? 23 : 20);
  });

it('subclass protections apply on unlock and respect magical damage', () => {
  for (const [subclassId, level, type, amount] of [
    ['necromancy', 10, 'necrotic', 6],
    ['great-old-one', 10, 'psychic', 6],
    ['land', 10, 'poison', 0],
    ['war', 17, 'slashing', 6],
  ] as const) {
    const row = phb.find((x) => x.subclassId === subclassId)!;
    expect(damageAdjustment(build([{ ...row, level: level - 1 }]), 13, type).amount).toBe(13);
    const c = build([{ ...row, level }]);
    expect(damageAdjustment(c, 13, type).amount).toBe(amount);
    expect(damageAdjustment(c, 13, type, true).amount).toBe(subclassId === 'war' ? 13 : amount);
  }
  const fey = phb.find((x) => x.subclassId === 'archfey')!;
  expect(immunityReason(build([{ ...fey, level: 9 }]), 'charmed')).toBeFalsy();
  expect(immunityReason(build([{ ...fey, level: 10 }]), 'charmed')).toBeTruthy();
});
