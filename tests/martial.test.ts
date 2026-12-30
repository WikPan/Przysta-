import { progressionSchema } from '../src/shared/progression-schema';
import { applyProgression } from '../src/shared/rule-packs';
import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { setup } from './subclass-fixture';
import { martial, disciplines } from '../src/shared/martial';
import { powerList } from '../src/shared/domain-powers';
import { campaignSchema } from '../src/shared/model';
import { abilityBonus, spellLibrary } from '../src/shared/characters';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { damageAdjustment } from '../src/server/rules-runtime';
import { addCondition } from '../src/server/combat-rules';
import { hasEffect } from '../src/shared/effects';
function resource({ s, c, dm }: ReturnType<typeof setup>, resourceId: string) {
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'resource',
      characterId: c.id,
      resourceId,
      revision: c.revision,
      requestId: randomUUID(),
    }),
    () => 3,
  );
}
for (const branch of new Set(martial.map((x) => x.branch)))
  it('unlocks and serializes ' + branch, () => {
    for (const level of [3, 6, 11, 17, 20]) {
      const { s, c } = setup(branch, level);
      expect(powerList(c.progression).map((x) => x.id)).toEqual(
        martial.filter((x) => x.branch === branch && x.level <= level).map((x) => x.id),
      );
      campaignSchema.parse(s);
    }
  });
it('mindless rage suppresses fear, frenzy costs bonus then adds exhaustion', () => {
  const f = setup('berserker'),
    { s, c, use, attack, turn } = f;
  addCondition(s, c.id, 'frightened', 'Fear');
  use('frenzy', { mode: 'on' });
  resource(f, 'rage');
  expect(hasEffect(s.combat, c.id, 'frightened', c)).toBe(false);
  s.combat.round++;
  turn();
  attack();
  attack();
  attack();
  expect(s.combat.actors.find((v) => v.id === c.id)?.bonus).toBe(false);
  expect(() => attack()).toThrow();
  turn();
  resource(f, 'rage');
  expect(c.domainTargets.fatigue).toBe('1');
  expect(hasEffect(s.combat, c.id, 'frightened', c)).toBe(true);
});
it('bear preserves psychic damage', () => {
  const f = setup('totem-warrior');
  const { s, use, c } = f;
  s.combat.active = false;
  use('totem', { choice: 'Niedźwiedź' });
  s.combat.active = true;
  resource(f, 'rage');
  expect(damageAdjustment(c, 15, 'fire', true).amount).toBe(7);
  expect(damageAdjustment(c, 15, 'psychic', true).amount).toBe(15);
});
it('champion scales critical and survivor does not revive', () => {
  const { c, turn, attack } = setup('champion');
  c.hp.current = 45;
  turn();
  expect(c.hp.current).toBe(50);
  expect(attack(c, 18).action?.critical).toBe(true);
  expect(abilityBonus(c, 'dex')).toBe(3);
  c.hp.current = 0;
  turn();
  expect(c.hp.current).toBe(0);
});
it('battle master precision spends once', () => {
  const { attack, c, pool } = setup('battle-master', 10, { maneuvers: ['Precision Attack'] });
  const n = pool('superiority');
  attack(c, 10, { maneuver: 'Precision Attack' });
  expect(pool('superiority')).toBe(n - 1);
});
it('knight casts then strikes with bonus and uses arcane charge after surge', () => {
  const f = setup('eldritch-knight'),
    { c, attack, cast, s, a, use } = f;
  cast('fire-bolt', 0);
  expect(c.turnUses.battleMagic).toBe('ready');
  attack();
  expect(s.combat.actors.find((v) => v.id === c.id)?.bonus).toBe(false);
  resource(f, 'action-surge');
  const point = { x: a.x, y: a.y + s.scene.grid.size };
  use('chargeStep', { points: [point] });
  expect(a.y).toBe(point.y);
  expect(() => use('chargeStep', { points: [point] })).toThrow();
});
it('eldritch strike is consumed by one saving throw', () => {
  const { s, c, attack, turn, cast } = setup('eldritch-knight');
  attack();
  expect(s.combat.effects.some((e) => e.tags.includes('eld-strike'))).toBe(true);
  turn();
  Object.assign(
    c.spells.find((v) => v.id === 'fire-bolt')!,
    { kind: 'save', saveAbility: 'dex' },
  );
  cast('fire-bolt', 0);
  expect(s.combat.effects.some((e) => e.tags.includes('eld-strike'))).toBe(false);
});
it('open hand locks reaction once per flurry hit and palm uses 3 ki', () => {
  const { c, s, t, attack, use, turn, pool } = setup('open-hand');
  const actor = s.combat.actors.find((a) => a.id === c.id)!;
  actor.flurryRemaining = 2;
  attack(c, 15, { key: 'ki-strike' });
  use('openTechnique', { choice: 'Bez reakcji' });
  expect(hasEffect(s.combat, t.id, 'shocked', t)).toBe(true);
  expect(() => use('openTechnique', { choice: 'Przewróć' })).toThrow();
  use('palm');
  expect(pool('ki')).toBe(17);
  turn();
  use('palm');
  expect(t.hp.current).toBe(0);
});
it('wholeness consumes same long rest pool as character sheet', () => {
  const f = setup('open-hand', 10);
  f.c.hp.current = 10;
  f.use('wholeBody');
  expect(f.c.hp.current).toBe(40);
  f.turn();
  expect(() => resource(f, 'wholeness')).toThrow();
});
it('shadow step gives advantage to only first melee strike', () => {
  const { s, a, use, attack } = setup('shadow');
  use('shadowStep', { points: [{ x: a.x + 2 * s.scene.grid.size, y: a.y }] });
  expect(attack().roll?.mode).toBe('advantage');
  expect(attack().roll?.mode).toBe('normal');
  campaignSchema.parse(s);
});
it('disciplines limited by rank and paid after validation', () => {
  const { s, use, pool, target, t } = setup('four-elements', 3);
  s.combat.active = false;
  use('disciplines', { choice: 'air' });
  expect(() => use('disciplines', { choice: 'whip' })).toThrow();
  s.combat.active = true;
  expect(() => use('disciplines', { choice: 'air' })).toThrow();
  expect(pool('ki')).toBe(3);
  use('disciplines', { choice: 'air', ...target });
  expect(t.hp.current).toBe(91);
  expect(pool('ki')).toBe(1);
  campaignSchema.parse(s);
});
it('reflexes inserts extra turn without duplicating initiative actors', () => {
  const { s, c, t, cmd } = setup('thief');
  cmd({ kind: 'next' });
  expect(s.combat.currentId).toBe(c.id);
  cmd({ kind: 'next' });
  expect(s.combat.currentId).toBe(t.id);
  cmd({ kind: 'next' });
  expect(s.combat.round).toBe(2);
  expect(s.combat.actors).toHaveLength(2);
});
it('assassinate distinguishes surprise from acting first', () => {
  const { s, c, t, use, attack } = setup('assassin');
  use('ambush', { mode: 'on', targets: [{ id: t.id }] });
  const strike = attack(c, 12);
  expect(strike.roll?.mode).toBe('advantage');
  expect(strike.action?.critical).toBe(true);
  expect(t.hp.current).toBe(88);
  campaignSchema.parse(s);
});
it('spell thief consumes reaction and blocks incoming spell', () => {
  const { s, c, t, use, attack, turn, pool } = setup('arcane-trickster');
  use('spellThief', { mode: 'on' });
  t.spells = [structuredClone(spellLibrary.find((x) => x.id === 'fire-bolt')!)];
  t.spells[0].prepared = true;
  turn(t);
  attack(t, 1, { kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
  expect(pool('spellThief')).toBe(0);
  expect(c.hp.current).toBe(100);
  expect(t.domainTargets.blockedSpell).toBe('fire-bolt');
  expect(s.combat.actors.find((a) => a.id === c.id)?.reaction).toBe(false);
});
for (const [choice] of disciplines)
  it('element ' + choice + ' resolves and survives save', () => {
    const { s, use, target } = setup('four-elements');
    s.combat.active = false;
    use('disciplines', { choice });
    s.combat.active = true;
    use('disciplines', { choice, ...target });
    campaignSchema.parse(s);
  });

it('a successful death strike save still takes the critical', () => {
  const { t, use, attack, c } = setup('assassin');
  use('ambush', { mode: 'on', targets: [{ id: t.id }] });
  attack(c, 15);
  expect(t.hp.current).toBe(94);
});
it('acting before the target alone does not force a critical', () => {
  const { t, attack } = setup('assassin');
  expect(attack().roll?.mode).toBe('advantage');
  expect(t.hp.current).toBe(97);
});
it('retaliation spends only one reaction', () => {
  const { c, t, s, attack, turn, use } = setup('berserker');
  turn(t);
  attack(t);
  use('retaliate', { choice: 'club' }, 16);
  expect(t.hp.current).toBeLessThan(100);
  expect(s.combat.actors.find((v) => v.id === c.id)?.reaction).toBe(false);
  expect(() => use('retaliate', { choice: 'club' })).toThrow();
});
it('shadow arts grants stealth bonus while concentration lasts', () => {
  const { c, attack, use, pool } = setup('shadow');
  use('shadowArts', { choice: 'Pass without Trace' });
  expect(pool('ki')).toBe(18);
  expect(attack(c, 10, { kind: 'skill', key: 'stealth' }).roll?.result).toBeGreaterThanOrEqual(20);
});
it('trickster needs hand then a fresh bonus action', () => {
  const { t, use, attack, turn, b, target } = setup('arcane-trickster');
  expect(() => use('trickHand', target)).toThrow();
  use('legerdemain', { points: [{ x: b.x, y: b.y }] });
  expect(() => use('trickHand', target)).toThrow();
  turn();
  use('trickHand', target);
  expect(attack().roll?.mode).toBe('advantage');
  expect(t.hp.current).toBeLessThan(100);
});
it('tranquility blocks an attack until the monk attacks', () => {
  const { c, t, attack, turn } = setup('open-hand');
  c.domainTargets.tranquil = 'active';
  turn(t);
  attack(t, 10);
  expect(c.hp.current).toBe(100);
  turn();
  attack();
  expect(c.domainTargets.tranquil).toBeUndefined();
});

it('forged retaliate and opportunist compete for one reaction on the same actor', () => {
  const f = setup('berserker'),
    { c, t, s, use, attack, turn } = f;
  c.progression = progressionSchema.parse({
    ...c.progression,
    designs: [
      {
        type: 'class',
        base: 'barbarian',
        name: 'Strażnik',
        die: '12',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Kontra',
            level: 4,
            effect: 'domainPower',
            key: 'opportunist',
            value: 10,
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
  const ally = structuredClone(t);
  ally.id = 'other';
  s.characters.push(ally);
  s.scene.tokens.push({
    ...structuredClone(f.b),
    id: ally.id,
    x: f.a.x,
    y: f.a.y + s.scene.grid.size,
  });
  turn(t);
  t.weapons[0].range = '10 stóp';
  t.attacksPerAction = 2;
  s.combat.actors.find((a) => a.id === t.id)!.attacks = 2;
  attack(t);
  attack(t, 15, { targetIds: [ally.id] });
  expect(c.turnUses.opportunist).toBe(ally.id);
  expect(c.turnUses.retaliate).toBe(t.id);
  use('opportunist', { choice: 'club' }, 16);
  expect(ally.hp.current).toBeLessThan(97);
  expect(s.combat.actors.find((v) => v.id === c.id)?.reaction).toBe(false);
  expect(() => use('retaliate', { choice: 'club' })).toThrow();
});

it('reflexes at index zero after a faster opponent does not advance the round early', () => {
  const { s, c, t, cmd } = setup('thief');
  s.combat.actors[0].initiative = 15;
  s.combat.actors[1].initiative = 12;
  cmd({ kind: 'next' });
  expect(s.combat.currentId).toBe(t.id);
  cmd({ kind: 'next' });
  expect(s.combat.currentId).toBe(c.id);
  expect(s.combat.round).toBe(1);
  cmd({ kind: 'next' });
  expect(s.combat.round).toBe(2);
  expect(s.combat.currentId).toBe(c.id);
});
it('weapon bond re-equips only bonded weapons for a bonus action', () => {
  const { s, use, c } = setup('eldritch-knight');
  const arg = { choice: 'club' };
  expect(() => use('bondWeapon', arg)).toThrow();
  s.combat.active = false;
  use('bondWeapon', arg);
  s.combat.active = true;
  c.weapons[0].equipped = false;
  use('bondWeapon', arg);
  expect(c.weapons[0].equipped).toBe(true);
  expect(s.combat.actors.find((a) => a.id === c.id)?.bonus).toBe(false);
});

for (const name of [
  'Feinting Attack',
  'Lunging Attack',
  'Distracting Strike',
  'Goading Attack',
  'Maneuvering Attack',
  'Pushing Attack',
])
  it(name + ' uses one die and resolves', () => {
    const { c, s, t, b, a, attack, pool } = setup('battle-master', 10, { maneuvers: [name] });
    if (name === 'Lunging Attack') b.x = a.x + 2 * s.scene.grid.size;
    const before = pool('superiority');
    const entry = attack(c, 10, { maneuver: name });
    expect(pool('superiority')).toBe(before - 1);
    expect(t.hp.current).toBe(94);
    if (name === 'Feinting Attack') expect(entry.roll?.mode).toBe('advantage');
    if (name === 'Distracting Strike')
      expect(s.combat.effects.some((e) => e.tags.includes('distracted'))).toBe(true);
    if (name === 'Goading Attack')
      expect(s.combat.effects.some((e) => e.tags.includes('goaded'))).toBe(true);
    if (name === 'Maneuvering Attack') expect(c.turnUses.maneuverStep).toBe(t.id);
    if (name === 'Pushing Attack') expect(b.x - a.x).toBe(4 * s.scene.grid.size);
    campaignSchema.parse(s);
  });
it('riposte after miss consumes one die and reaction', () => {
  const { s, c, t, attack, turn, pool, use } = setup('battle-master', 10, {
    maneuvers: ['Riposte'],
  });
  const before = pool('superiority');
  turn(t);
  attack(t, 1);
  use('superiorityDice', { choice: 'Riposte' }, 15);
  expect(pool('superiority')).toBe(before - 1);
  expect(t.hp.current).toBe(94);
  expect(s.combat.actors.find((v) => v.id === c.id)?.reaction).toBe(false);
});
it('command grants one reaction attack and consumes one attack and bonus', () => {
  const { s, c, t, use, target, attack } = setup('battle-master', 10, {
    maneuvers: ['Commander’s Strike'],
  });
  t.ownerId = c.ownerId;
  use('superiorityDice', { choice: 'Commander’s Strike', ...target });
  expect(s.combat.actors.find((v) => v.id === c.id)?.attacks).toBe(1);
  expect(s.combat.actors.find((v) => v.id === c.id)?.bonus).toBe(false);
  attack(t);
  expect(c.hp.current).toBe(94);
  expect(() => attack(t)).toThrow();
});
it('evasive footwork and sweep do not stack on the same attack', () => {
  const { s, c, t, use, attack, a, pool } = setup('battle-master', 10, {
    maneuvers: ['Evasive Footwork', 'Sweeping Attack'],
  });
  const before = pool('superiority');
  use('superiorityDice', { choice: 'Evasive Footwork' });
  expect(c.turnUses.footwork).toBe('3');
  const other = structuredClone(t);
  other.id = 'foe2';
  s.characters.push(other);
  s.scene.tokens.push({
    ...structuredClone(a),
    id: other.id,
    x: a.x + s.scene.grid.size / 2,
    y: a.y + s.scene.grid.size / 2,
  });
  attack();
  use('superiorityDice', { choice: 'Sweeping Attack', targets: [{ id: other.id }] });
  expect(other.hp.current).toBe(97);
  expect(pool('superiority')).toBe(before - 2);
  expect(() =>
    use('superiorityDice', { choice: 'Sweeping Attack', targets: [{ id: other.id }] }),
  ).toThrow();
});
