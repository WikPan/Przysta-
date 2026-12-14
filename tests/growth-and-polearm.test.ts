import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createCampaign } from '../src/server/campaign';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { blankCharacter, spellLibrary } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { growthErrors } from '../src/shared/growth';
import { applyFeatDevelopment, featScoreOptions } from '../src/shared/feat-development';
import { featChoiceErrors } from '../src/shared/development';
import { itemCatalog } from '../src/shared/item-catalog';
import { polearmBonusEligible } from '../src/shared/polearm';
import { performAction, performDamage, sheetActionSchema } from '../src/server/character-actions';
import { offerOpportunity } from '../src/server/opportunity';
import { submitAction } from '../src/server/action-workflow';
import { receiveHealing, consumeAction } from '../src/server/combat-rules';
import { featRules } from '../src/shared/feat-rules';
import { feats } from '../src/shared/rule-packs';
import { installDevelopmentSpells } from '../src/shared/development-spells';
import { applySpellSniper } from '../src/shared/feat-spells';
import { beginTurn, combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { addCondition } from '../src/server/combat-rules';

function growthFixture() {
  const s = createCampaign(),
    dm = s.identities[0];
  const id = manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'build',
      requestId: randomUUID(),
      name: 'Growth',
      plan: {
        raceId: 'human',
        subraceId: 'standard',
        classes: [{ classId: 'wizard', level: 3, subclassId: 'abjuration' }],
      },
      abilities: { str: 10, dex: 14, con: 14, int: 16, wis: 12, cha: 8 },
    }),
    () => 10,
  ) as string;
  return { s, dm, c: s.characters.find((c) => c.id === id)! };
}
const advance = (c: ReturnType<typeof growthFixture>['c'], plan: unknown) =>
  manageSchema.parse({
    kind: 'advance',
    requestId: randomUUID(),
    characterId: c.id,
    revision: c.revision,
    plan,
  });
describe('mandatory growth independent of spell guidance', () => {
  it('rejects skipping level-four ASI even with guidance disabled and refuses a subclass change', () => {
    const { s, dm, c } = growthFixture(),
      p = structuredClone(c.progression!);
    p.classes[0].level = 4;
    expect(() => manageCharacter(s, dm, advance(c, p), () => 10)).toThrow('wybierz');
    p.choices['asi:wizard:4'] = ['int', 'int'];
    p.classes[0].subclassId = 'necromancy';
    expect(() => manageCharacter(s, dm, advance(c, p), () => 10)).toThrow('Podklasa');
  });
  it('applies +2 exactly once, freezes that choice, and does not grant another ASI at level five', () => {
    const { s, dm, c } = growthFixture(),
      p = structuredClone(c.progression!);
    p.classes[0].level = 4;
    p.choices['asi:wizard:4'] = ['int', 'int'];
    manageCharacter(s, dm, advance(c, p), () => 10);
    expect(c.abilities.int).toBe(18);
    const next = structuredClone(c.progression!);
    next.classes[0].level = 5;
    const bad = structuredClone(next);
    bad.choices['asi:wizard:4'] = ['dex', 'dex'];
    expect(() => manageCharacter(s, dm, advance(c, bad), () => 10)).toThrow('zapisany');
    manageCharacter(s, dm, advance(c, next), () => 10);
    expect(c.abilities.int).toBe(18);
  });
  it('validates +1/+1, the cap of twenty, and feat acquisition slots', () => {
    const { c } = growthFixture(),
      p = structuredClone(c.progression!);
    p.classes[0].level = 4;
    p.choices['asi:wizard:4'] = ['int', 'wis'];
    expect(growthErrors(p, c.abilities, c.progression)).toEqual([]);
    p.choices['asi:wizard:4'] = ['int', 'int'];
    expect(growthErrors(p, { ...c.abilities, int: 19 }, c.progression).join()).toContain('20');
    p.choices['asi:wizard:4'] = ['feat', ''];
    expect(growthErrors(p, c.abilities, c.progression).length).toBeGreaterThan(0);
  });
  it.each(Object.entries(featScoreOptions))(
    'applies the stat increase for %s without duplicate advancement',
    (id, options) => {
      const c = blankCharacter('test', 'dm');
      c.progression = progressionSchema.parse({
        raceId: 'human',
        classes: [{ classId: 'fighter', level: 4 }],
        feats: [id],
        choices: {
          [`feat:${id}`]: [options[0]],
          'feat:linguist': ['Abyssal', 'Celestial', 'Sylvan'],
        },
      });
      expect(featChoiceErrors(c.progression)).toEqual([]);
      applyFeatDevelopment(c);
      expect(c.abilities[options[0]]).toBe(11);
      const old = structuredClone(c.progression);
      applyFeatDevelopment(c, old);
      expect(c.abilities[options[0]]).toBe(11);
    },
  );
  it('has concrete rule explanations for every listed feat', () => {
    for (const feat of feats) {
      expect(featRules[feat.name]?.effects.length, feat.name).toBeGreaterThan(0);
      expect(featRules[feat.name]?.requires).toBeTruthy();
    }
  });
});
function combatFixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    c = blankCharacter('lira', dm.id, 'Polearm'),
    enemy = blankCharacter('kobold-1', dm.id, 'Target');
  s.characters = [c, enemy];
  c.abilities.str = 16;
  c.attacksPerAction = 2;
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'fighter', level: 5, subclassId: 'champion' }],
    feats: ['polearm-master'],
  });
  c.weapons = [
    {
      ...structuredClone(itemCatalog.find((e) => e.item.id === 'quarterstaff')!.weapon!),
      equipped: true,
    },
  ];
  enemy.hp = { max: 100, current: 100, temp: 0 };
  enemy.armor.base = 10;
  s.scene.tokens = s.scene.tokens.filter((t) => [c.id, enemy.id].includes(t.id));
  Object.assign(s.scene.tokens[0], { x: 504, y: 504 });
  Object.assign(s.scene.tokens[1], { x: 552, y: 504 });
  s.combat.active = true;
  s.combat.round = 1;
  s.combat.currentId = c.id;
  s.combat.actors = [c, enemy].map((c) => ({
    id: c.id,
    initiative: 10,
    action: true,
    bonus: true,
    reaction: true,
    attacks: c.attacksPerAction,
    attackAction: false,
    attackWeapons: [],
    moved: 0,
    turnStart: null,
    bonusSpell: false,
    incompatibleSpell: false,
  }));
  return { s, dm, c, enemy };
}
function attack(f: ReturnType<typeof combatFixture>, bonus = false, extra: object = {}) {
  const input = sheetActionSchema.parse({
    requestId: randomUUID(),
    characterId: f.c.id,
    kind: 'weapon',
    key: f.c.weapons[0].id,
    targeted: true,
    targetIds: [f.enemy.id],
    mode: 'normal',
    polearmBonus: bonus,
    combatRevision: f.s.combat.revision,
    ...extra,
  });
  performAction(
    f.s,
    f.dm,
    input,
    () => 15,
    () => 3,
  );
  return f.s.chat.find((e) => e.id === input.requestId)!;
}
describe('Polearm Master action economy and reach entry', () => {
  it('requires Attack before the d4 bonus and spends only the bonus action for it', () => {
    const f = combatFixture();
    expect(() => attack(f, true)).toThrow('Polearm Master');
    attack(f);
    const actor = f.s.combat.actors[0];
    expect(actor.attacks).toBe(1);
    expect(polearmBonusEligible(f.c, f.s.combat, f.c.weapons[0])).toBe(true);
    const e = attack(f, true);
    expect(e.action!.parts[0]).toMatchObject({
      count: 1,
      sides: '4',
      type: 'bludgeoning',
      bonus: 3,
    });
    expect(actor.bonus).toBe(false);
    expect(actor.attacks).toBe(1);
    expect(() => attack(f, true)).toThrow('Polearm Master');
    performDamage(
      f.s,
      f.dm,
      { requestId: randomUUID(), characterId: f.c.id, entryId: e.id },
      () => 3,
    );
    expect(e.action!.damageTotal).toBe(6);
  });
  it('pike gives an entry reaction but no bonus d4', () => {
    const f = combatFixture();
    f.c.weapons = [
      {
        ...structuredClone(itemCatalog.find((e) => e.item.id === 'pike')!.weapon!),
        equipped: true,
      },
    ];
    attack(f);
    expect(polearmBonusEligible(f.c, f.s.combat, f.c.weapons[0])).toBe(false);
    const t = f.s.scene.tokens[0],
      from = { x: t.x + 144, y: t.y },
      to = { x: t.x + 48, y: t.y };
    expect(offerOpportunity(f.s, f.enemy.id, from, to, 10)).toBe(true);
    const window = f.s.combat.opportunities![0];
    expect(window.from.x).toBeCloseTo(t.x + 96);
    f.s.combat.currentId = f.enemy.id;
    attack(f, false, { opportunityId: window.id });
    expect(f.s.combat.actors[0].reaction).toBe(false);
  });
  it('does not grant a reach-entry reaction without the feat', () => {
    const f = combatFixture();
    f.c.progression!.feats = [];
    const t = f.s.scene.tokens[0];
    expect(
      offerOpportunity(f.s, f.enemy.id, { x: t.x + 144, y: t.y }, { x: t.x + 48, y: t.y }, 10),
    ).toBe(false);
  });
});
describe('feat spell mechanics and cantrip conditions', () => {
  it('expires Shocking Grasp at the next caster turn start and Chill Touch at its end', () => {
    const f = combatFixture();
    addCondition(f.s, f.enemy.id, 'healingBlocked', 'Chill Touch', f.c.id, null, 1);
    addCondition(f.s, f.enemy.id, 'shocked', 'Shocking Grasp', f.c.id, null, 1);
    f.s.combat.round++;
    beginTurn(f.s, f.c.id, () => 10);
    expect(f.s.combat.effects.some((e) => e.condition === 'shocked')).toBe(false);
    expect(f.s.combat.effects.some((e) => e.condition === 'healingBlocked')).toBe(true);
    combatCommand(
      f.s,
      f.dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: f.s.combat.revision,
        kind: 'next',
      }),
      () => 10,
    );
    expect(f.s.combat.effects.some((e) => e.condition === 'healingBlocked')).toBe(false);
  });
  it('installs Spell Sniper with its chosen class ability and doubles attack ranges', () => {
    const c = blankCharacter('s', 'dm');
    c.progression = progressionSchema.parse({
      raceId: 'human',
      classes: [{ classId: 'fighter', level: 4 }],
      feats: ['spell-sniper'],
      choices: { 'feat:spell-sniper': ['warlock', 'eldritch-blast'] },
    });
    installDevelopmentSpells(
      c,
      JSON.parse(readFileSync('public/compendium/srd-spells.json', 'utf8')),
    );
    const spell = c.spells.find((s) => s.id === 'eldritch-blast:spell-sniper')!;
    expect(spell.castingAbility).toBe('cha');
    expect(applySpellSniper(c, structuredClone(spell)).targeting.rangeFeet).toBe(240);
  });
  it('Chill Touch blocks healing and Shocking Grasp prevents reactions', () => {
    for (const id of ['chill-touch', 'shocking-grasp']) {
      const f = combatFixture();
      f.s.combat.active = false;
      f.s.settings.autoResolve = true;
      f.c.spells = [structuredClone(spellLibrary.find((s) => s.id === id)!)];
      const before = f.enemy.hp.current;
      submitAction(
        f.s,
        f.dm,
        sheetActionSchema.parse({
          requestId: randomUUID(),
          characterId: f.c.id,
          kind: 'spell',
          key: id,
          slotLevel: 0,
          mode: 'normal',
          targeted: true,
          targetIds: [f.enemy.id],
        }),
        () => 15,
        () => 3,
      );
      expect(f.enemy.hp.current).toBeLessThan(before);
      if (id === 'chill-touch') {
        const hp = f.enemy.hp.current;
        receiveHealing(f.s, f.enemy, 20);
        expect(f.enemy.hp.current).toBe(hp);
      } else expect(() => consumeAction(f.s, f.enemy, 'reaction')).toThrow('Shocking Grasp');
    }
  });
});
