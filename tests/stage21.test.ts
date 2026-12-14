import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import { blankCharacter, spellLibrary, armorClass } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { spellLimits, developmentErrors, applyDevelopment } from '../src/shared/development';
import { spellLists } from '../src/shared/spell-lists';
import { applyBackgroundEquipment } from '../src/shared/background-equipment';
import { applyProgression } from '../src/shared/rule-packs';
import { finishDevelopment } from '../src/server/development';
import {
  receiveDamage,
  addCondition,
  receiveHealing,
  spendMovement,
  addCheck,
  resolveCheck,
} from '../src/server/combat-rules';
import { deathSave } from '../src/server/survival';
import { beginTurn, combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { wildShape, advanceShapeTime } from '../src/server/wild-shape';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction, actionDecision, decisionSchema } from '../src/server/action-workflow';
import { animateDead, advanceUndeadTime } from '../src/server/undead';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { createFamiliar } from '../src/server/familiars';
import { inventoryItemSchema } from '../src/shared/character-extras';
import { syncEffectState } from '../src/server/effect-state';
import { controlRoll, reviewCommandSchema } from '../src/server/roll-control';
import { effectiveSpeed } from '../src/shared/effects';
function fixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    player = s.identities[1],
    c = blankCharacter('lira', player.id, 'Hero'),
    enemy = blankCharacter('kobold-1', dm.id, 'Enemy');
  s.characters = [c, enemy];
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  c.spells = structuredClone(spellLibrary);
  c.slots = c.slots.map(() => ({ max: 5, remaining: 5 }));
  c.hp = { max: 50, current: 50, temp: 0 };
  enemy.hp = { max: 100, current: 100, temp: 0 };
  for (const [id, x] of [
    ['lira', 504],
    ['kobold-1', 552],
  ] as const)
    Object.assign(
      s.scene.tokens.find((t) => t.id === id)!,
      { x, y: 504, visible: true },
    );
  c.weapons = [
    {
      id: 'blade',
      name: 'Blade',
      ability: 'finesse',
      equipped: true,
      proficient: true,
      attackBonus: 0,
      damage: { count: 1, sides: '6', bonus: 0, type: 'piercing' },
      range: '5 stóp',
    },
  ];
  enemy.weapons = structuredClone(c.weapons);
  const plan = (id: string, level: number, subclassId = '') => {
    c.progression = progressionSchema.parse({
      raceId: 'human',
      classes: [{ classId: id, level, subclassId }],
    });
    applyProgression(c);
    return c.progression;
  };
  const start = () => {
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
  };
  const action = (options: object = {}, natural = 15, die: (s: number) => number = () => 4) => {
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'weapon',
      key: 'blade',
      mode: 'normal',
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
      ...options,
    });
    submitAction(s, dm, input, () => natural, die);
    return s.chat.find((e) => e.id === input.requestId)!;
  };
  return { s, dm, player, c, enemy, plan, start, action };
}
describe('guided development', () => {
  it('uses individual class levels for half-caster spell circles', () => {
    const { c } = fixture();
    expect(spellLimits('paladin', 5, c.abilities).maxLevel).toBe(2);
    expect(spellLimits('ranger', 9, c.abilities).maxLevel).toBe(3);
    expect(spellLimits('paladin', 1, c.abilities).maxLevel).toBe(0);
  });
  it('extracts whole names without confusing Light and Daylight', () => {
    expect(spellLists.find((s) => s.id === 'light')?.classes).not.toContain('druid');
    expect(spellLists.find((s) => s.id === 'protection-from-evil-and-good')?.classes).toContain(
      'paladin',
    );
  });
  it('validates required spells, known counts and expert choices on the server', () => {
    const { c, plan } = fixture(),
      p = plan('rogue', 1);
    p.choices = {
      guided: ['yes'],
      skills: ['acrobatics', 'stealth', 'perception', 'sleightOfHand'],
      expertise: ['stealth', 'perception'],
      languages: ['Draconic'],
    };
    expect(developmentErrors(p, c.abilities)).toEqual([]);
    p.choices.expertise = ['stealth', 'stealth'];
    expect(developmentErrors(p, c.abilities).length).toBeGreaterThan(0);
    p.choices['spells:rogue'] = ['fireball'];
    expect(developmentErrors(p, c.abilities).join()).toContain('zaklęcie spoza');
  });
  it('installs only selected wizard spells and preparation states', () => {
    const { c, plan } = fixture(),
      p = plan('wizard', 1);
    const known = [
      'fire-bolt',
      'mage-hand',
      'light',
      'burning-hands',
      'charm-person',
      'detect-magic',
      'disguise-self',
      'mage-armor',
      'magic-missile',
    ];
    p.choices = {
      guided: ['yes'],
      skills: ['arcana', 'history'],
      languages: ['Draconic'],
      'spells:wizard': known,
      'prepared:wizard': ['mage-armor'],
    };
    expect(developmentErrors(p, c.abilities)).toEqual([]);
    c.spells = [];
    finishDevelopment(c);
    expect(c.spells).toHaveLength(9);
    expect(c.spells.find((s) => s.id === 'mage-armor')?.prepared).toBe(true);
    expect(c.spells.find((s) => s.id === 'magic-missile')?.prepared).toBe(false);
  });
  it('applies ASI once and rejects changing a recorded ASI', () => {
    const { c, plan } = fixture(),
      p = plan('fighter', 4, 'champion');
    p.choices = { guided: ['yes'], 'asi:fighter:4': ['dex', 'dex'] };
    const before = c.abilities.dex;
    applyDevelopment(c);
    expect(c.abilities.dex).toBe(before + 2);
    const old = structuredClone(p);
    applyDevelopment(c, old);
    expect(c.abilities.dex).toBe(before + 2);
    p.choices['asi:fighter:4'] = ['con', 'con'];
    expect(() => applyDevelopment(c, old)).toThrow('Poprzednie ASI');
  });
  it('does not award a free feat alongside ASI', () => {
    const { c, plan } = fixture(),
      p = plan('fighter', 4, 'champion');
    p.choices = {
      guided: ['yes'],
      skills: ['athletics', 'perception'],
      languages: ['Draconic'],
      'asi:fighter:4': ['str', 'str'],
    };
    p.feats = ['lucky'];
    expect(developmentErrors(p, c.abilities).join()).toContain('Przypisz każdy feat');
  });
  it('awards background gear, chosen tool and money only once', () => {
    const { c, plan } = fixture(),
      p = plan('fighter', 1);
    p.choices = { background: ['soldier'], 'bgTool:Zestaw': ['Karty do gry'] };
    c.inventory = [];
    applyBackgroundEquipment(c);
    applyBackgroundEquipment(c);
    expect(c.money.gp).toBe(10);
    expect(c.inventory).toHaveLength(4);
    expect(c.proficiencies.tools).toContain('Pojazdy lądowe');
  });
});
describe('survival and forms', () => {
  it('counts natural 1 twice, stabilizes after three successes and wakes on natural 20', () => {
    const { s, c } = fixture();
    receiveDamage(s, c, 50);
    deathSave(s, c, () => 1, true);
    expect(c.deathSaves.failures).toBe(2);
    for (let n = 0; n < 3; n++) deathSave(s, c, () => 15, true);
    expect(c.deathSaves.stable).toBe(true);
    receiveDamage(s, c, 1);
    expect(c.deathSaves.stable).toBe(false);
    deathSave(s, c, () => 20, true);
    expect(c.hp.current).toBe(1);
    expect(c.deathSaves.failures).toBe(0);
  });
  it('uses a deterministic automatic death save once per turn', () => {
    const { s, c, enemy, start } = fixture();
    start();
    receiveDamage(s, c, 50);
    const roll = vi.fn(() => 12);
    beginTurn(s, c.id, roll);
    beginTurn(s, c.id, roll);
    expect(roll).toHaveBeenCalledTimes(1);
    expect(c.deathSaves.successes).toBe(1);
    beginTurn(s, enemy.id, roll);
    s.combat.round++;
    beginTurn(s, c.id, roll);
    expect(c.deathSaves.successes).toBe(2);
  });
  it('counts critical damage at 0 HP twice even when THP absorbs it', () => {
    const { s, c } = fixture();
    receiveDamage(s, c, 50);
    c.hp.temp = 10;
    receiveDamage(s, c, 2, () => 15, '', true);
    expect(c.deathSaves.failures).toBe(2);
    expect(c.hp.temp).toBe(8);
    receiveDamage(s, c, 1);
    expect(c.lifeState).toBe('dead');
  });
  it('applies instant death on massive damage and refuses ordinary healing', () => {
    const { s, c } = fixture();
    receiveDamage(s, c, 100);
    expect(c.lifeState).toBe('dead');
    expect(() => receiveHealing(s, c, 10)).toThrow();
  });
  it('absorbs damage in the form, carries excess into original HP and preserves concentration', () => {
    const { s, c, plan } = fixture();
    plan('druid', 2, 'moon');
    c.concentration = 'Probe';
    const original = structuredClone(c.abilities);
    wildShape(s, c, 'wolf');
    expect(c.wildShape?.hp).toBe(11);
    receiveDamage(s, c, 15, () => 20);
    expect(c.wildShape).toBeNull();
    expect(c.hp.current).toBe(46);
    expect(c.abilities).toEqual(original);
    expect(c.concentration).toBe('Probe');
    expect(s.combat.checks.at(-1)?.dc).toBe(10);
  });
  it('suppresses merged item bonuses, restores equipment and enforces fly/swim level gates', () => {
    const { s, c, plan } = fixture();
    plan('druid', 2, 'moon');
    c.inventory = [
      inventoryItemSchema.parse({
        id: 'cloak',
        name: 'Cloak',
        quantity: 1,
        location: 'equipment',
        equipped: true,
        bonuses: [{ id: 'ac', label: 'Cloak', target: 'ac', value: 1, enabled: true }],
      }),
    ];
    const before = armorClass(c);
    expect(() => wildShape(s, c, 'giant-eagle')).toThrow();
    expect(() => wildShape(s, c, 'crocodile')).toThrow();
    wildShape(s, c, 'wolf');
    expect(armorClass(c)).toBe(13);
    advanceShapeTime(s, 60);
    expect(c.wildShape).toBeNull();
    expect(armorClass(c)).toBe(before);
  });
  it('does not let incapacitated characters transform', () => {
    const { s, c, plan } = fixture();
    plan('druid', 2, 'moon');
    addCondition(s, c.id, 'stunned', 'Test');
    expect(() => wildShape(s, c, 'wolf')).toThrow();
  });
});
describe('class attacks and metamagic', () => {
  it('adds Sneak Attack only once within the same turn', () => {
    const { s, c, enemy, plan, start, action } = fixture();
    const p = plan('rogue', 5, 'thief');
    p.classes.push({ classId: 'fighter', level: 5, subclassId: 'champion' });
    applyProgression(c);
    start();
    c.attacksPerAction = 2;
    s.combat.actors.find((a) => a.id === c.id)!.attacks = 2;
    const first = action({ sneakAttack: true, mode: 'advantage' });
    const second = action({ sneakAttack: true, mode: 'advantage' });
    expect(first.action?.parts).toHaveLength(2);
    expect(first.action?.parts[1].count).toBe(3);
    expect(second.action?.parts).toHaveLength(1);
    expect(enemy.hp.current).toBeLessThan(100);
  });
  it('charges Smite only after a hit and adds the undead die', () => {
    const { c, enemy, plan, action } = fixture();
    plan('paladin', 5, 'devotion');
    c.slots[0] = { max: 3, remaining: 3 };
    action({ smiteSlot: 1 }, 1);
    expect(c.slots[0].remaining).toBe(3);
    enemy.creatureType = 'undead';
    const hit = action({ smiteSlot: 1 }, 15);
    expect(c.slots[0].remaining).toBe(2);
    expect(hit.action?.parts.at(-1)?.count).toBe(3);
  });
  it('uses a maneuver die only on a hit and resolves Trip against STR', () => {
    const { s, c, plan, action } = fixture(),
      p = plan('fighter', 3, 'battle-master');
    p.choices.maneuvers = ['Trip Attack'];
    applyProgression(c);
    const pool = c.resources.find((r) => r.id === 'superiority')!;
    action({ maneuver: 'Trip Attack' }, 1);
    expect(pool.remaining).toBe(4);
    action({ maneuver: 'Trip Attack' }, 10);
    expect(pool.remaining).toBe(3);
    expect(s.combat.checks.some((c) => c.label === 'Trip Attack' && c.ability === 'str')).toBe(
      true,
    );
  });
  it('automatically applies prone advantage and paralysis criticals in melee', () => {
    const { s, enemy, action } = fixture();
    addCondition(s, enemy.id, 'paralyzed', 'Test');
    const hit = action({}, 12);
    expect(hit.roll?.mode).toBe('advantage');
    expect(hit.action?.critical).toBe(true);
  });
  it('casts an at-will invocation without spending a slot', () => {
    const { s, c, plan, action } = fixture(),
      p = plan('warlock', 2);
    p.choices.invocations = ['Armor of Shadows'];
    finishDevelopment(c);
    const remaining = c.slots[0].remaining;
    action({
      kind: 'spell',
      key: 'mage-armor',
      slotLevel: 1,
      slotSource: 'invocation',
      targetIds: [c.id],
    });
    syncEffectState(s);
    expect(c.slots[0].remaining).toBe(remaining);
    expect(armorClass(c)).toBeGreaterThanOrEqual(13);
  });
  it('uses Careful success and Heightened disadvantage on the first target only', () => {
    const { s, c, enemy, plan, action } = fixture(),
      p = plan('sorcerer', 5, 'draconic-bloodline');
    p.choices.metamagic = ['Careful Spell', 'Heightened Spell'];
    applyProgression(c);
    c.spells = [
      {
        ...structuredClone(spellLibrary.find((s) => s.id === 'burning-hands')!),
        targeting: { ...spellLibrary[0].targeting, rangeFeet: 60, baseTargets: 2 },
      },
    ];
    action(
      {
        kind: 'spell',
        key: 'burning-hands',
        slotLevel: 1,
        metamagic: 'careful',
        protectedIds: [enemy.id],
      },
      1,
    );
    expect(s.combat.checks.at(-1)?.success).toBe(true);
    action({ kind: 'spell', key: 'burning-hands', slotLevel: 1, metamagic: 'heightened' }, 15);
    expect(s.combat.checks.at(-1)?.disadvantage).toBe(true);
    expect(s.chat.some((e) => e.roll?.mode === 'disadvantage')).toBe(true);
  });
});
describe('summons and movement reactions', () => {
  it('renews Animate Dead and hands expired creatures to the DM', () => {
    const { s, c, player } = fixture();
    animateDead(s, c, [], 'skeleton', true, 3);
    const pet = s.characters.at(-1)!;
    advanceUndeadTime(s, 100);
    expect(pet.undeadControl?.remainingMinutes).toBe(1340);
    animateDead(s, c, [pet.id], 'skeleton', false, 3, true);
    expect(pet.undeadControl?.remainingMinutes).toBe(1440);
    advanceUndeadTime(s, 1440);
    expect(pet.ownerId).toBe(s.identities[0].id);
    expect(pet.undeadControl?.controlled).toBe(false);
    expect(() =>
      manageCharacter(
        s,
        player,
        manageSchema.parse({
          requestId: randomUUID(),
          kind: 'dismiss',
          characterId: c.id,
          targetId: pet.id,
        }),
        () => 1,
      ),
    ).toThrow();
  });
  it('delivers touch spells using the familiar reaction and caster ability', () => {
    const { s, c, enemy, action, start } = fixture();
    createFamiliar(s, c.id, 'owl', 'fey');
    const pet = s.characters.at(-1)!,
      token = s.scene.tokens.find((t) => t.id === pet.id)!;
    Object.assign(token, { x: 792, y: 504 });
    Object.assign(
      s.scene.tokens.find((t) => t.id === enemy.id)!,
      { x: 840, y: 504 },
    );
    start();
    s.combat.actors.push({
      id: pet.id,
      initiative: 1,
      action: true,
      bonus: true,
      reaction: true,
      attacks: 1,
      attackAction: false,
      moved: 0,
      bonusSpell: false,
      incompatibleSpell: false,
      turnStart: null,
    });
    enemy.hp.current = 50;
    c.spells.find((s) => s.id === 'cure-wounds')!.range = 'Touch';
    action({ kind: 'spell', key: 'cure-wounds', slotLevel: 1, deliveryId: pet.id }, 15);
    expect(s.combat.actors.find((a) => a.id === pet.id)?.reaction).toBe(false);
    expect(enemy.hp.current).toBeGreaterThan(50);
  });
  it('holds movement until an opportunity attack is accepted or declined', async () => {
    const { s, c, enemy, dm, player, start } = fixture();
    start();
    const engine = new CampaignEngine(s, async () => {}),
      token = s.scene.tokens.find((t) => t.id === c.id)!;
    engine.begin(player, 'socket', c.id, 'drag');
    await engine.commit(player, 'socket', {
      requestId: randomUUID(),
      tokenId: c.id,
      dragId: 'drag',
      seq: 1,
      revision: token.revision,
      x: 408,
      y: 504,
    });
    expect(engine.state.scene.tokens.find((t) => t.id === c.id)?.x).toBe(504);
    const o = engine.state.combat.opportunities![0];
    expect(o.actorId).toBe(enemy.id);
    combatCommand(
      engine.state,
      dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: engine.state.combat.revision,
        kind: 'opportunityPass',
        id: o.id,
      }),
      () => 10,
    );
    expect(engine.state.scene.tokens.find((t) => t.id === c.id)?.x).toBe(408);
  });
  it('does not trigger an opportunity attack after Disengage', () => {
    const { s, c, start } = fixture();
    start();
    addCondition(s, c.id, 'disengaged', 'Disengage');
    expect(spendMovement(s, c.id, { x: 504, y: 504 }, { x: 408, y: 504 })).toBe(false);
    expect(s.combat.opportunities?.length ?? 0).toBe(0);
  });
  it('spends reaction rather than action on an approved opportunity attack', () => {
    const { s, c, enemy, dm, start } = fixture();
    start();
    spendMovement(s, c.id, { x: 504, y: 504 }, { x: 408, y: 504 });
    const o = s.combat.opportunities![0];
    s.settings.actionApproval = true;
    const actor = s.combat.actors.find((a) => a.id === enemy.id)!;
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: enemy.id,
        kind: 'weapon',
        key: 'blade',
        mode: 'normal',
        targeted: true,
        targetIds: [c.id],
        opportunityId: o.id,
        combatRevision: s.combat.revision,
      }),
      () => 15,
      () => 1,
    );
    expect(actor.reaction).toBe(false);
    expect(actor.action).toBe(true);
    const attack = s.chat.find((e) => e.action?.characterId === enemy.id)!;
    if (attack.action?.waitingReactions)
      actionDecision(
        s,
        dm,
        decisionSchema.parse({ requestId: randomUUID(), kind: 'finish', id: attack.id }),
        () => 15,
        () => 1,
      );
    expect(s.combat.pendingMovement).toBeNull();
  });
  it('does not spend an action or slot when the DM rejects a proposal', () => {
    const { s, c, player, dm, start } = fixture();
    start();
    s.settings.actionApproval = true;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'weapon',
      key: 'blade',
      mode: 'normal',
      targetIds: ['kobold-1'],
      combatRevision: s.combat.revision,
    });
    submitAction(
      s,
      player,
      input,
      () => 15,
      () => 4,
    );
    expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
    actionDecision(
      s,
      dm,
      decisionSchema.parse({ requestId: randomUUID(), kind: 'reject', id: input.requestId }),
      () => 15,
      () => 4,
    );
    expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  });
});

describe('stage 21 effect combinations', () => {
  it('keeps death saves pending for Lucky and applies the chosen natural 20', () => {
    const { s, c, plan, player } = fixture(),
      p = plan('fighter', 4, 'champion');
    p.feats = ['lucky'];
    applyProgression(c);
    receiveDamage(s, c, 50);
    deathSave(s, c, () => 1, true);
    expect(c.deathSaves.failures).toBe(0);
    const e = s.chat.find((e) => e.roll?.review?.deathSave)!;
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'lucky' }),
      () => 20,
    );
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({
        requestId: randomUUID(),
        entryId: e.id,
        kind: 'choose',
        index: 1,
      }),
      () => 20,
    );
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'accept' }),
      () => 20,
    );
    expect(c.hp.current).toBe(1);
    expect(c.deathSaves.failures).toBe(0);
  });
  it('casts all Eldritch Blast beams at one target with one action and Agonizing Blast per beam', () => {
    const { s, c, enemy, plan, start, action } = fixture(),
      p = plan('warlock', 5, 'fiend');
    p.choices.invocations = ['Agonizing Blast'];
    c.abilities.cha = 18;
    start();
    const before = enemy.hp.current;
    action({ kind: 'spell', key: 'eldritch-blast', slotLevel: 0 });
    expect(s.chat.filter((e) => e.action?.sourceId === 'eldritch-blast')).toHaveLength(2);
    expect(before - enemy.hp.current).toBe(16);
    expect(s.combat.actors.find((a) => a.id === c.id)?.action).toBe(false);
  });
  it('splits Scorching Ray beams and spends exactly one slot', () => {
    const { s, c, enemy, action } = fixture();
    const third = blankCharacter('borin', 'dm', 'Other');
    third.hp = { max: 100, current: 100, temp: 0 };
    s.characters.push(third);
    Object.assign(
      s.scene.tokens.find((t) => t.id === third.id)!,
      { x: 600, y: 504 },
    );
    const before = c.slots[1].remaining;
    action({
      kind: 'spell',
      key: 'scorching-ray',
      slotLevel: 2,
      targetIds: [enemy.id, enemy.id, third.id],
    });
    expect(c.slots[1].remaining).toBe(before - 1);
    expect(enemy.hp.current).toBe(84);
    expect(third.hp.current).toBe(92);
  });
  it('extends concentration duration and doubles a distant spell range', () => {
    const { s, c, enemy, plan, action } = fixture(),
      p = plan('sorcerer', 5, 'draconic-bloodline');
    p.choices.metamagic = ['Extended Spell', 'Distant Spell'];
    applyProgression(c);
    action({ kind: 'spell', key: 'haste', slotLevel: 3, targetIds: [c.id], metamagic: 'extended' });
    expect(s.combat.concentrations[0].expiresRound).toBe(s.combat.round + 20);
    Object.assign(
      s.scene.tokens.find((t) => t.id === enemy.id)!,
      { x: 792, y: 504 },
    );
    enemy.hp.current = 50;
    action({
      kind: 'spell',
      key: 'cure-wounds',
      slotLevel: 1,
      targetIds: [enemy.id],
      metamagic: 'distant',
    });
    expect(enemy.hp.current).toBe(54);
  });
  it('charges Empowered once across all rays with a shared reroll limit', () => {
    const { c, plan, action } = fixture(),
      p = plan('sorcerer', 5, 'draconic-bloodline');
    p.choices.metamagic = ['Empowered Spell'];
    c.abilities.cha = 14;
    applyProgression(c);
    const pool = c.resources.find((r) => r.id === 'sorcery-points')!,
      before = pool.remaining,
      die = vi.fn(() => 1);
    action({ kind: 'spell', key: 'scorching-ray', slotLevel: 2, metamagic: 'empowered' }, 15, die);
    expect(pool.remaining).toBe(before - 1);
    expect(die).toHaveBeenCalledTimes(8);
  });
  it('uses Parry to reduce melee damage before the DM closes the reaction window', () => {
    const { s, c, enemy, dm, plan, start } = fixture(),
      p = plan('fighter', 3, 'battle-master');
    p.choices.maneuvers = ['Parry'];
    applyProgression(c);
    c.spells = [];
    start();
    beginTurn(s, enemy.id, () => 10);
    const requestId = randomUUID();
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId,
        characterId: enemy.id,
        kind: 'weapon',
        key: 'blade',
        mode: 'normal',
        targetIds: [c.id],
        combatRevision: s.combat.revision,
      }),
      () => 15,
      () => 4,
    );
    expect(s.chat.find((e) => e.id === requestId)?.action?.waitingReactions).toBe(true);
    const before = c.hp.current;
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'special',
        key: 'parry',
        mode: 'normal',
        reactionTo: requestId,
      }),
      () => 15,
      () => 4,
    );
    actionDecision(
      s,
      dm,
      decisionSchema.parse({ requestId: randomUUID(), kind: 'finish', id: requestId }),
      () => 15,
      () => 4,
    );
    expect(c.hp.current).toBe(before);
    expect(s.combat.actors.find((a) => a.id === c.id)?.reaction).toBe(false);
  });
  it('automatically stabilizes a living target with Spare the Dying', () => {
    const { s, enemy, action } = fixture();
    enemy.lifeState = 'unconscious';
    enemy.hp.current = 0;
    enemy.deathSaves.failures = 2;
    action({ kind: 'spell', key: 'spare-the-dying', slotLevel: 0 });
    expect(enemy.deathSaves.stable).toBe(true);
    expect(enemy.deathSaves.failures).toBe(0);
    expect(s.combat.effects.length).toBe(0);
  });
  it('heals the active form and reverts when it becomes unconscious', () => {
    const { s, c, plan } = fixture();
    plan('druid', 2, 'moon');
    wildShape(s, c, 'wolf');
    receiveDamage(s, c, 5);
    receiveHealing(s, c, 3);
    expect(c.wildShape?.hp).toBe(9);
    expect(c.hp.current).toBe(50);
    addCondition(s, c.id, 'unconscious', 'Sleep');
    expect(c.wildShape).toBeNull();
  });
  it('applies Ray of Frost speed reduction and grants the next Guiding Bolt advantage once', () => {
    const { s, c, enemy, action } = fixture();
    action({ kind: 'spell', key: 'ray-of-frost', slotLevel: 0 });
    expect(effectiveSpeed(enemy, s.combat)).toBe(enemy.speed - 10);
    action({ kind: 'spell', key: 'guiding-bolt', slotLevel: 1 });
    expect(s.combat.effects.some((e) => e.condition === 'guided')).toBe(true);
    const hit = action();
    expect(hit.roll?.mode).toBe('advantage');
    expect(s.combat.effects.some((e) => e.condition === 'guided')).toBe(false);
    expect(c.hp.current).toBeGreaterThan(0);
  });
  it('gives Eldritch Knight wizard spells with the correct school exceptions', () => {
    const { c, plan } = fixture(),
      p = plan('fighter', 3, 'eldritch-knight');
    p.choices = {
      guided: ['yes'],
      skills: ['athletics', 'perception'],
      languages: ['Draconic'],
      'spells:fighter': ['fire-bolt', 'mage-hand', 'shield', 'burning-hands', 'sleep'],
    };
    expect(developmentErrors(p, c.abilities)).toEqual([]);
    p.choices['spells:fighter'] = [
      'fire-bolt',
      'mage-hand',
      'sleep',
      'charm-person',
      'disguise-self',
    ];
    expect(developmentErrors(p, c.abilities).join()).toContain('wyjątki');
  });
});

describe('stage 21 progression and class feature boundaries', () => {
  it('limits Thirsting Blade to the pact weapon', () => {
    const { s, c, plan, start, action } = fixture(),
      p = plan('warlock', 5, 'fiend');
    p.choices.invocations = ['Thirsting Blade'];
    applyProgression(c);
    start();
    action();
    expect(s.combat.actors.find((a) => a.id === c.id)?.attacks).toBe(0);
    expect(() => action()).toThrow();
  });
  it('uses Lifedrinker on each pact weapon hit and Champion critical range', () => {
    const f = fixture(),
      p = f.plan('warlock', 12, 'fiend');
    p.choices.invocations = ['Lifedrinker'];
    f.c.weapons[0].pactWeapon = true;
    f.c.abilities.cha = 18;
    const hit = f.action();
    expect(hit.action?.parts.at(-1)?.type).toBe('Nekrotyczne');
    expect(hit.action?.parts.at(-1)?.bonus).toBe(4);
    f.plan('fighter', 3, 'champion');
    expect(f.action({}, 19).action?.critical).toBe(true);
  });
  it('allows Repelling Blast on selected beams without provoking opportunity attacks', () => {
    const { s, enemy, plan, action } = fixture(),
      p = plan('warlock', 5, 'fiend');
    p.choices.invocations = ['Repelling Blast'];
    const before = s.scene.tokens.find((t) => t.id === enemy.id)!.x;
    action({ kind: 'spell', key: 'eldritch-blast', slotLevel: 0, repelBeams: [0] });
    expect(s.scene.tokens.find((t) => t.id === enemy.id)?.x).toBe(before + s.scene.grid.size * 2);
    expect(s.combat.opportunities?.length ?? 0).toBe(0);
  });
  it('validates invocation prerequisites and required class selections', () => {
    const { c, plan } = fixture(),
      p = plan('warlock', 2);
    p.choices = {
      guided: ['yes'],
      skills: ['arcana', 'deception'],
      languages: ['Draconic'],
      'spells:warlock': ['eldritch-blast', 'mage-hand', 'charm-person', 'hellish-rebuke', 'hex'],
      invocations: ['Thirsting Blade', 'Lifedrinker'],
    };
    const errors = developmentErrors(p, c.abilities).join();
    expect(errors).toContain('Niespełnione warunki inwokacji');
  });
  it('retains individual casting classes for a multiclass duplicate spell', () => {
    const { c, plan } = fixture(),
      p = plan('cleric', 1, 'life');
    p.classes.push({ classId: 'paladin', level: 2, subclassId: '' });
    p.choices = {
      guided: ['yes'],
      'spells:cleric': ['guidance', 'light', 'sacred-flame'],
      'prepared:paladin': ['cure-wounds'],
    };
    c.spells = [];
    finishDevelopment(c);
    const copies = c.spells.filter((s) => s.canonicalId === 'cure-wounds');
    expect(copies.map((s) => s.castingClass)).toEqual(['cleric', 'paladin']);
    finishDevelopment(c, structuredClone(p));
    expect(c.spells.filter((s) => s.canonicalId === 'cure-wounds')).toHaveLength(2);
  });
  it('rerolls failed saves with Indomitable and applies the replacement only when accepted', () => {
    const { s, c, plan, player } = fixture();
    plan('fighter', 9, 'champion');
    const ch = addCheck(s, {
      actorId: c.id,
      kind: 'save',
      ability: 'wis',
      dc: 15,
      label: 'Probe',
      entryId: null,
      effectId: null,
      concentrationId: null,
    });
    resolveCheck(s, player, ch.id, 'normal', 'roll', () => 1);
    const e = s.chat.find((e) => e.roll?.review?.checkId === ch.id)!;
    expect(e.roll?.review?.status).toBe('pending');
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'indomitable' }),
      () => 20,
    );
    expect(c.resources.find((r) => r.id === 'indomitable')?.remaining).toBe(0);
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'accept' }),
      () => 20,
    );
    expect(ch.success).toBe(true);
  });
});

describe('stage 21 remaining regression checks', () => {
  it('selects the Hex preset during guided development', () => {
    const { c, plan } = fixture(),
      p = plan('warlock', 1);
    p.choices = {
      guided: ['yes'],
      skills: ['arcana', 'deception'],
      languages: ['Draconic'],
      'spells:warlock': ['eldritch-blast', 'mage-hand', 'hex', 'hellish-rebuke'],
    };
    expect(developmentErrors(p, c.abilities)).toEqual([]);
    c.spells = [];
    finishDevelopment(c);
    expect(c.spells.find((s) => s.id === 'hex')?.concentration).toBe(true);
  });
  it('uses the active form HP for Sleep and reverts only after spending that pool', () => {
    const { s, c, enemy, plan, action } = fixture();
    plan('druid', 2, 'moon');
    wildShape(s, c, 'wolf');
    enemy.spells = [structuredClone(c.spells.find((s) => s.id === 'sleep')!)];
    enemy.slots[0] = { max: 1, remaining: 1 };
    enemy.spells[0].targeting = {
      ...spellLibrary[0].targeting,
      rangeFeet: 10,
    };
    action(
      { characterId: enemy.id, kind: 'spell', key: 'sleep', slotLevel: 1, targetIds: [c.id] },
      15,
      () => 4,
    );
    expect(c.wildShape).toBeNull();
    expect(c.hp.current).toBe(50);
    expect(s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'unconscious')).toBe(
      true,
    );
  });
});

describe('death save rerolls', () => {
  it('allows Indomitable on a failed death save before applying failures', () => {
    const { s, c, plan, player } = fixture();
    plan('fighter', 9, 'champion');
    receiveDamage(s, c, 50);
    deathSave(s, c, () => 1, true);
    const e = s.chat.find((e) => e.roll?.review?.deathSave)!;
    expect(c.deathSaves.failures).toBe(0);
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'indomitable' }),
      () => 20,
    );
    controlRoll(
      s,
      player,
      reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind: 'accept' }),
      () => 20,
    );
    expect(c.hp.current).toBe(1);
  });
});
