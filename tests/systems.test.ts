import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import {
  performAction,
  performDamage,
  sheetActionSchema,
  sheetDamageSchema,
} from '../src/server/character-actions';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { controlRoll, reviewCommandSchema } from '../src/server/roll-control';
import { receiveDamage, resolveCheck } from '../src/server/combat-rules';
import { classes, races, feats, pactMaximum, slotMaximums } from '../src/shared/rule-packs';
import { progressionSchema } from '../src/shared/progression-schema';
import { armorClass, spellLibrary, type Character } from '../src/shared/characters';
import { featureSchema, inventoryItemSchema } from '../src/shared/character-extras';
import { campaignSchema } from '../src/shared/model';
import { canTwin } from '../src/shared/magic';
function fixture() {
  const state = createCampaign(),
    dm = state.identities[0];
  const manage = (kind: string, extra: object = {}, sides = 4) =>
    manageCharacter(
      state,
      dm,
      manageSchema.parse({ requestId: randomUUID(), kind, ...extra }),
      () => sides,
    );
  const build = (
    classId: (typeof classes)[number]['id'],
    level = 1,
    subclassId?: string,
    extra: object = {},
  ) => {
    const info = classes.find((c) => c.id === classId)!;
    const id = manage('build', {
      name: `Test ${classId}`,
      ownerId: 'lira',
      abilities: { str: 14, dex: 14, con: 14, int: 16, wis: 14, cha: 16 },
      plan: {
        raceId: 'human',
        subraceId: 'standard',
        classes: [
          {
            classId,
            level,
            subclassId: subclassId ?? (level >= info.subclassLevel ? info.subclasses[0].id : ''),
          },
        ],
        ...extra,
      },
    }) as string;
    const c = state.characters.find((c) => c.id === id)!;
    c.spells = structuredClone(spellLibrary);
    return c;
  };
  const cast = (c: Character, key: string, extra: object = {}) => {
    const requestId = randomUUID();
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId,
        characterId: c.id,
        kind: 'spell',
        key,
        mode: 'normal',
        slotLevel: c.spells.find((s) => s.id === key)?.level ?? 3,
        ...extra,
      }),
      () => 14,
      () => 4,
    );
    return requestId;
  };
  const combat = (kind: string, extra: object = {}) =>
    combatCommand(
      state,
      dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: state.combat.revision,
        kind,
        ...extra,
      }),
      () => 12,
    );
  return { state, dm, manage, build, cast, combat };
}
describe('rule packs, progression and recovery', () => {
  it('imports a local advancement into the same owned token and synchronizes its label', () => {
    const { state, build, manage } = fixture(),
      c = build('warlock', 3),
      copy = structuredClone(c);
    copy.level = 4;
    copy.className = 'Warlock 4';
    copy.progression!.classes[0].level = 4;
    const id = manage('import', {
      characterId: c.id,
      revision: c.revision,
      character: { ...copy, ownerId: 'dm' },
    });
    const saved = state.characters.find((p) => p.id === id)!;
    expect(saved.ownerId).toBe('lira');
    expect(state.scene.tokens.find((t) => t.id === id)?.subtitle).toBe('Warlock 4');
    expect(state.scene.tokens.filter((t) => t.id === id)).toHaveLength(1);
  });
  it('adds Mobile on advancement once and preserves a manual movement bonus', () => {
    const { build, manage } = fixture(),
      c = build('fighter', 3);
    c.speed = 40;
    const plan = structuredClone(c.progression!);
    plan.classes[0].level = 4;
    plan.feats = ['mobile'];
    plan.choices['asi:fighter:4'] = ['feat', 'mobile'];
    manage('advance', { characterId: c.id, plan });
    expect(c.speed).toBe(50);
    const next = structuredClone(c.progression!);
    next.classes[0].level = 5;
    manage('advance', { characterId: c.id, plan: next });
    expect(c.speed).toBe(50);
  });
  it('contains all PHB catalogue entries and keeps optional books disabled', () => {
    expect(classes).toHaveLength(12);
    expect(races).toHaveLength(9);
    expect(feats.filter((f) => f.pack === 'phb-2014')).toHaveLength(42);
    expect(feats.find((f) => f.id === 'crusher')?.pack).toBe('tasha-2020');
    expect(classes.flatMap((c) => c.subclasses).filter((s) => s.pack === 'phb-2014')).toHaveLength(
      40,
    );
  });
  it.each(classes.map((c) => [c.id, c.die] as const))(
    'builds %s with its hit die, first-level maximum and a valid save',
    (id, die) => {
      const { state, build } = fixture(),
        c = build(id);
      expect(c.hp.max).toBe(die + 2 + (id === 'sorcerer' ? 1 : 0));
      expect(c.hitDice[0]).toMatchObject({ sides: die, max: 1, remaining: 1 });
      expect(campaignSchema.safeParse(state).success).toBe(true);
    },
  );
  it('separates Pact Magic progression from ordinary multiclass slot arithmetic', () => {
    expect(pactMaximum(1)).toEqual({ level: 1, max: 1 });
    expect(pactMaximum(11)).toEqual({ level: 5, max: 3 });
    expect(pactMaximum(17)).toEqual({ level: 5, max: 4 });
    const p = progressionSchema.parse({
      raceId: 'human',
      classes: [
        { classId: 'wizard', level: 3, subclassId: 'evocation' },
        { classId: 'ranger', level: 4, subclassId: 'hunter' },
        { classId: 'warlock', level: 2, subclassId: 'fiend' },
      ],
    });
    expect(slotMaximums(p)).toEqual([4, 3, 2]);
  });
  it('uses the campaign HP method, advances one class and keeps spent resources', () => {
    const { state, build, manage } = fixture(),
      c = build('fighter', 4);
    c.resources[0].remaining = 0;
    const previous = c.hp.max;
    const plan = structuredClone(c.progression!);
    plan.classes[0].level++;
    manage('advance', { characterId: c.id, revision: c.revision, plan });
    expect(c.level).toBe(5);
    expect(c.hp.max).toBe(previous + 8);
    expect(c.attacksPerAction).toBe(2);
    expect(c.resources[0].remaining).toBe(0);
    state.settings.hpMethod = 'manual';
    const next = structuredClone(c.progression!);
    next.classes[0].level++;
    next.choices['asi:fighter:6'] = ['int', 'int'];
    manage('advance', { characterId: c.id, revision: c.revision, plan: next, hpValue: 9 });
    expect(c.hp.max).toBe(previous + 19);
  });
  it('rejects disabled books, disabled multiclass and missing multiclass ability requirements', () => {
    const { state, build, manage } = fixture();
    expect(() => build('warlock', 6, 'genie')).toThrow('wyłączona');
    const c = build('wizard', 2, 'divination'),
      plan = structuredClone(c.progression!);
    const oldProfile = structuredClone(c.progression!);
    plan.classes.push({ classId: 'fighter', level: 1, subclassId: '' });
    state.settings.allowMulticlass = false;
    expect(() => manage('advance', { characterId: c.id, plan })).toThrow('wyłączył');
    state.settings.allowMulticlass = true;
    c.progression = oldProfile;
    c.abilities.str = 8;
    c.abilities.dex = 8;
    expect(() => manage('advance', { characterId: c.id, plan })).toThrow('atrybuty');
  });
  it('rolls hit dice on short rest, refreshes pact and short-rest resources, and preserves ordinary slots', () => {
    const { build, manage } = fixture(),
      c = build('warlock', 3);
    c.hp.current = 1;
    c.pactSlots.remaining = 0;
    c.slots[0] = { max: 2, remaining: 0 };
    manage('rest', { characterId: c.id, rest: 'short', hitDiceSpend: { warlock: 1 } });
    expect(c.hp.current).toBe(7);
    expect(c.hitDice[0].remaining).toBe(2);
    expect(c.pactSlots.remaining).toBe(2);
    expect(c.slots[0].remaining).toBe(0);
  });
  it('restores only half total hit dice on long rest and distinguishes item dawn recovery', () => {
    const { state, build, manage } = fixture(),
      c = build('fighter', 5);
    c.hp.current = 1;
    c.hitDice[0].remaining = 0;
    c.resources.forEach((r) => (r.remaining = 0));
    c.inventory = [
      inventoryItemSchema.parse({
        id: 'wand',
        name: 'Wand',
        location: 'equipment',
        quantity: 1,
        charges: {
          max: 7,
          remaining: 1,
          recharge: 'dawn',
          recovery: '1d6+1',
          destroyOnEmpty: false,
        },
      }),
    ];
    manage('rest', { characterId: c.id, rest: 'long' });
    expect(c.hp.current).toBe(c.hp.max);
    expect(c.hitDice[0].remaining).toBe(2);
    expect(c.resources.every((r) => r.remaining === r.max)).toBe(true);
    expect(c.inventory[0].charges!.remaining).toBe(1);
    manage('dawn');
    expect(c.inventory[0].charges!.remaining).toBe(6);
    expect(state.chat.some((e) => e.roll?.formula === '1d6+1')).toBe(true);
  });
  it('spends pact slots for an ordinary known spell without spending ordinary slots', () => {
    const { build, cast, manage } = fixture(),
      c = build('warlock', 3);
    cast(c, 'sleep', { slotSource: 'pact', slotLevel: 2 });
    expect(c.pactSlots.remaining).toBe(1);
    expect(c.slots.every((s) => s.remaining === 0)).toBe(true);
    manage('rest', { characterId: c.id, rest: 'short' });
    expect(c.pactSlots.remaining).toBe(2);
  });
});
describe('summons, turns and concentration', () => {
  it('groups pre-existing summons after their owner without a second initiative roll', () => {
    const { state, build, manage, combat } = fixture(),
      c = build('wizard', 3);
    const pet = manage('summon', {
      characterId: c.id,
      summon: {
        name: 'Pomocnik',
        hp: 10,
        ac: 12,
        speed: 30,
        attack: 3,
        damage: '1d6',
        mode: 'after-owner',
        expiresOn: 'dismiss',
      },
    }) as string;
    combat('start', { tokenIds: [pet, 'lira', c.id] });
    const index = state.combat.actors.findIndex((a) => a.id === c.id);
    expect(state.combat.actors[index + 1].id).toBe(pet);
    expect(state.combat.actors[index + 1].initiative).toBe(state.combat.actors[index].initiative);
    expect(
      state.chat.some(
        (e) => e.roll?.review?.kind === 'initiative' && e.roll.review.actorId === pet,
      ),
    ).toBe(false);
  });
  it('creates player-controlled summons after the owner and denies another player access', () => {
    const { state, dm, build, manage, combat } = fixture(),
      c = build('wizard', 3);
    combat('start', { tokenIds: [c.id, 'lira'] });
    const id = manage('summon', {
      characterId: c.id,
      summon: {
        name: 'Wilk',
        hp: 15,
        ac: 13,
        speed: 40,
        attack: 4,
        damage: '2d4+2',
        mode: 'after-owner',
        expiresOn: 'dismiss',
      },
    }) as string;
    const pet = state.characters.find((p) => p.id === id)!;
    expect(pet.ownerId).toBe('lira');
    expect(state.scene.tokens.find((t) => t.id === id)?.ownerId).toBe('lira');
    expect(state.combat.actors.findIndex((a) => a.id === id)).toBe(
      state.combat.actors.findIndex((a) => a.id === c.id) + 1,
    );
    expect(() =>
      manageCharacter(
        state,
        state.identities[2],
        manageSchema.parse({
          requestId: randomUUID(),
          kind: 'dismiss',
          characterId: c.id,
          targetId: id,
        }),
        () => 4,
      ),
    ).toThrow('dostępu');
    expect(dm.role).toBe('dm');
  });
  it('persists the start position and undoes exactly the current turn movement', () => {
    const { state, build, combat } = fixture(),
      c = build('fighter', 2);
    combat('start', { tokenIds: [c.id] });
    const token = state.scene.tokens.find((t) => t.id === c.id)!,
      start = { x: token.x, y: token.y };
    token.x += 96;
    state.combat.actors[0].moved = 10;
    const restored = campaignSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(restored.combat.actors[0].turnStart).toEqual(start);
    combat('undoMovement', { actorId: c.id });
    expect({ x: token.x, y: token.y }).toEqual(start);
    expect(state.combat.actors[0].moved).toBe(0);
  });
  it('checks concentration even when temporary HP absorbs resisted damage, with War Caster advantage', () => {
    const { state, build, cast } = fixture(),
      c = build('wizard', 4, 'evocation', { feats: ['war-caster'] });
    c.hp.temp = 30;
    c.features.push(
      featureSchema.parse({
        id: 'resist-fire',
        name: 'Ogień',
        source: 'custom',
        description: '',
        enabled: true,
        damageResistances: ['fire'],
      }),
    );
    cast(c, 'fog-cloud');
    const hp = c.hp.current;
    receiveDamage(state, c, 40, () => 4, 'fire');
    expect(c.hp.current).toBe(hp);
    expect(c.hp.temp).toBe(10);
    const check = state.combat.checks.at(-1)!;
    expect(check.dc).toBe(10);
    let i = 0;
    resolveCheck(state, state.identities[0], check.id, 'normal', 'roll', () =>
      ++i === 1 ? 2 : 18,
    );
    expect(state.chat.at(-1)?.roll?.dice).toEqual([2, 18]);
    expect(c.concentration).toBe('Fog Cloud');
  });
  it('ends linked summons when concentration is voluntarily ended', () => {
    const { state, build, cast, manage, combat } = fixture(),
      c = build('wizard', 3);
    cast(c, 'fog-cloud');
    const id = manage('summon', {
      characterId: c.id,
      summon: {
        name: 'Duch',
        hp: 8,
        ac: 12,
        speed: 30,
        attack: 3,
        damage: '1d6',
        mode: 'after-owner',
        expiresOn: 'concentration',
      },
    });
    combat('concentrationEnd', { actorId: c.id });
    expect(state.characters.some((p) => p.id === id)).toBe(false);
    expect(state.scene.tokens.some((t) => t.id === id)).toBe(false);
  });
  it('advances the round when concentration dismisses the last active summon', () => {
    const { state, build, cast, manage, combat } = fixture(),
      c = build('wizard', 3);
    cast(c, 'fog-cloud');
    const pet = manage('summon', {
      characterId: c.id,
      summon: {
        name: 'Duch tury',
        hp: 10,
        ac: 12,
        speed: 30,
        attack: 3,
        damage: '1d6',
        mode: 'after-owner',
        expiresOn: 'concentration',
      },
    }) as string;
    combat('start', { tokenIds: [c.id, pet] });
    combat('next');
    expect(state.combat.currentId).toBe(pet);
    combat('concentrationEnd', { actorId: c.id });
    expect(state.combat.currentId).toBe(c.id);
    expect(state.combat.round).toBe(2);
  });
  it('keeps Rage on a missed hostile attack and ends it after an inactive turn', () => {
    const { state, dm, build, manage, combat } = fixture(),
      c = build('barbarian', 3),
      target = state.scene.tokens.find((t) => t.id === 'kobold-1')!;
    target.x = state.scene.tokens.find((t) => t.id === c.id)!.x + 48;
    target.y = state.scene.tokens.find((t) => t.id === c.id)!.y;
    combat('start', { tokenIds: [c.id] });
    manage('resource', { characterId: c.id, resourceId: 'rage' });
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'weapon',
        key: 'starter-weapon',
        mode: 'normal',
        targeted: true,
        targetIds: [target.id],
        combatRevision: state.combat.revision,
      }),
      () => 1,
      () => 4,
    );
    combat('next');
    expect(c.rage.active).toBe(true);
    combat('next');
    expect(c.rage.active).toBe(false);
  });
});
describe('roll decisions, metamagic and reactions', () => {
  it('waits for initiative acceptance and allows Lucky to choose a die before starting turns', () => {
    const { state, dm, build, combat } = fixture(),
      c = build('fighter', 4, undefined, { feats: ['lucky'] });
    combat('start', { tokenIds: [c.id] });
    expect(state.combat.phase).toBe('initiative');
    expect(state.combat.currentId).toBe(null);
    const e = state.chat.find((e) => e.roll?.review?.actorId === c.id)!;
    const command = (kind: string, index = 0) =>
      controlRoll(
        state,
        dm,
        reviewCommandSchema.parse({ requestId: randomUUID(), entryId: e.id, kind, index }),
        () => 20,
      );
    command('lucky');
    expect(e.roll!.review!.candidates).toHaveLength(2);
    expect(e.roll!.groups?.[0].dice).toHaveLength(1);
    command('choose', 1);
    command('accept');
    expect(state.combat.phase).toBe('active');
    expect(state.combat.currentId).toBe(c.id);
    expect(state.combat.actors[0].initiative).toBe(22);
    expect(c.resources.find((r) => r.id === 'lucky')?.remaining).toBe(2);
    expect(() => command('lucky')).toThrow('zatwierdzony');
  });
  it('declares Portent before a roll and uses its number without generating a new natural result', () => {
    const { state, dm, build, manage } = fixture(),
      c = build('wizard', 2, 'divination');
    c.portents = [19, 3];
    manage('portent', { characterId: c.id, targetId: 'lira', index: 0 });
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: 'lira',
        kind: 'skill',
        key: 'stealth',
        mode: 'normal',
      }),
      () => {
        throw new Error('must not draw');
      },
      () => 4,
    );
    expect(state.chat.at(-1)?.roll?.dice).toEqual([19]);
    expect(state.replacements).toHaveLength(0);
    expect(c.portents).toEqual([3]);
  });
  it('uses Twinned points and a single slot for two eligible targets, and rejects an upcast multi-target spell', () => {
    const { state, build, cast } = fixture(),
      c = build('sorcerer', 5, undefined, {
        choices: { metamagic: ['Twinned Spell', 'Quickened Spell'] },
      });
    const spell = c.spells.find((s) => s.id === 'hold-person')!;
    expect(canTwin(c, spell, 2)).toBe(true);
    expect(canTwin(c, spell, 3)).toBe(false);
    Object.assign(
      state.scene.tokens.find((t) => t.id === c.id)!,
      { x: 408, y: 504 },
    );
    cast(c, 'hold-person', {
      slotLevel: 2,
      metamagic: 'twinned',
      targeted: true,
      targetIds: ['lira', 'borin'],
    });
    expect(state.combat.checks).toHaveLength(2);
    expect(c.resources.find((r) => r.id === 'sorcery-points')?.remaining).toBe(3);
    expect(c.slots[1].remaining).toBe(2);
    expect(() => cast(c, 'hold-person', { slotLevel: 3, metamagic: 'twinned' })).toThrow(
      'nie można',
    );
  });
  it('casts from a charged item with fixed DC without needing a known spell, components or ordinary slots', () => {
    const { state, build, cast } = fixture(),
      c = build('wizard', 1);
    c.spells = [];
    c.inventory = [
      inventoryItemSchema.parse({
        id: 'wand',
        name: 'Wand of Fireballs',
        location: 'equipment',
        quantity: 1,
        equipped: true,
        charges: { max: 7, remaining: 7, recharge: 'dawn', recovery: '1d6+1' },
        grantedSpell: 'fireball',
        spellDC: 15,
      }),
    ];
    cast(c, 'fireball', {
      slotLevel: 4,
      slotSource: 'item',
      itemId: 'wand',
      targeted: true,
      targetIds: ['lira'],
      point: { x: 408, y: 504 },
    });
    expect(c.inventory[0].charges!.remaining).toBe(5);
    expect(c.slots[0].remaining).toBe(2);
    expect(state.combat.checks[0].dc).toBe(15);
  });
  it('raises AC with Shield and removes it at the start of that character’s next turn', () => {
    const { state, dm, build, cast, combat } = fixture(),
      c = build('wizard', 3),
      enemy = build('fighter', 2);
    const t = state.scene.tokens.find((t) => t.id === enemy.id)!,
      origin = state.scene.tokens.find((t) => t.id === c.id)!;
    Object.assign(t, { x: origin.x + 48, y: origin.y });
    const requestId = randomUUID();
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId,
        characterId: enemy.id,
        kind: 'weapon',
        key: 'starter-weapon',
        mode: 'normal',
        targeted: true,
        targetIds: [c.id],
      }),
      () => 14,
      () => 4,
    );
    const base = armorClass(c);
    cast(c, 'shield', { targeted: true, targetIds: [c.id], reactionTo: requestId });
    expect(armorClass(c)).toBe(base + 5);
    combat('start', { tokenIds: [c.id] });
    expect(armorClass(c)).toBe(base);
  });
  it('lets the DM resolve Counterspell before the original spell and prevents applying interrupted damage', () => {
    const { state, build, cast, combat } = fixture(),
      caster = build('wizard', 7),
      reactor = build('wizard', 5);
    const parent = cast(caster, 'fireball', {
        slotLevel: 4,
        targeted: true,
        targetIds: ['lira'],
        point: { x: 408, y: 504 },
      }),
      counter = cast(reactor, 'counterspell', {
        slotLevel: 3,
        targeted: true,
        targetIds: [caster.id],
        reactionTo: parent,
      });
    expect(state.chat.find((e) => e.id === counter)?.action?.counterSuccess).toBe(true);
    combat('apply', { id: counter, targetId: caster.id });
    expect(state.chat.find((e) => e.id === parent)?.action?.cancelled).toBe(true);
    expect(state.combat.checks.some((ch) => ch.entryId === parent)).toBe(false);
    expect(() => combat('apply', { id: parent, targetId: 'lira' })).toThrow('rozliczono');
  });
  it('applies typed resistances separately and leaves unrelated damage intact', () => {
    const { state, dm, build, combat } = fixture(),
      attacker = build('fighter', 1),
      victim = state.characters[0];
    victim.features = [
      featureSchema.parse({
        id: 'fire',
        name: 'Fire resistance',
        description: '',
        enabled: true,
        damageResistances: ['fire'],
      }),
    ];
    const origin = state.scene.tokens.find((t) => t.id === attacker.id)!,
      target = state.scene.tokens.find((t) => t.id === victim.id)!;
    target.x = origin.x + 48;
    target.y = origin.y;
    attacker.weapons[0].extraDamage = { count: 1, sides: '6', bonus: 0, type: 'Ogień' };
    const id = randomUUID();
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId: id,
        characterId: attacker.id,
        kind: 'weapon',
        key: 'starter-weapon',
        mode: 'normal',
        targeted: true,
        targetIds: [victim.id],
      }),
      () => 14,
      () => 4,
    );
    performDamage(
      state,
      dm,
      sheetDamageSchema.parse({ requestId: randomUUID(), characterId: attacker.id, entryId: id }),
      () => 6,
    );
    const before = victim.hp.current;
    combat('apply', { id, targetId: victim.id });
    expect(victim.hp.current).toBe(before - 11);
  });
  it('rolls back resource costs and item charges when persistence fails', async () => {
    const { state, dm, build } = fixture(),
      c = build('warlock', 3);
    const engine = new CampaignEngine(state, async () => {
      throw new Error('disk');
    });
    const request = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: 'sleep',
      slotLevel: 2,
      slotSource: 'pact',
      mode: 'normal',
    });
    await expect(
      engine.characterCommand(dm, request.requestId, (draft, d20, die) =>
        performAction(draft, dm, request, d20, die),
      ),
    ).rejects.toThrow('disk');
    expect(engine.state.characters.find((ch) => ch.id === c.id)!.pactSlots.remaining).toBe(2);
  });
  it('Counterspell interrupts every attack from the same Twinned casting', () => {
    const { state, build, cast, combat } = fixture(),
      sorc = build('sorcerer', 5, undefined, { choices: { metamagic: ['Twinned Spell'] } }),
      wizard = build('wizard', 5);
    Object.assign(
      state.scene.tokens.find((t) => t.id === sorc.id)!,
      { x: 504, y: 552 },
    );
    Object.assign(
      state.scene.tokens.find((t) => t.id === wizard.id)!,
      { x: 552, y: 552 },
    );
    const parent = cast(sorc, 'ray-of-frost', {
        slotLevel: 0,
        metamagic: 'twinned',
        targeted: true,
        targetIds: ['lira', 'borin'],
      }),
      counter = cast(wizard, 'counterspell', {
        slotLevel: 3,
        targeted: true,
        targetIds: [sorc.id],
        reactionTo: parent,
      });
    combat('apply', { id: counter, targetId: sorc.id });
    const entries = state.chat.filter((e) => e.action?.castId === parent);
    expect(entries).toHaveLength(2);
    expect(
      entries.every((e) => e.action?.cancelled && e.action.targets?.every((t) => t.applied)),
    ).toBe(true);
  });
});
