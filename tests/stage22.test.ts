import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import { blankCharacter, spellLibrary, spellCastingAbility } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { inventoryItemSchema } from '../src/shared/character-extras';
import { shopCommand } from '../src/server/shop';
import { shopCommandSchema, annotationCommandSchema } from '../src/shared/table-tools';
import { annotationCommand } from '../src/server/annotations';
import { flankingAlly, sneakEligibility } from '../src/shared/combat-awareness';
import { attackConditions } from '../src/shared/attack-conditions';
import { libraryCommand, libraryCommandSchema } from '../src/server/library';
import { creatureCatalog } from '../src/shared/creature-catalog';
import {
  performAction,
  performDamage,
  sheetActionSchema,
  sheetDamageSchema,
} from '../src/server/character-actions';
import { submitAction, actionDecision, decisionSchema } from '../src/server/action-workflow';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { spendMovement } from '../src/server/combat-rules';
import { specialAction } from '../src/server/activities';
import { finishDevelopment } from '../src/server/development';
import { applyProgression } from '../src/shared/rule-packs';
import { generatedFeatures, profileHP } from '../src/shared/character-build';
import { developmentErrors } from '../src/shared/development';
import { drawD20 } from '../src/server/rules-runtime';
import { spellTags } from '../src/shared/spell-tags';
import { spellLists } from '../src/shared/spell-lists';
import { finishOpportunityMovement } from '../src/server/opportunity';
import { manageCharacter, manageSchema } from '../src/server/character-management';
function fixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    player = s.identities[1],
    c = blankCharacter('lira', player.id, 'Hero'),
    enemy = blankCharacter('kobold-1', dm.id, 'Enemy');
  s.characters = [c, enemy];
  s.settings.actionApproval = false;
  s.settings.autoResolve = false;
  s.scene.grid.size = 48;
  s.scene.tokens = s.scene.tokens.filter((t) => [c.id, enemy.id].includes(t.id));
  Object.assign(s.scene.tokens[0], { x: 504, y: 504, kind: 'hero', ownerId: player.id });
  Object.assign(s.scene.tokens[1], {
    x: 552,
    y: 504,
    kind: 'creature',
    ownerId: dm.id,
    name: 'Enemy',
  });
  c.hp = { max: 50, current: 50, temp: 0 };
  enemy.hp = { max: 100, current: 100, temp: 0 };
  c.weapons = [
    {
      id: 'blade',
      name: 'Blade',
      equipped: true,
      proficient: true,
      ability: 'finesse',
      attackBonus: 0,
      damage: { count: 2, sides: '6', bonus: 0, type: 'piercing' },
      range: '5 stóp',
    },
  ];
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'rogue', level: 3, subclassId: 'thief' }],
    feats: ['savage-attacker'],
  });
  const start = () =>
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
  const input = (extra: object = {}) =>
    sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'weapon',
      key: 'blade',
      mode: 'normal',
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
      ...extra,
    });
  const shop = (who = dm, extra: object = {}) =>
    shopCommand(
      s,
      who,
      shopCommandSchema.parse({ requestId: randomUUID(), kind: 'toggle', ...extra }),
    );
  return { s, dm, player, c, enemy, start, input, shop };
}
function offer(f: ReturnType<typeof fixture>, stock = 2, priceGP = 10) {
  const id = randomUUID();
  f.shop(f.dm, {
    kind: 'offer',
    offer: {
      id,
      name: 'Potion',
      priceGP,
      stock,
      item: {
        id: 'pot',
        name: 'Potion',
        quantity: 1,
        location: 'backpack',
        category: 'potion',
        consumable: { kind: 'healing', expression: '2d4+2', cost: 'action' },
      },
    },
  });
  f.shop(f.dm, { kind: 'toggle', open: true });
  f.c.money.gp = 100;
  return id;
}
describe('shop transactions', () => {
  it('queues, negotiates and pays a confirmed quote with copper precision', () => {
    const f = fixture(),
      id = offer(f);
    f.shop(f.player, { kind: 'buy', id, characterId: f.c.id, quantity: 2 });
    const order = f.s.shop.orders[0];
    expect(f.c.money.gp).toBe(100);
    expect(f.c.inventory).toHaveLength(0);
    f.shop(f.dm, { kind: 'quote', id: order.id, priceGP: 7.13 });
    expect(() => f.shop(f.dm, { kind: 'approve', id: order.id })).toThrow('przyjąć');
    f.shop(f.player, { kind: 'accept', id: order.id });
    f.shop(f.dm, { kind: 'approve', id: order.id });
    expect(f.c.money.gp).toBe(85.74);
    expect(f.c.inventory[0].quantity).toBe(2);
    expect(f.c.inventory[0].consumable?.expression).toBe('2d4+2');
    expect(f.s.shop.offers[0].stock).toBe(0);
    expect(() => f.shop(f.dm, { kind: 'approve', id: order.id })).toThrow('rozliczone');
  });
  it('rejects unauthorized prices and spending another character gold', () => {
    const f = fixture(),
      id = offer(f);
    expect(() => f.shop(f.player, { kind: 'offer' })).toThrow('DM');
    expect(() => f.shop(f.player, { kind: 'buy', id, characterId: f.enemy.id })).toThrow('dostępu');
  });
  it('rechecks funds, stock and combat at approval without partial transactions', () => {
    const f = fixture(),
      id = offer(f, 1);
    f.shop(f.player, { kind: 'buy', id, characterId: f.c.id });
    f.shop(f.player, { kind: 'buy', id, characterId: f.c.id });
    f.shop(f.dm, { kind: 'approve', id: f.s.shop.orders[0].id });
    const gold = f.c.money.gp;
    expect(() => f.shop(f.dm, { kind: 'approve', id: f.s.shop.orders[1].id })).toThrow();
    expect(f.c.money.gp).toBe(gold);
    expect(f.c.inventory).toHaveLength(1);
  });
  it('rolls back a failed item grant inside engine transaction', async () => {
    const f = fixture(),
      id = offer(f);
    f.c.inventory = Array.from({ length: 150 }, (_, i) =>
      inventoryItemSchema.parse({
        id: `item${i}`,
        name: 'Full',
        quantity: 1,
        location: 'backpack',
      }),
    );
    f.shop(f.player, { kind: 'buy', id, characterId: f.c.id });
    const engine = new CampaignEngine(f.s, async () => {});
    await expect(
      engine.characterCommand(f.dm, randomUUID(), (s) =>
        shopCommand(
          s,
          f.dm,
          shopCommandSchema.parse({
            requestId: randomUUID(),
            kind: 'approve',
            id: f.s.shop.orders[0].id,
          }),
        ),
      ),
    ).rejects.toThrow('150');
    expect(engine.state.characters[0].money.gp).toBe(100);
    expect(engine.state.shop.offers[0].stock).toBe(2);
  });
});
describe('map tools and private creatures', () => {
  it('numbers independent creatures and restricts spawning to DM', () => {
    const f = fixture(),
      spawn = () =>
        libraryCommand(
          f.s,
          f.dm,
          libraryCommandSchema.parse({
            requestId: randomUUID(),
            kind: 'spawn',
            entry: creatureCatalog[0],
            point: { x: 700, y: 500 },
          }),
        );
    const a = spawn(),
      b = spawn();
    expect(f.s.characters.find((c) => c.id === a)?.name).toBe('Kobold 1');
    expect(f.s.characters.find((c) => c.id === b)?.name).toBe('Kobold 2');
    f.s.characters.find((c) => c.id === a)!.hp.current = 0;
    expect(f.s.characters.find((c) => c.id === b)?.hp.current).toBeGreaterThan(0);
    expect(() =>
      libraryCommand(
        f.s,
        f.player,
        libraryCommandSchema.parse({
          requestId: randomUUID(),
          kind: 'spawn',
          entry: creatureCatalog[0],
        }),
      ),
    ).toThrow('DM');
  });
  it('keeps current turn while adding a creature to initiative', () => {
    const f = fixture();
    f.start();
    const turn = f.s.combat.currentId;
    libraryCommand(
      f.s,
      f.dm,
      libraryCommandSchema.parse({
        requestId: randomUUID(),
        kind: 'spawn',
        entry: creatureCatalog[0],
      }),
    );
    expect(f.s.combat.actors).toHaveLength(3);
    expect(f.s.combat.currentId).toBe(turn);
  });
  it('persists strokes, allows only own undo, and validates bounds', () => {
    const f = fixture(),
      id = randomUUID();
    annotationCommand(
      f.s,
      f.player,
      annotationCommandSchema.parse({
        requestId: id,
        kind: 'draw',
        points: [
          { x: 20, y: 20 },
          { x: 70, y: 20 },
        ],
      }),
    );
    expect(f.s.scene.drawings).toHaveLength(1);
    expect(() =>
      annotationCommand(
        f.s,
        f.s.identities[2],
        annotationCommandSchema.parse({ requestId: randomUUID(), kind: 'remove', id }),
      ),
    ).toThrow('własny');
    annotationCommand(
      f.s,
      f.player,
      annotationCommandSchema.parse({ requestId: randomUUID(), kind: 'remove', id }),
    );
    expect(f.s.scene.drawings).toHaveLength(0);
    expect(() =>
      annotationCommand(
        f.s,
        f.player,
        annotationCommandSchema.parse({
          requestId: randomUUID(),
          kind: 'ping',
          point: { x: -1, y: 3 },
        }),
      ),
    ).toThrow('widoczne');
  });
  it('blocks hidden pings and strokes through hidden cells', () => {
    const f = fixture();
    f.s.scene.fog = { enabled: true, revealed: ['0,0', '2,0'] };
    expect(() =>
      annotationCommand(
        f.s,
        f.player,
        annotationCommandSchema.parse({
          requestId: randomUUID(),
          kind: 'ping',
          point: { x: 70, y: 20 },
        }),
      ),
    ).toThrow();
    expect(() =>
      annotationCommand(
        f.s,
        f.player,
        annotationCommandSchema.parse({
          requestId: randomUUID(),
          kind: 'draw',
          points: [
            { x: 20, y: 20 },
            { x: 120, y: 20 },
          ],
        }),
      ),
    ).toThrow();
  });
});
describe('combat awareness and feat automation', () => {
  it('clears run-up when movement is returned to the turn origin', () => {
    const f = fixture();
    f.start();
    const actor = f.s.combat.actors.find((a) => a.id === f.c.id)!;
    actor.walked = 10;
    actor.moved = 10;
    combatCommand(
      f.s,
      f.dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: f.s.combat.revision,
        kind: 'undoMovement',
        actorId: f.c.id,
      }),
      () => 10,
    );
    expect(actor.walked).toBe(0);
    specialAction(
      f.s,
      f.c,
      'jump',
      'action',
      [],
      () => 10,
      '',
      () => 1,
      false,
    );
    expect(() => spendMovement(f.s, f.c.id, { x: 504, y: 504 }, { x: 552, y: 504 })).toThrow(
      'rozbiegu',
    );
  });
  it('does not count an interrupted opportunity movement as a completed run-up', () => {
    const f = fixture();
    f.enemy.weapons = structuredClone(f.c.weapons);
    f.start();
    const actor = f.s.combat.actors.find((a) => a.id === f.c.id)!;
    expect(spendMovement(f.s, f.c.id, { x: 504, y: 504 }, { x: 408, y: 504 })).toBe(true);
    expect(actor.walked ?? 0).toBe(0);
    f.c.hp.current = 0;
    f.s.combat.opportunities = [];
    finishOpportunityMovement(f.s);
    expect(actor.moved).toBe(0);
    expect(actor.walked ?? 0).toBe(0);
  });
  it('applies Great Weapon Master only to a heavy melee weapon', () => {
    const f = fixture();
    f.c.progression!.feats = ['great-weapon-master'];
    expect(() =>
      performAction(
        f.s,
        f.dm,
        f.input({ powerAttack: true }),
        () => 15,
        () => 2,
      ),
    ).toThrow('typu broni');
    f.c.weapons[0].heavy = true;
    const i = f.input({ powerAttack: true });
    performAction(
      f.s,
      f.dm,
      i,
      () => 15,
      () => 2,
    );
    const roll = f.s.chat.find((e) => e.id === i.requestId)!;
    expect(roll.roll?.bonus).toBe(-3);
    expect(roll.action?.parts[0].bonus).toBe(10);
  });
  it('cancels long-range disadvantage with advantage and lets Sharpshooter bypass it', () => {
    const f = fixture();
    f.c.weapons[0].ranged = true;
    f.c.weapons[0].range = '5/60';
    f.s.scene.tokens.find((t) => t.id === f.enemy.id)!.x = 600;
    let i = f.input({ mode: 'advantage' });
    performAction(
      f.s,
      f.dm,
      i,
      () => 15,
      () => 2,
    );
    expect(f.s.chat.find((e) => e.id === i.requestId)?.roll?.mode).toBe('normal');
    f.c.progression!.feats = ['sharpshooter'];
    i = f.input({ mode: 'advantage', powerAttack: true });
    performAction(
      f.s,
      f.dm,
      i,
      () => 15,
      () => 2,
    );
    const entry = f.s.chat.find((e) => e.id === i.requestId)!;
    expect(entry.roll?.mode).toBe('advantage');
    expect(entry.action?.ignoreCover).toBe(true);
  });
  it('requires opposite sides only for optional flanking, not for Sneak Attack', () => {
    const f = fixture(),
      ally = structuredClone(f.s.scene.tokens[0]);
    ally.id = 'ally';
    ally.x = 552;
    ally.y = 552;
    f.s.scene.tokens.push(ally);
    expect(sneakEligibility(f.s, f.c, f.c.weapons[0], f.enemy.id, 'normal').ok).toBe(true);
    expect(flankingAlly(f.s, f.c.id, f.enemy.id)).toBeUndefined();
    f.s.settings.flanking = true;
    expect(flankingAlly(f.s, f.c.id, f.enemy.id)).toBeUndefined();
    ally.x = 600;
    ally.y = 504;
    expect(flankingAlly(f.s, f.c.id, f.enemy.id)?.id).toBe('ally');
    expect(attackConditions(f.s, f.c.id, f.enemy.id, 'normal', true).mode).toBe('advantage');
    expect(attackConditions(f.s, f.c.id, f.enemy.id, 'normal', false).mode).toBe('normal');
  });
  it('incapacitated allies and disadvantage do not qualify Sneak Attack', () => {
    const f = fixture();
    const ally = structuredClone(f.s.scene.tokens[0]);
    ally.id = 'ally';
    ally.x = 600;
    f.s.scene.tokens.push(ally);
    f.s.characters.push({
      ...structuredClone(f.c),
      id: 'ally',
      hp: { max: 1, current: 0, temp: 0 },
    });
    expect(sneakEligibility(f.s, f.c, f.c.weapons[0], f.enemy.id, 'normal').ok).toBe(false);
    expect(sneakEligibility(f.s, f.c, f.c.weapons[0], f.enemy.id, 'disadvantage').ok).toBe(false);
  });
  it('rerolls the whole weapon damage pool once per turn, excludes Sneak Attack', () => {
    const f = fixture();
    f.start();
    const i = f.input({ mode: 'advantage', sneakAttack: true });
    performAction(
      f.s,
      f.dm,
      i,
      () => 15,
      () => 4,
    );
    const dice = vi
      .fn()
      .mockReturnValueOnce(6)
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(3)
      .mockReturnValueOnce(3)
      .mockReturnValue(2);
    performDamage(
      f.s,
      f.dm,
      sheetDamageSchema.parse({
        requestId: randomUUID(),
        characterId: f.c.id,
        entryId: i.requestId,
      }),
      dice,
    );
    const action = f.s.chat.find((e) => e.id === i.requestId)!.action!;
    expect(action.damageTotal).toBe(11);
    expect(dice).toHaveBeenCalledTimes(6);
    expect(f.c.turnUses.savage).toBe(`${f.s.combat.round}:${f.c.id}`);
    expect(f.c.turnUses.sneak).toBe(`${f.s.combat.round}:${f.c.id}`);
    f.s.combat.actors[0].attacks = 1;
    const next = f.input();
    performAction(
      f.s,
      f.dm,
      next,
      () => 15,
      () => 1,
    );
    const second = vi.fn(() => 2);
    performDamage(
      f.s,
      f.dm,
      sheetDamageSchema.parse({
        requestId: randomUUID(),
        characterId: f.c.id,
        entryId: next.requestId,
      }),
      second,
    );
    expect(second).toHaveBeenCalledTimes(2);
  });
  it('does not spend an improvised item before approval or on rejection', () => {
    const f = fixture();
    f.s.settings.actionApproval = true;
    f.c.inventory = [
      inventoryItemSchema.parse({
        id: 'mug',
        name: 'Kufel',
        quantity: 2,
        location: 'backpack',
        tags: ['improvised'],
      }),
    ];
    const i = f.input({ key: 'improvised:mug', improvisedItemId: 'mug' });
    submitAction(
      f.s,
      f.player,
      i,
      () => 15,
      () => 3,
    );
    expect(f.c.inventory[0].quantity).toBe(2);
    actionDecision(
      f.s,
      f.dm,
      decisionSchema.parse({ requestId: randomUUID(), id: i.requestId, kind: 'reject' }),
      () => 15,
      () => 3,
    );
    expect(f.c.inventory[0].quantity).toBe(2);
    const approved = f.input({ key: 'improvised:mug', improvisedItemId: 'mug' });
    submitAction(
      f.s,
      f.player,
      approved,
      () => 15,
      () => 3,
    );
    actionDecision(
      f.s,
      f.dm,
      decisionSchema.parse({ requestId: randomUUID(), id: approved.requestId, kind: 'approve' }),
      () => 15,
      () => 3,
    );
    expect(f.c.inventory[0].quantity).toBe(1);
  });
  it('checks standing jump, run-up and movement budget', () => {
    const f = fixture();
    f.c.abilities.str = 10;
    f.start();
    const from = { x: 504, y: 504 };
    specialAction(
      f.s,
      f.c,
      'jump',
      'action',
      [],
      () => 10,
      '',
      () => 1,
      true,
    );
    expect(() => spendMovement(f.s, f.c.id, from, { x: 600, y: 504 })).toThrow('maksymalnie');
    specialAction(
      f.s,
      f.c,
      'jump',
      'action',
      [],
      () => 10,
      '',
      () => 1,
      false,
    );
    expect(() => spendMovement(f.s, f.c.id, from, { x: 600, y: 504 })).toThrow('rozbiegu');
    f.s.combat.actors.find((a) => a.id === f.c.id)!.walked = 10;
    spendMovement(f.s, f.c.id, from, { x: 600, y: 504 });
    expect(f.s.combat.actors.find((a) => a.id === f.c.id)!.moved).toBe(10);
  });
});
describe('ancestry and semantic spell tags', () => {
  it('spends a daily racial cast without a spell slot and restores it on long rest', () => {
    const f = fixture();
    f.c.progression = progressionSchema.parse({
      raceId: 'elf',
      subraceId: 'drow',
      classes: [{ classId: 'fighter', level: 5 }],
    });
    applyProgression(f.c);
    finishDevelopment(f.c);
    applyProgression(f.c);
    const input = () =>
      f.input({ kind: 'spell', key: 'darkness:ancestry', slotSource: 'ancestry', slotLevel: 2 });
    performAction(
      f.s,
      f.dm,
      input(),
      () => 15,
      () => 4,
    );
    expect(f.c.resources.find((r) => r.id === 'ancestry:darkness')?.remaining).toBe(0);
    expect(f.c.slots.every((s) => s.remaining === 0)).toBe(true);
    expect(() =>
      performAction(
        f.s,
        f.dm,
        input(),
        () => 15,
        () => 4,
      ),
    ).toThrow('wykorzystane');
    manageCharacter(
      f.s,
      f.dm,
      manageSchema.parse({
        requestId: randomUUID(),
        kind: 'rest',
        characterId: f.c.id,
        rest: 'long',
      }),
      () => 4,
    );
    expect(f.c.resources.find((r) => r.id === 'ancestry:darkness')?.remaining).toBe(1);
  });
  it('requires a legal High Elf cantrip and casts it with INT', () => {
    const f = fixture();
    f.c.progression = progressionSchema.parse({
      raceId: 'elf',
      subraceId: 'high',
      classes: [{ classId: 'fighter', level: 1 }],
      choices: { guided: ['yes'] },
    });
    expect(developmentErrors(f.c.progression, f.c.abilities).join()).toContain('High Elf');
    f.c.progression.choices.ancestryCantrip = ['fire-bolt'];
    finishDevelopment(f.c);
    const spell = f.c.spells.find((s) => s.id === 'fire-bolt:ancestry')!;
    expect(spellCastingAbility(f.c, spell)).toBe('int');
    expect(f.c.skillRanks.perception).toBe(1);
  });
  it('installs gnome magic, dwarf armor and halfling Brave', () => {
    const f = fixture();
    f.c.progression!.raceId = 'gnome';
    f.c.progression!.subraceId = 'forest';
    finishDevelopment(f.c);
    expect(f.c.spells.some((s) => s.id === 'minor-illusion:ancestry')).toBe(true);
    f.c.progression!.raceId = 'dwarf';
    f.c.progression!.subraceId = 'mountain';
    finishDevelopment(f.c);
    expect(f.c.proficiencies.armor).toContain('Medium armor');
    f.c.progression!.raceId = 'halfling';
    generatedFeatures(f.c);
    expect(f.c.features.find((f) => f.name === 'Brave')?.advantageConditions).toContain(
      'frightened',
    );
  });
  it('gives drow daily spells at total level 3/5 and preserves used charges', () => {
    const f = fixture();
    f.c.progression = progressionSchema.parse({
      raceId: 'elf',
      subraceId: 'drow',
      classes: [{ classId: 'fighter', level: 5 }],
    });
    applyProgression(f.c);
    finishDevelopment(f.c);
    expect(f.c.spells.map((s) => s.canonicalId)).toEqual(
      expect.arrayContaining(['dancing-lights', 'faerie-fire', 'darkness']),
    );
    expect(f.c.resources.find((r) => r.id === 'ancestry:darkness')?.remaining).toBe(1);
    f.c.resources.find((r) => r.id === 'ancestry:darkness')!.remaining = 0;
    finishDevelopment(f.c);
    applyProgression(f.c);
    expect(f.c.resources.find((r) => r.id === 'ancestry:darkness')?.remaining).toBe(0);
  });
  it('rerolls each natural 1 only once for halflings without changing Portent', () => {
    const f = fixture();
    f.c.progression!.raceId = 'halfling';
    const die = vi
      .fn()
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(15);
    const r = drawD20(f.s, f.c, 'attack', die, 2, 'advantage');
    expect(r.dice).toEqual([1, 15]);
    expect(die).toHaveBeenCalledTimes(4);
    f.s.replacements.push({ id: 'r', targetId: f.c.id, sourceId: f.enemy.id, value: 1 });
    expect(drawD20(f.s, f.c, 'attack', () => 20).natural).toBe(1);
  });
  it('adds semantic tags to both templates and reference descriptions', () => {
    expect(spellTags(spellLibrary.find((s) => s.id === 'haste')!)).toContain('concentration');
    expect(spellLists.find((s) => s.id === 'conjure-animals')?.tags).toContain('summon');
    expect(spellLists.find((s) => s.id === 'fireball')?.tags).toContain('fire');
  });
  it('includes Hill Dwarf HP once across rebuilding features', () => {
    const f = fixture();
    f.c.progression!.raceId = 'dwarf';
    f.c.progression!.subraceId = 'hill';
    f.c.progression!.hpHistory = [{ classId: 'rogue', value: 8, method: 'maximum' }];
    f.c.level = 3;
    expect(profileHP(f.c)).toBe(11);
    generatedFeatures(f.c);
    generatedFeatures(f.c);
    expect(f.c.features.filter((f) => f.id === 'build-ancestry-dwarven-training')).toHaveLength(1);
  });
});
