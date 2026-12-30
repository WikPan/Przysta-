import { decompose } from '../src/shared/spell-links';
import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { blankCharacter, spellLibrary } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { featureSchema } from '../src/shared/character-extras';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction, resumeAutomatic } from '../src/server/action-workflow';
import { addGenieWrath } from '../src/server/attack-riders';
import { applyFeatDevelopment } from '../src/shared/feat-development';

import { spendMovement } from '../src/server/combat-rules';
it('charges height against movement and blocks overspending', () => {
  const { s, c } = fixture(),
    token = s.scene.tokens.find((t) => t.id === c.id)!;
  token.naturalFlight = true;
  token.altitude = 0;
  const end = { x: token.x, y: token.y, altitude: 30 };
  spendMovement(s, c.id, token, end);
  expect(s.combat.actors.find((a) => a.id === c.id)!.moved).toBe(30);
  expect(() => spendMovement(s, c.id, end, token)).toThrow(/Za mało ruchu/);
});
import { specialAction } from '../src/server/activities';
it('Shield Master requires Attack and consumes a bonus action', () => {
  const { s, c, enemy } = fixture(),
    actor = s.combat.actors.find((a) => a.id === c.id)!;
  c.progression!.feats = ['shield-master'];
  c.armor.shield = 2;
  const shove = () =>
    specialAction(
      s,
      c,
      'shield-shove',
      'action',
      [enemy.id],
      vi.fn().mockReturnValueOnce(18).mockReturnValue(1),
    );
  expect(shove).toThrow(/Shield Master/);
  actor.attackAction = true;
  shove();
  expect(actor.bonus).toBe(false);
  expect(shove).toThrow();
});
function fixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    c = blankCharacter('lira', 'lira', 'Dao'),
    enemy = blankCharacter('kobold-1', 'dm', 'Cel');
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'warlock', level: 1, subclassId: 'genie' }],
    feats: ['crusher'],
    choices: { genieKind: ['dao'], 'feat:crusher': ['con'] },
  });
  c.spells = [structuredClone(spellLibrary.find((sp) => sp.id === 'eldritch-blast')!)];
  enemy.hp = { current: 100, max: 100, temp: 0 };
  s.characters = [c, enemy];
  s.scene.tokens = s.scene.tokens.filter((t) => [c.id, enemy.id].includes(t.id));
  Object.assign(s.scene.tokens[0], { x: 504, y: 504 });
  Object.assign(s.scene.tokens[1], { x: 552, y: 504 });
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  combatCommand(
    s,
    dm,
    combatCommandSchema.parse({
      requestId: randomUUID(),
      revision: s.combat.revision,
      kind: 'start',
      tokenIds: [c.id, enemy.id],
    }),
    vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
  );
  const attack = (options: object = {}, natural: number | (() => number) = 15) => {
    s.combat.actors.find((a) => a.id === c.id)!.action = true;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: 'eldritch-blast',
      slotLevel: 0,
      mode: 'normal',
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
      genieWrath: true,
      crusherDirection: 'east',
      ...options,
    });
    submitAction(s, dm, input, typeof natural === 'function' ? natural : () => natural, () => 4);
    return s.chat.find((e) => e.id === input.requestId)!;
  };
  return { s, dm, c, enemy, attack };
}
describe('Arena actions', () => {
  it('charges Sneak Attack once, then spends a bonus on a second tagged dagger', () => {
    const { s, c, enemy, attack } = fixture();
    c.progression!.classes = [{ classId: 'rogue', level: 3, subclassId: 'thief' }];
    c.abilities.dex = 16;
    c.weapons = ['first', 'second'].map((id) => ({
      id,
      name: id,
      ability: 'finesse',
      equipped: true,
      proficient: true,
      range: '5 stóp',
      attackBonus: 0,
      tags: ['two-weapon'],
      damage: { count: 1, sides: '4', bonus: 0, type: 'Kłute' },
    }));
    const strike = (key: string, offhand = false) =>
      attack({
        key,
        kind: 'weapon',
        mode: 'advantage',
        sneakAttack: true,
        offhand,
        genieWrath: false,
        crusherDirection: 'none',
      });
    expect(() => strike('second', true)).toThrow(/drugą/);
    strike('first');
    expect(enemy.hp.current).toBe(85);
    expect(() => strike('first', true)).toThrow(/drugą/);
    strike('second', true);
    expect(enemy.hp.current).toBe(81);
    expect(s.combat.actors.find((a) => a.id === c.id)?.bonus).toBe(false);
  });
  it.each(['ki-dash', 'ki-disengage'])('Step of the Wind spends bonus and Ki: %s', (key) => {
    const { s, c } = fixture();
    c.progression!.classes = [{ classId: 'monk', level: 5, subclassId: 'open-hand' }];
    c.resources.push({
      id: 'ki',
      name: 'Ki',
      remaining: 2,
      max: 5,
      recharge: 'short',
      cost: 'free',
      selections: [],
      description: '',
      active: false,
      recovery: '',
    });
    const a = s.combat.actors.find((a) => a.id === c.id)!;

    specialAction(s, c, key, 'bonus', [], () => 15);
    expect(a.windStep).toBe(true);
    expect(a.bonus).toBe(false);
    expect(a.action).toBe(true);
    expect(c.resources.at(-1)?.remaining).toBe(1);
    if (key === 'ki-dash') expect(a.extraMovement).toBeGreaterThan(0);
    else expect(s.combat.effects.some((e) => e.condition === 'disengaged')).toBe(true);
  });
  it('asks the DM for a scene stone without consuming inventory or an action before approval', () => {
    const { s, c, enemy } = fixture(),
      player = s.identities.find((p) => p.id === c.ownerId)!;
    const before = structuredClone(c.inventory);
    submitAction(
      s,
      player,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'weapon',
        key: 'scene-stone',
        mode: 'normal',
        targeted: true,
        targetIds: [enemy.id],
        combatRevision: s.combat.revision,
      }),
      () => 15,
      () => 4,
    );
    expect(s.proposals).toHaveLength(1);
    expect(c.inventory).toEqual(before);
    expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  });

  it('rolls fall damage in complete tens, caps at 20d6 and knocks prone only on damage', () => {
    const { s, c } = fixture();
    c.hp = { max: 500, current: 500, temp: 0 };
    const fall = (feet: number) =>
      specialAction(
        s,
        c,
        'fall',
        'action',
        [],
        () => 15,
        '',
        () => 4,
        true,
        feet,
      );
    fall(9);
    expect(c.hp.current).toBe(500);
    expect(s.combat.effects.some((e) => e.condition === 'prone')).toBe(false);
    fall(30);
    expect(c.hp.current).toBe(488);
    expect(s.combat.effects.some((e) => e.condition === 'prone')).toBe(true);
    fall(350);
    expect(c.hp.current).toBe(408);
  });
  it('allows exactly two unarmed strikes for one Ki and one bonus', () => {
    const { s, c, attack } = fixture();
    c.progression!.classes = [{ classId: 'monk', level: 5, subclassId: 'open-hand' }];
    c.resources.push({
      id: 'ki',
      name: 'Ki',
      remaining: 2,
      max: 5,
      recharge: 'short',
      cost: 'free',
      selections: [],
      description: '',
      active: false,
      recovery: '',
    });
    const a = s.combat.actors.find((a) => a.id === c.id)!;
    const start = () => specialAction(s, c, 'ki-flurry', 'bonus', [], () => 15);
    expect(start).toThrow();
    a.attackAction = true;
    start();
    expect(a.flurryRemaining).toBe(2);
    expect(a.bonus).toBe(false);
    expect(c.resources.at(-1)?.remaining).toBe(1);
    const strike = () =>
      attack({ kind: 'weapon', key: 'ki-strike', genieWrath: false, crusherDirection: 'none' });
    strike();
    strike();
    expect(strike).toThrow(/Flurry/);
  });
  it('twin Fire Bolt costs one SP and halves fire damage on the resistant target only', () => {
    const { s, c, enemy, attack } = fixture();
    c.level = 5;
    c.spells = [structuredClone(spellLibrary.find((sp) => sp.id === 'fire-bolt')!)];
    c.resources.push({
      id: 'sorcery-points',
      name: 'Sorcery Points',
      remaining: 5,
      max: 5,
      recharge: 'long',
      cost: 'free',
      selections: ['Twinned Spell'],
      description: '',
      active: false,
      recovery: '',
    });
    const second = structuredClone(enemy);
    second.id = 'second';
    s.characters.push(second);
    s.scene.tokens.push({
      ...s.scene.tokens.find((t) => t.id === enemy.id)!,
      id: second.id,
      x: 648,
    });
    enemy.features = [
      featureSchema.parse({
        id: 'resistant',
        name: 'Resistance',
        description: '',
        enabled: true,
        damageResistances: ['fire'],
      }),
    ];
    attack({
      key: 'fire-bolt',
      genieWrath: false,
      crusherDirection: 'none',
      metamagic: 'twinned',
      targetIds: [enemy.id, second.id],
    });
    expect(c.resources.at(-1)?.remaining).toBe(4);
    expect(second.hp.current).toBe(92);
    expect(enemy.hp.current).toBe(96);
  });
  it('uses independent push and pull on both beams and switches Agonizing off', () => {
    const { s, c, enemy, attack } = fixture();
    c.level = 5;
    c.abilities.cha = 18;
    c.progression!.choices.invocations = ['Agonizing Blast', 'Repelling Blast', 'Grasp of Hadar'];
    const t = s.scene.tokens.find((t) => t.id === enemy.id)!;
    t.x = 792;
    attack({
      genieWrath: false,
      crusherDirection: 'none',
      hadarBeam: 0,
      repelBeams: [1],
      agonizing: false,
      targetIds: [enemy.id, enemy.id],
    });
    expect(enemy.hp.current).toBe(92);
    expect(c.turnUses.hadar).toBeTruthy();
    expect(t.x).toBe(792);
  });
});
describe('Dao and Crusher on confirmed hits', () => {
  it('pulls one beam with Grasp of Hadar and charges it only on a hit', () => {
    const { s, c, enemy, attack } = fixture();
    c.progression!.choices.invocations = ['Grasp of Hadar'];
    const t = s.scene.tokens.find((t) => t.id === enemy.id)!;
    t.x = 696;
    const options = { hadarBeam: 0, genieWrath: false, crusherDirection: 'none' };
    attack(options, 1);
    expect(t.x).toBe(696);
    expect(c.turnUses.hadar).toBeUndefined();
    attack(options);
    expect(t.x).toBe(600);
    expect(c.turnUses.hadar).toBeTruthy();
    expect(() => attack(options)).toThrow('Grasp of Hadar');
  });
  it('rejects a target above the maximum range of Eldritch Blast', () => {
    const { s, enemy, attack } = fixture();
    s.scene.tokens.find((t) => t.id === enemy.id)!.altitude = 121;
    expect(() => attack()).toThrow(/zasięg/);
  });
  it('adds typed PB once on the own turn and moves a bludgeoning hit into a selected free cell', () => {
    const { s, c, enemy, attack } = fixture();
    const first = attack();
    expect(first.action!.damageTotal).toBe(6);
    expect(first.action!.damageByType).toContainEqual({ type: 'bludgeoning', amount: 2 });
    expect(enemy.hp.current).toBe(94);
    expect(s.scene.tokens.find((t) => t.id === enemy.id)!.x).toBe(600);
    const second = attack();
    expect(second.action!.damageTotal).toBe(4);
    expect(enemy.hp.current).toBe(90);
    expect(s.scene.tokens.find((t) => t.id === enemy.id)!.x).toBe(600);
    expect(c.turnUses.genieWrath).toBe('1:lira');
    expect(c.turnUses.crusherMove).toBe('1:lira');
  });
  it('does not spend either optional benefit on a miss', () => {
    const { c, attack, s } = fixture();
    attack({}, 1);
    expect(c.turnUses.genieWrath).toBeUndefined();
    expect(c.turnUses.crusherMove).toBeUndefined();
    expect(s.scene.tokens.find((t) => t.id === 'kobold-1')!.x).toBe(552);
  });
  it('allows declining wrath and movement and does not invent bludgeoning for force damage', () => {
    const { c, s, enemy, attack } = fixture();
    attack({ genieWrath: false, crusherDirection: 'none' });
    expect(enemy.hp.current).toBe(96);
    expect(c.turnUses.genieWrath).toBeUndefined();
    expect(s.scene.tokens[1].x).toBe(552);
    attack({ genieWrath: false });
    expect(c.turnUses.crusherMove).toBeUndefined();
  });
  it('does not double flat wrath on a critical and preserves advantage until the source next turn', () => {
    const { s, c, enemy, attack } = fixture();
    attack({}, 20);
    expect(enemy.hp.current).toBe(90);
    expect(s.combat.effects.some((e) => e.condition === 'crusherExposed')).toBe(true);
    const second = attack({ genieWrath: false, crusherDirection: 'none' });
    expect(second.roll!.mode).toBe('advantage');
    expect(s.combat.effects.some((e) => e.condition === 'crusherExposed')).toBe(true);
    beginTurn(s, c.id, () => 10);
    expect(s.combat.effects.some((e) => e.condition === 'crusherExposed')).toBe(false);
  });
  it('rejects a blocked destination without spending the movement limit', () => {
    const { s, c, attack } = fixture();
    s.scene.tokens.push({ ...s.scene.tokens[1], id: 'blocker', x: 600, y: 504 });
    attack();
    expect(c.turnUses.crusherMove).toBeUndefined();
    expect(s.scene.tokens[1].x).toBe(552);
    expect(s.chat.some((e) => e.text.includes('miejsce jest zajęte'))).toBe(true);
  });
  it('checks size and immunity before applying Crusher benefits', () => {
    const { s, c, enemy, attack } = fixture();
    enemy.size = 'huge';
    attack();
    expect(c.turnUses.crusherMove).toBeUndefined();
    beginTurn(s, c.id, () => 10);
    enemy.size = 'medium';
    enemy.features = [
      featureSchema.parse({
        id: 'immune',
        name: 'Odporność',
        enabled: true,
        description: '',
        damageImmunities: ['bludgeoning'],
      }),
    ];
    attack({}, 20);
    expect(s.combat.effects.some((e) => e.condition === 'crusherExposed')).toBe(false);
    expect(c.turnUses.crusherMove).toBeUndefined();
  });
  it('counts forced movement through Spike Growth but consumes no walking or opportunities', () => {
    const { s, attack, enemy } = fixture();
    s.combat.concentrations.push({
      id: 'spikes',
      actorId: 'lira',
      targetIds: [],
      label: 'Spike Growth',
      tags: ['spike-growth'],
      expiresRound: null,
      area: { x: 576, y: 504, shape: 'circle', sizeFeet: 20, widthFeet: 5, angle: 0 },
    });
    attack();
    expect(enemy.hp.current).toBeLessThan(94);
    expect(enemy.hp.current).toBeGreaterThanOrEqual(86);
    expect(s.chat.some((e) => e.roll?.label === 'Spike Growth · ruch')).toBe(true);
    expect(s.combat.actors.find((a) => a.id === enemy.id)!.moved).toBe(0);
    expect(s.combat.opportunities ?? []).toHaveLength(0);
  });
  it('does not grant wrath outside the source own turn', () => {
    const { s, c, enemy, attack } = fixture();
    const entry = attack({ genieWrath: false, crusherDirection: 'none' });
    const old = entry.action!.damageTotal;
    entry.action!.genieWrath = true;
    s.combat.currentId = enemy.id;
    addGenieWrath(s, entry, enemy);
    expect(entry.action!.damageTotal).toBe(old);
    expect(c.turnUses.genieWrath).toBeUndefined();
  });
  it('waits for review before using the optional damage or moving the token', () => {
    const { s, c, attack } = fixture();
    s.settings.reviewRolls = true;
    const e = attack({}, 20);
    expect(e.roll!.review!.status).toBe('pending');
    expect(c.turnUses.genieWrath).toBeUndefined();
    expect(c.turnUses.crusherMove).toBeUndefined();
    e.roll!.review!.status = 'accepted';
    resumeAutomatic(
      s,
      () => 10,
      () => 4,
    );
    expect(c.turnUses.genieWrath).toBe('1:lira');
    expect(s.scene.tokens[1].x).toBe(600);
  });
  it('applies Crusher STR/CON increase once as a guided choice', () => {
    const { c } = fixture();
    c.abilities.con = 15;
    applyFeatDevelopment(c);
    expect(c.abilities.con).toBe(16);
    applyFeatDevelopment(c);
    expect(c.abilities.con).toBe(16);
  });
});

import { manageCharacter, manageSchema } from '../src/server/character-management';
describe('Triggered powers', () => {
  for (const [subclassId, type] of Object.entries({
    life: 'radiant',
    tempest: 'thunder',
    trickery: 'poison',
    war: 'Kłute',
    nature: 'fire',
  })) {
    it('Divine Strike ' + subclassId, () => {
      const { s, c, attack, dm } = fixture();
      c.progression!.classes = [{ classId: 'cleric', subclassId, level: 14 }];
      c.weapons = [
        {
          id: 'pike',
          name: 'Pike',
          ability: 'str',
          equipped: true,
          proficient: true,
          range: '5 stóp',
          attackBonus: 10,
          damage: { count: 1, sides: '4', bonus: 0, type: 'Kłute' },
        },
      ];
      const mode = (traitMode: string) =>
        manageCharacter(
          s,
          dm,
          manageSchema.parse({
            kind: 'traitMode',
            characterId: c.id,
            resourceId: 'divine',
            traitMode,
            requestId: randomUUID(),
          }),
          () => 5,
        );
      const strike = (roll = 15) =>
        attack({ kind: 'weapon', key: 'pike', genieWrath: false, crusherDirection: 'none' }, roll);
      if (subclassId === 'nature') mode('fire');
      c.progression!.classes.push({ classId: 'fighter', subclassId: 'champion', level: 5 });
      strike(1);
      expect(c.turnUses.divine).toBeUndefined();
      expect(strike().action!.parts.at(-1)).toMatchObject({ type, sides: '8', count: 2 });
      expect(c.turnUses.divine).toBeTruthy();
      beginTurn(s, c.id, () => 10);
      mode('off');
      expect(strike().action!.parts).toHaveLength(1);
      beginTurn(s, c.id, () => 10);
      mode('on');
      c.progression!.classes[0].level = 8;
      expect(strike().action!.parts.at(-1)?.count).toBe(1);
    });
  }
  for (const subclassId of ['knowledge', 'light'])
    it('Potent Spellcasting ' + subclassId, () => {
      const { c, attack } = fixture();
      c.progression!.classes = [{ classId: 'cleric', subclassId, level: 8 }];
      c.abilities.wis = 18;
      const cast = () =>
        attack({ genieWrath: false, crusherDirection: 'none' }).action!.damageTotal;
      c.spells[0].castingClass = 'warlock';
      const normal = cast();
      c.spells[0].castingClass = 'cleric';
      expect(cast()).toBe(normal! + 4);
    });
  it('grants invocation by block, pulls after a missed beam, doubles a single bonus on a crit', () => {
    const { s, c, enemy, attack } = fixture();
    c.level = 5;
    c.progression = progressionSchema.parse({
      ...c.progression,
      designs: [
        {
          type: 'race',
          name: 'Echo',
          tags: [],
          base: 'human',
          branch: '',
          speed: 30,
          die: '8',
          description: '',
          blocks: ['invocation', 'strikeDice'].map((effect, i) => ({
            name: 'Pulse',
            level: 1,
            effect,
            value: 1,
            key: i ? 'fire' : 'Grasp of Hadar',
            cost: 'free',
            scale: 'fixed',
            recharge: 'short',
            note: '',
            trigger: 'spell',
            sides: '6',
          })),
        },
      ],
    });
    const t = s.scene.tokens.find((t) => t.id === enemy.id)!;
    t.x = 792;
    const opts = { genieWrath: false, crusherDirection: 'none', hadarBeam: -2 };
    attack(opts, vi.fn().mockReturnValueOnce(1).mockReturnValue(20));
    expect(t.x).toBe(696);
    expect(enemy.hp.current).toBe(84);
    attack({ ...opts, hadarBeam: -1 });
    expect(enemy.hp.current).toBe(76);
  });
});

it('inherits invocations by block without renaming the cast or granting unlearned powers', () => {
  const { s, c, enemy, attack } = fixture();
  c.level = 5;
  c.abilities.cha = 18;
  c.progression!.choices.invocations = [
    'Agonizing Blast',
    'Repelling Blast',
    'Grasp of Hadar',
    'Eldritch Spear',
  ];
  const sp = decompose('eldritch-blast', 'my-beams');
  sp.name = 'Moje promienie';
  c.spells.push(sp);
  const token = s.scene.tokens.find((x) => x.id === enemy.id)!;
  s.scene.width = 2400;
  token.x = 504 + 48 * 26;
  const options = {
    key: sp.id,
    genieWrath: false,
    crusherDirection: 'none',
    hadarBeam: 0,
    repelBeams: [1],
    agonizing: true,
    targetIds: [enemy.id, enemy.id],
  };
  expect(attack(options).action?.sourceId).toBe(sp.id);
  expect(token.x).toBe(504 + 48 * 26);
  expect(c.turnUses.hadar).toBeTruthy();
  expect(enemy.hp.current).toBe(84);
  expect(() => attack(options)).toThrow(/Grasp/);
  sp.effectTags = [];
  expect(() => attack(options)).toThrow(/Repelling/);
  sp.effectTags = ['blast-invocations'];
  c.progression!.choices.invocations = [];
  expect(() => attack(options)).toThrow(/Repelling/);
});
