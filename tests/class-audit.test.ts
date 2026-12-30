import { it, expect, describe } from 'vitest';
import { randomUUID } from 'node:crypto';
import { setup } from './subclass-fixture';
import {
  applyProgression,
  classes,
  weaponAttackBudget,
  slotMaximums,
} from '../src/shared/rule-packs';
import {
  blankCharacter,
  attackBonus,
  characterSchema,
  spellCastingAbility,
  armorClass,
  proficiency,
  spellLibrary,
} from '../src/shared/characters';
import { powerList, powers } from '../src/shared/domain-powers';
import { progressionSchema, type Progression } from '../src/shared/progression-schema';
import { alwaysPrepared } from '../src/shared/class-spells';
import { finishDevelopment } from '../src/server/development';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { generatedFeatures } from '../src/shared/character-build';
import { campaignSchema } from '../src/shared/model';
type Levels = Progression['classes'];
const branches = classes.flatMap((cl) =>
  cl.subclasses.map((b) => ({ classId: cl.id, subclassId: b.id, level: 10 })),
);
const pairs = branches.flatMap((a, i) =>
  branches
    .slice(i + 1)
    .filter((b) => b.classId !== a.classId)
    .map((b) => [a, b]),
);
const base = blankCharacter('audit', 'lira');
function profile(levels: Levels, choices: Record<string, string[]> = {}) {
  const c = structuredClone(base);
  c.progression = progressionSchema.parse({ raceId: 'human', classes: levels, choices });
  applyProgression(c);
  finishDevelopment(c);
  generatedFeatures(c);
  applyProgression(c);
  return c;
}
function battle(levels: Levels, choices: Record<string, string[]> = {}) {
  const f = setup('champion', 3);
  const { c, s, dm } = f;
  const built = profile(levels, choices);
  Object.assign(c, { ...built, id: c.id, ownerId: c.ownerId, hp: c.hp, weapons: c.weapons });
  f.turn();
  const manage = (kind: string, data: object = {}) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        requestId: randomUUID(),
        kind,
        characterId: c.id,
        revision: c.revision,
        ...data,
      }),
      () => 3,
    );
  return { ...f, manage };
}
const level = (sub: string, n: number) => ({
  ...branches.find((v) => v.subclassId === sub)!,
  level: n,
});
const ids = (c: typeof base) =>
  powerList(c.progression)
    .map((x) => x.id)
    .sort();
const pools = (c: typeof base) => c.resources.map((r) => r.id).sort();
describe('catalogue and advancement', () => {
  it('all classes and all levels of every registered subclass', () => {
    const errors: string[] = [];
    for (const cl of classes)
      for (const b of cl.subclasses)
        for (let n = 1; n <= 20; n++) {
          const l = { classId: cl.id, subclassId: n >= cl.subclassLevel ? b.id : '', level: n };
          try {
            const c = profile([l]);
            const keys = ids(c);
            const list = powerList(c.progression);
            if (
              list.some(
                (x) => x.level > n || x.rank !== n || (x.pool && !pools(c).includes(x.pool)),
              )
            )
              throw Error('wrong tier or missing pool');
            if (new Set(keys).size !== keys.length || new Set(pools(c)).size !== pools(c).length)
              throw Error('duplicate');
            if (c.level !== n || proficiency(c) !== 2 + Math.floor((n - 1) / 4))
              throw Error('level or proficiency');
            characterSchema.parse(c);
          } catch (error) {
            errors.push(b.id + ' ' + n + ' ' + String(error).slice(0, 120));
          }
        }
    expect(errors).toEqual([]);
  }, 60000);
  it('every cross-class pair in both orders preserves features, slots, class ranks and nonstacking attacks', () => {
    const single = new Map(branches.map((v) => [v.subclassId, profile([v])]));
    const errors: string[] = [];
    for (const [a, b] of pairs) {
      try {
        const ca = single.get(a.subclassId)!,
          cb = single.get(b.subclassId)!;
        const expected = [...new Set([...ids(ca), ...ids(cb)])].sort().join();
        const resources = [...new Set([...pools(ca), ...pools(cb)])].sort().join();
        const forward = profile([a, b]),
          reverse = profile([b, a]);
        for (const c of [forward, reverse]) {
          if (
            c.level !== 20 ||
            ids(c).join() !== expected ||
            pools(c).join() !== resources ||
            c.resources.length !== new Set(pools(c)).size
          )
            throw Error('resources or powers');
          if (
            c.attacksPerAction !== Math.max(ca.attacksPerAction, cb.attacksPerAction) ||
            weaponAttackBudget(c) !== c.attacksPerAction
          )
            throw Error('attacks');
          if (JSON.stringify(c.slots) !== JSON.stringify(forward.slots)) throw Error('slot order');
          if (new Set(c.spells.map((v) => v.id)).size !== c.spells.length)
            throw Error('duplicate spell ids');
          characterSchema.parse(c);
        }
      } catch (error) {
        errors.push(a.subclassId + ' + ' + b.subclassId + ' ' + String(error).slice(0, 110));
      }
    }
    console.log('cross-class pairs', pairs.length);
    expect(errors).toEqual([]);
  }, 60000);
  it('unequal class ranks stay local across all subclass pairs', () => {
    const errors: string[] = [];
    for (const pair of pairs)
      for (const [x, y] of [pair, [pair[1], pair[0]]]) {
        const a = { ...x, level: 3 },
          b = { ...y, level: 17 };
        const c = profile([a, b]);
        for (const pow of powerList(c.progression)) {
          const origin = pow.branch === a.classId || pow.branch === a.subclassId ? a : b;
          if (pow.rank !== origin.level || pow.level > origin.level)
            errors.push(x.subclassId + ' ' + y.subclassId + ' ' + pow.id);
        }
      }
    expect(errors).toEqual([]);
  }, 60000);
  it('each universal power can be attached to a different class with its pool and edited range', () => {
    const issues: string[] = [];
    for (const x of powers) {
      const cl = level(x.branch === 'champion' ? 'thief' : 'champion', 10);
      const c = profile([cl]);
      c.progression = progressionSchema.parse({
        ...c.progression,
        designs: [
          {
            branch: '',
            speed: 30,
            tags: [],
            description: '',
            type: 'class',
            base: cl.classId,
            name: 'Audyt',
            die: '10',
            blocks: [
              {
                name: 'Próba',
                level: 10,
                effect: 'domainPower',
                key: x.id,
                value: 35,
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
      const inserted = powerList(c.progression).find((v) => v.id === x.id);
      if (
        !inserted ||
        inserted.name !== 'Próba' ||
        inserted.rank !== 10 ||
        (x.range && inserted.range !== 35) ||
        (x.pool && !pools(c).includes(x.pool))
      )
        issues.push(x.id);
      if (x.id === 'inspire') {
        const pool = c.resources.find((v) => v.id === x.pool)!;
        expect(pool.recharge).toBe('short');
        expect(pool.description).toContain('d10');
      }
      c.progression.classes[0].level = 9;
      applyProgression(c);
      if (ids(c).includes(x.id)) issues.push('early ' + x.id);
    }
    expect(issues).toEqual([]);
  });
  for (const cl of classes.filter((c) => ['cleric', 'paladin'].includes(c.id)))
    for (const b of cl.subclasses)
      it('always prepared without spell guidance · ' + b.id, () => {
        const l = level(b.id, 17),
          c = profile([l]);
        const missing = alwaysPrepared(l).filter(
          (id) =>
            !c.spells.some(
              (sp) => (sp.canonicalId ?? sp.id) === id && sp.castingClass === cl.id && sp.prepared,
            ),
        );
        expect(missing).toEqual([]);
      });
});
it('first level half caster cannot remove slots from the only spellcasting class', () => {
  for (const [single, other] of [
    ['hunter', 'paladin'],
    ['devotion', 'ranger'],
  ] as const) {
    const a = level(single, 5);
    const p = profile([a, { classId: other, subclassId: '', level: 1 }]).progression!;
    expect(slotMaximums(p)).toEqual([4, 2]);
  }
});
it('priest and paladin spend the same channel and recover it only once', () => {
  const { c, s, use, target, manage, pool } = battle([level('life', 6), level('vengeance', 5)]);
  expect(pool()).toBe(2);
  use('vow', target);
  expect(pool()).toBe(1);
  c.hp.current = 20;
  use('preserve', { targets: [{ id: c.id, amount: 10 }] });
  expect(c.hp.current).toBe(30);
  expect(pool()).toBe(0);
  s.combat.active = false;
  manage('rest', { rest: 'short' });
  expect(pool()).toBe(2);
  expect(pools(c).filter((k) => k === 'channel-divinity')).toHaveLength(1);
});
it('pact smite spends only on a hit and ordinary slots survive short rest unchanged', () => {
  const { s, c, attack, turn, t, manage } = battle([level('devotion', 5), level('fiend', 5)]);
  const n = c.slots[2].remaining;
  attack(c, 1, { smiteSlot: 3, smitePact: true });
  expect(c.pactSlots.remaining).toBe(2);
  attack(c, 16, { smiteSlot: 3, smitePact: true });
  expect(c.pactSlots.remaining).toBe(1);
  expect(c.slots[2].remaining).toBe(n);
  expect(t.hp.current).toBe(85);
  turn();
  attack(c, 16, { smiteSlot: 1 });
  s.combat.active = false;
  manage('rest', { rest: 'short' });
  expect(c.pactSlots.remaining).toBe(2);
  expect(c.slots[0].remaining).toBe(3);
  campaignSchema.parse(s);
});
it('ranged weapons cannot smite even at short range', () => {
  const { c, attack } = battle([level('devotion', 5), level('hunter', 5)]);
  c.weapons[0].ranged = true;
  expect(() => attack(c, 16, { smiteSlot: 1 })).toThrow();
  expect(c.slots[0].remaining).toBe(4);
});
it('improved smite adds a die to each melee hit independently of the chosen slot', () => {
  const { c, attack, t } = battle([level('ancients', 11), level('champion', 3)]);
  attack();
  attack(c, 15, { smiteSlot: 1 });
  expect(t.hp.current).toBe(82);
});
it('second thief turn can trigger sneak again', () => {
  const { c, cmd, t, attack } = battle([level('thief', 17), level('champion', 3)]);
  c.weapons[0].ability = 'finesse';
  const hit = () => attack(c, 15, { sneakAttack: true, mode: 'advantage' });
  hit();
  expect(t.hp.current).toBe(70);
  cmd({ kind: 'next' });
  expect(c.id).toBeDefined();
  hit();
  expect(t.hp.current).toBe(40);
});
it('class order determines the first unarmored defense, not their sum', () => {
  const m = level('shadow', 5),
    b = level('berserker', 5);
  for (const [x, y, ac] of [
    [m, b, 14],
    [b, m, 12],
  ] as const) {
    const c = profile([x, y]);
    c.abilities.wis = 18;
    c.abilities.con = 14;
    expect(armorClass(c)).toBe(ac);
  }
});
it('rage interrupts wizard concentration and forbids spell use without losing slots', () => {
  const { c, cast, s, manage, turn } = battle([level('berserker', 4), level('abjuration', 6)]);
  c.spells = [structuredClone(spellLibrary.find((sp) => sp.id === 'haste')!)];
  c.spells[0].prepared = true;
  c.spells[0].castingClass = 'wizard';
  cast('haste', 3, { targetIds: [c.id] });
  expect(c.concentration).toBeTruthy();
  turn();
  manage('resource', { resourceId: 'rage' });
  expect(s.combat.concentrations).toHaveLength(0);
  const left = c.slots[2].remaining;
  expect(() => cast('haste', 3, { targetIds: [c.id] })).toThrow();
  expect(c.slots[2].remaining).toBe(left);
});
it('oath and domain copies of the same spell retain distinct casting abilities', () => {
  const c = profile([level('life', 10), level('devotion', 10)]);
  const copies = c.spells.filter((sp) => (sp.canonicalId ?? sp.id) === 'lesser-restoration');
  expect(copies.map((sp) => spellCastingAbility(c, sp)).sort()).toEqual(['cha', 'wis']);
  expect(new Set(copies.map((v) => v.id)).size).toBe(2);
});

it('multiclass armor, weapons, tools and skills are learned once without extra heavy armor', () => {
  const c = profile(
    [
      level('abjuration', 4),
      level('champion', 3),
      level('thief', 3),
      level('hunter', 3),
      level('lore', 3),
    ],
    {
      'multiskill:rogue': ['stealth'],
      'multiskill:ranger': ['survival'],
      'multiskill:bard': ['persuasion'],
      multiInstrument: ['Flet'],
    },
  );
  expect(c.proficiencies.armor).toEqual(expect.arrayContaining(['Lekki', 'Średni', 'Tarcze']));
  expect(c.proficiencies.armor).not.toContain('Ciężki');
  expect(c.proficiencies.weapons).toEqual(expect.arrayContaining(['Prosta', 'Bojowa']));
  expect(c.proficiencies.tools).toEqual(expect.arrayContaining(['Narzędzia złodziejskie', 'Flet']));
  expect(c.skillRanks).toMatchObject({ stealth: 1, survival: 1, persuasion: 1 });
});
it('fighter training affects imported martial weapons, not just the sheet', () => {
  const { c } = battle([level('illusion', 9), level('champion', 3)]);
  const w = { ...c.weapons[0], proficient: false, baseType: 'greatsword' };
  expect(attackBonus(c, w)).toBe(proficiency(c));
});
it('one advancement cannot swap the first class to change unarmored defense', () => {
  const { s, c, manage } = battle([level('berserker', 5), level('shadow', 5)]);
  s.combat.active = false;
  s.settings.advancement = 'milestone';
  Object.assign(c.abilities, { str: 14, dex: 14, wis: 18 });
  const plan = structuredClone(c.progression!);
  plan.classes.reverse();
  plan.classes[0].level++;
  expect(() => manage('advance', { plan })).toThrow(/kolejności/);
});
it('forged extra attack runs on a single-class fighter before their normal extra attack', () => {
  const c = profile([level('champion', 3)]);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        branch: '',
        speed: 30,
        tags: [],
        description: '',
        type: 'class',
        base: 'fighter',
        name: 'Szybkość',
        die: '10',
        blocks: [
          {
            name: 'Drugi atak',
            level: 3,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
            effect: 'domainPower',
            key: 'extraStrike',
            value: 1,
          },
        ],
      },
    ],
  });
  applyProgression(c);
  expect(c.attacksPerAction).toBe(2);
  expect(weaponAttackBudget(c)).toBe(2);
});
it('monk 1 cannot shrink a custom ki pool attached to another class', () => {
  const c = profile([level('champion', 8), { classId: 'monk', subclassId: '', level: 1 }]);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        branch: '',
        speed: 30,
        tags: [],
        description: '',
        type: 'class',
        base: 'fighter',
        name: 'Cienie',
        die: '10',
        blocks: [
          {
            name: 'Cienie',
            level: 3,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
            effect: 'domainPower',
            key: 'shadowArts',
            value: 60,
          },
        ],
      },
    ],
  });
  applyProgression(c);
  expect(c.resources.find((r) => r.id === 'ki')?.remaining).toBe(8);
});
it('a forged radiant rider uses the edited die alongside sneak and smite', () => {
  const { s, c, t, attack } = battle([level('illusion', 8), level('thief', 3)]);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        branch: '',
        speed: 30,
        tags: [],
        description: '',
        type: 'class',
        base: 'wizard',
        name: 'Cios',
        die: '6',
        blocks: [
          {
            name: 'Blask',
            level: 3,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
            effect: 'domainPower',
            key: 'radiantHit',
            value: 1,
            quantity: 2,
            sides: '4',
          },
          {
            name: 'Smite',
            level: 2,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
            effect: 'domainPower',
            key: 'divineSmite',
            value: 1,
          },
        ],
      },
    ],
  });
  applyProgression(c);
  c.weapons[0].ability = 'finesse';
  attack(c, 14, { mode: 'advantage', sneakAttack: true, smiteSlot: 1 });
  expect(t.hp.current).toBe(79);
  campaignSchema.parse(s);
});

it('a second fighter attack does not repeat rogue damage', () => {
  const { c, t, attack } = battle([level('champion', 5), level('thief', 3)]);
  c.weapons[0].ability = 'finesse';
  const hit = () => attack(c, 14, { sneakAttack: true, mode: 'advantage' });
  hit();
  expect(t.hp.current).toBe(91);
  hit();
  expect(t.hp.current).toBe(88);
});
it('levelling into rogue grants one skill, no new saving throw and no retraining on next level', () => {
  const { s, c, manage } = battle([level('illusion', 3)]);
  s.combat.active = false;
  s.settings.advancement = 'milestone';
  Object.assign(c.abilities, { int: 16, dex: 16 });
  const saves = [...c.saveProficiencies];
  const plan = structuredClone(c.progression!);
  plan.classes.push({ classId: 'rogue', level: 1, subclassId: '' });
  plan.choices['multiskill:rogue'] = ['stealth'];
  manage('advance', { plan });
  expect(c.skillRanks.stealth).toBe(1);
  expect(c.saveProficiencies).toEqual(saves);
  plan.classes[1].level++;
  plan.choices['multiskill:rogue'] = ['athletics'];
  expect(() => manage('advance', { plan })).toThrow(/biegłości/);
});

it('pact smite is spent on a hit from an echo, Action Surge opens a second attack action', () => {
  const { c, b, t, s, attack, use, manage } = battle([
    level('echo-knight', 5),
    level('devotion', 5),
    level('fiend', 5),
  ]);
  b.x = 696;
  const pool = c.resources.find((r) => r.id === 'unleash-incarnation')!;
  pool.remaining = pool.max = 2;
  use('projection', { points: [{ x: 648, y: 504 }] });
  const deliveryId = s.characters.at(-1)!.id;
  attack(c, 15, { deliveryId, smitePact: true, smiteSlot: 3 });
  expect(t.hp.current).toBe(85);
  expect(c.pactSlots.remaining).toBe(1);
  attack(c, 15, { deliveryId, unleash: true });
  expect(() => attack(c, 15, { deliveryId, unleash: true })).toThrow();
  attack(c, 15, { deliveryId });
  manage('resource', { resourceId: 'action-surge' });
  attack(c, 15, { deliveryId });
  attack(c, 15, { deliveryId, unleash: true });
  expect(pool.remaining).toBe(0);
  expect(t.hp.current).toBe(73);
  campaignSchema.parse(s);
});
it('forged projection uses the configured reach and recovery dice outside fighter', async () => {
  const { breakProjection } = await import('../src/server/projections');
  const { c, s, use } = battle([level('illusion', 8)]);
  const block = {
    level: 1,
    cost: 'free',
    recharge: 'long',
    scale: 'fixed',
    note: '',
    effect: 'domainPower',
    value: 25,
  };
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'wizard',
        name: 'Odbicia',
        die: '6',
        description: '',
        speed: 30,
        tags: [],
        branch: '',
        blocks: [
          { ...block, name: 'Kopia', key: 'projection' },
          { ...block, name: 'Powrót', key: 'projectionLife', quantity: 3, sides: '4' },
        ],
      },
    ],
  });
  applyProgression(c);
  use('projection', { points: [{ x: 744, y: 504 }] });
  use('projectionLife', { mode: 'on' });
  breakProjection(s, s.characters.at(-1)!, (n) => n);
  expect(c.hp.temp).toBe(12);
  campaignSchema.parse(s);
});
