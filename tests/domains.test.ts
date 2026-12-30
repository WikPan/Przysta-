import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
import { receiveDamage, endConcentration } from '../src/server/combat-rules';
import { blankCharacter, spellLibrary, type Character } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { applyProgression } from '../src/shared/rule-packs';
import { finishDevelopment } from '../src/server/development';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction } from '../src/server/action-workflow';
import { powerList, illusionOrigin } from '../src/shared/domain-powers';
import { attackConditions } from '../src/shared/attack-conditions';
import { corona } from '../src/server/domain-powers';
import { campaignSchema } from '../src/shared/model';
function setup(subclassId: string, level = 17) {
  const s = createCampaign(),
    dm = s.identities.find((x) => x.role === 'dm')!;
  const c = blankCharacter('lira', 'lira', 'Klara'),
    t = blankCharacter('kobold-1', 'dm', 'Cel');
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'cleric', subclassId, level }],
  });
  c.abilities.wis = 18;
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
  return { s, c, t, use, a, b, pool, attack, turn, target };
}
it('life divides a bounded pool and rejects illegal recipients before spending', () => {
  const { s, c, t, use, pool } = setup('life', 6);
  c.hp.current = 40;
  t.hp.current = 15;
  const split = {
    targets: [
      { id: c.id, amount: 10 },
      { id: t.id, amount: 20 },
    ],
  };
  t.creatureType = 'undead';
  expect(() => use('preserve', split)).toThrow();
  expect(pool()).toBe(2);
  t.creatureType = 'humanoid';
  use('preserve', split);
  expect([c.hp.current, t.hp.current, pool()]).toEqual([50, 35, 1]);
  expect(s.combat.actors[0].action).toBe(false);
  expect(c.proficiencies.armor).toContain('Ciężki');
});
it('knowledge gives expertise, temporary training, suggestions and vision concentration', () => {
  const { s, c, use, target, turn, attack } = setup('knowledge');
  expect(c.skillRanks.arcana).toBe(2);
  expect(c.languages.length).toBeGreaterThanOrEqual(2);
  use('ages', { choice: 'stealth' });
  expect(
    attack(c, 10, { kind: 'skill', key: 'stealth', targetIds: [] }).roll!.bonus,
  ).toBeGreaterThanOrEqual(6);
  turn();
  use('thought', target);
  turn();
  use('thought', { ...target, choice: 'Wróć do domu' });
  expect(c.concentration).toBe('Suggestion');
  use('vision', { choice: 'Zamek' });
  expect(c.concentration).toBe('Visions of the Past');
  expect(s.combat.concentrations).toHaveLength(1);
});
it('light blinds an attacker, dawn saves for half, corona follows the caster', () => {
  const { s, c, t, b, use, target, attack, turn, pool } = setup('light');
  expect(c.spells.some((x) => x.canonicalId === 'light')).toBe(true);
  use('flare', { mode: 'on' });
  use('dawn', target, 20);
  expect(t.hp.current).toBe(89);
  turn(t);
  expect(attack(t).roll!.mode).toBe('disadvantage');
  expect(pool('warding-flare')).toBe(3);
  turn();
  use('corona', target);
  expect(corona(s, t.id, 'fire')).toBe(true);
  expect(corona(s, t.id, 'cold')).toBe(false);
  b.x += 900;
  expect(corona(s, t.id, 'radiant')).toBe(false);
});
it('nature charm ends on damage, command spends bonus and resistance spends reaction', () => {
  const { s, c, t, use, target, attack, turn } = setup('nature');
  expect(c.spells.some((x) => x.canonicalId === 'guidance')).toBe(true);
  t.creatureType = 'beast';
  use('charm', target);
  use('master', { choice: 'Pilnuj wejścia' });
  expect(s.combat.actors[0].bonus).toBe(false);
  expect(s.combat.effects[0].label).toContain('Pilnuj');
  receiveDamage(s, t, 1);
  expect(s.combat.effects.some((e) => e.condition === 'charmed')).toBe(false);
  use('dampen', { mode: 'on' });
  turn(t);
  t.weapons[0].damage.type = 'fire';
  attack(t);
  expect(c.hp.current).toBe(99);
  expect(s.combat.actors.find((a) => a.id === c.id)?.reaction).toBe(false);
});
it('tempest reacts, maximizes two d8 and pushes only after lightning damage', () => {
  const { c, t, b, use, attack, turn, pool } = setup('tempest');
  use('sky', { choice: 'outside' });
  use('wrath', { mode: 'lightning' });
  use('maximise', { mode: 'on' });
  use('bolt', { mode: 'on' });
  turn(t);
  attack(t);
  expect(t.hp.current).toBe(84);
  expect(b.x).toBeGreaterThan(552);
  expect(pool()).toBe(1);
  expect(c.autoTraits.maximise).toBe('off');
});
it('war spends channel only on convertible miss and allows exactly one bonus attack', () => {
  const { c, t, use, pool, attack, s } = setup('war');
  use('guide', { mode: 'on' });
  use('priest', { mode: 'on' });
  attack(c, 3);
  expect(t.hp.current).toBeLessThan(100);
  expect(pool()).toBe(1);
  attack();
  expect(s.combat.actors[0].bonus).toBe(false);
  expect(pool('war-priest')).toBe(3);
  expect(() => attack()).toThrow();
});
it('war blessing protects an ally’s attack, never converts natural 1', () => {
  const { c, t, use, target, attack, turn, pool } = setup('war');
  use('warBless', { mode: 'on', ...target });
  turn(t);
  attack(t, 1);
  expect(pool()).toBe(2);
  turn(t);
  attack(t, 3);
  expect(pool()).toBe(1);
  expect(c.hp.current).toBeLessThan(100);
});
it('trickery supports four moving copies, concentration, stealth and breaking invisibility', () => {
  const { s, c, t, use, target, attack, turn } = setup('trickery');
  use('blessing', target);
  expect(attack(t, 10, { kind: 'skill', key: 'stealth', targetIds: [] }).roll?.mode).toBe(
    'advantage',
  );
  turn();
  const points = [1, 2, 3, 4].map((i) => ({ x: 552, y: 504 + 48 * i }));
  use('copy', { points });
  const copy = s.combat.effects.find((e) => e.position)!;
  expect(attackConditions(s, c.id, t.id, 'normal').mode).toBe('advantage');
  use('copy', { points: points.map((p) => ({ ...p, x: p.x + 48 })) });
  expect(illusionOrigin(s, c.id, copy.id)?.x).toBe(600);
  expect(campaignSchema.parse(s).combat.effects.filter((e) => e.position)).toHaveLength(4);
  endConcentration(s, c.id);
  expect(illusionOrigin(s, c.id, copy.id)).toBeUndefined();
  turn();
  use('cloak');
  turn();
  attack();
  expect(s.combat.effects.some((e) => e.condition === 'invisible')).toBe(false);
});
it('custom grant uses owner level, shared channel and selected radius', () => {
  const { c } = setup('war', 4);
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'cleric',
        name: 'Sun',
        die: '8',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Wave',
            level: 4,
            effect: 'domainPower',
            key: 'dawn',
            value: 45,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
          },
        ],
      },
    ],
  });
  expect(powerList(c.progression).find((x) => x.id === 'dawn')).toMatchObject({
    rank: 4,
    range: 45,
  });
});

it('casts a touch spell from a copy and rejects that origin when concentration ends', () => {
  const { s, c, b, attack, use, turn } = setup('trickery', 6);
  b.x = 744;
  c.spells = [structuredClone(spellLibrary.find((x) => x.id === 'shocking-grasp')!)];
  const spell = { kind: 'spell', key: 'shocking-grasp' };
  use('copy', { points: [{ x: 696, y: 504 }] });
  turn();
  const id = s.combat.effects.find((e) => e.position)!.id;
  expect(() => attack(c, 15, spell)).toThrow();
  attack(c, 15, { ...spell, deliveryId: id });
  endConcentration(s, c.id);
  turn();
  expect(() => attack(c, 15, { ...spell, deliveryId: id })).toThrow();
});
it('rolls a temporary tool check without charging the channel twice', () => {
  const { c, use, attack, pool } = setup('knowledge', 6);
  use('ages', { choice: 'Narzędzia złodziejskie' });
  expect(
    attack(c, 10, {
      kind: 'ability',
      key: 'dex',
      targetIds: [],
      trainingTool: 'Narzędzia złodziejskie',
    }).roll?.bonus,
  ).toBe(3);
  expect(pool()).toBe(1);
});

it('queues the chosen group order for each charmed creature and spends its own action once', () => {
  const { s, t, turn, use, target } = setup('nature');
  t.creatureType = 'plant';
  use('charm', target);
  use('master', { choice: 'Unik' });
  turn(t);
  expect(s.combat.effects.some((e) => e.actorId === t.id && e.condition === 'dodging')).toBe(true);
  expect(s.combat.actors.find((a) => a.id === t.id)?.action).toBe(false);
  turn(t);
  expect(s.combat.actors.find((a) => a.id === t.id)?.action).toBe(true);
});
it('enforces access, range, charge and resistance to repeated mind reading', () => {
  const { s, c, b, target, turn, pool, use } = setup('knowledge', 6);
  expect(() => use('corona')).toThrow();
  b.x = 1300;
  expect(() => use('thought', target)).toThrow();
  b.x = 552;
  expect(pool()).toBe(2);
  use('thought', target, 20);
  turn();
  expect(() => use('thought', target)).toThrow();
  expect(pool()).toBe(1);
  expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
});
it('resolves a forged 4d10 radiant burst at extended range on a non-cleric', () => {
  const { c, t, b, use } = setup('war', 4);
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'fighter', subclassId: 'champion', level: 4 }],
    designs: [
      {
        type: 'class',
        base: 'fighter',
        name: 'Latarnik',
        die: '10',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Promień',
            level: 4,
            effect: 'domainPower',
            key: 'dawn',
            value: 45,
            quantity: 4,
            sides: '10',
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
  b.x = 888;
  use('dawn', { targets: [{ id: t.id }] });
  expect(t.hp.current).toBe(84);
});
