import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import {
  submitAction,
  actionDecision,
  decisionSchema,
  resumeAutomatic,
  submitManaged,
  submitFamiliarToggle,
} from '../src/server/action-workflow';
import { sheetActionSchema, performAction, saveCharacter } from '../src/server/character-actions';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
import {
  consumeAction,
  addCondition,
  endConcentration,
  receiveDamage,
  spendMovement,
} from '../src/server/combat-rules';
import { syncEffectState } from '../src/server/effect-state';
import { controlRoll, reviewCommandSchema } from '../src/server/roll-control';
import { createFamiliar, toggleFamiliar } from '../src/server/familiars';
import { specialAction, useItem } from '../src/server/activities';
import {
  fogCommand,
  fogCommandSchema,
  libraryCommand,
  libraryCommandSchema,
} from '../src/server/library';
import { blankCharacter, spellLibrary, armorClass, spellSchema } from '../src/shared/characters';
import { featureSchema, inventoryItemSchema } from '../src/shared/character-extras';
import { damageAdjustment } from '../src/server/rules-runtime';
import { fogReveals } from '../src/shared/encounter-schema';
import { movementTrace } from '../src/shared/movement';
import { movementBudget } from '../src/shared/effects';
import { itemCatalog } from '../src/shared/item-catalog';
import { familiarForms } from '../src/shared/familiars';
import { campaignSchema } from '../src/shared/model';
import { referenceSpell, type ReferenceSpell } from '../src/client/LibraryPanel';
import { manageSchema } from '../src/server/character-management';
function fixture(active = true) {
  const state = createCampaign(),
    dm = state.identities[0],
    player = state.identities[1],
    c = state.characters[0];
  const enemy = blankCharacter('kobold-1', dm.id, 'Kobold 1');
  enemy.hp = { current: 100, max: 100, temp: 0 };
  enemy.armor.base = 12;
  enemy.armor.addDex = false;
  state.characters.push(enemy);
  const from = state.scene.tokens.find((t) => t.id === c.id)!,
    to = state.scene.tokens.find((t) => t.id === enemy.id)!;
  to.x = from.x + state.scene.grid.size;
  to.y = from.y;
  if (active)
    combatCommand(
      state,
      dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: 0,
        kind: 'start',
        tokenIds: [c.id, 'borin', enemy.id],
      }),
      () => 10,
    );
  const input = (extra: object = {}) =>
    sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'weapon',
      key: c.weapons[0].id,
      mode: 'normal',
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: active ? state.combat.revision : undefined,
      ...extra,
    });
  const decide = (kind: string, id: string, roll = () => 15, die = () => 4) =>
    actionDecision(
      state,
      dm,
      decisionSchema.parse({ requestId: randomUUID(), kind, id }),
      roll,
      die,
    );
  return { state, dm, player, c, enemy, input, decide };
}
describe('intent approval and authoritative automatic resolution', () => {
  it('defers class-resource spending and familiar dismissal until the DM approves them', () => {
    const { state, player, c, decide } = fixture(false);
    c.hp.current = 1;
    c.resources.push({
      id: 'second-wind',
      name: 'Second Wind',
      max: 1,
      remaining: 1,
      recharge: 'short',
      cost: 'bonus',
      recovery: '',
      active: false,
      description: '',
      selections: [],
    });
    const request = manageSchema.parse({
      requestId: randomUUID(),
      kind: 'resource',
      characterId: c.id,
      revision: c.revision,
      resourceId: 'second-wind',
    });
    submitManaged(state, player, request, () => 4);
    expect(c.hp.current).toBe(1);
    expect(c.resources[0].remaining).toBe(1);
    decide('approve', request.requestId);
    expect(c.hp.current).toBe(5);
    expect(c.resources[0].remaining).toBe(0);
    const id = createFamiliar(state, c.id, 'owl', 'fey'),
      toggle = { requestId: randomUUID(), id, show: false };
    submitFamiliarToggle(state, player, toggle);
    expect(state.scene.tokens.find((t) => t.id === id)?.visible).toBe(true);
    decide('approve', toggle.requestId);
    expect(state.scene.tokens.find((t) => t.id === id)?.visible).toBe(false);
  });
  it('resolves an approved Counterspell before the parent spell and prevents its damage', () => {
    const { state, dm, c, enemy, input, decide } = fixture(),
      wizard = state.characters.find((c) => c.id === 'borin')!;
    c.spells.push(structuredClone(spellLibrary.find((s) => s.id === 'fire-bolt')!));
    wizard.spells.push(structuredClone(spellLibrary.find((s) => s.id === 'counterspell')!));
    wizard.slots[2] = { max: 1, remaining: 1 };
    const original = input({ kind: 'spell', key: 'fire-bolt', slotLevel: 0 });
    submitAction(
      state,
      dm,
      original,
      () => 15,
      () => 4,
    );
    expect(state.chat.find((e) => e.id === original.requestId)?.action?.waitingReactions).toBe(
      true,
    );
    const counter = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: wizard.id,
      kind: 'spell',
      key: 'counterspell',
      slotLevel: 3,
      mode: 'normal',
      targeted: true,
      targetIds: [c.id],
      reactionTo: original.requestId,
      combatRevision: state.combat.revision,
    });
    submitAction(
      state,
      state.identities[2],
      counter,
      () => 15,
      () => 4,
    );
    decide('approve', counter.requestId);
    expect(state.chat.find((e) => e.id === original.requestId)?.action?.cancelled).toBe(true);
    expect(enemy.hp.current).toBe(100);
    expect(wizard.slots[2].remaining).toBe(0);
  });
  it('queues an intent without using randomness, HP, actions or ammunition, and rejection costs nothing', () => {
    const { state, player, c, enemy, input, decide } = fixture(),
      roll = vi.fn(() => 20),
      die = vi.fn(() => 6),
      request = input();
    submitAction(state, player, request, roll, die);
    expect(state.proposals).toHaveLength(1);
    expect(roll).not.toHaveBeenCalled();
    expect(die).not.toHaveBeenCalled();
    expect(state.combat.actors[0].action).toBe(true);
    expect(enemy.hp.current).toBe(100);
    decide('reject', request.requestId);
    expect(state.proposals).toHaveLength(0);
    expect(state.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  });
  it('approves once, rolls a critical, applies the nonmagical resistance and spends exactly one attack', () => {
    const { state, player, c, enemy, input, decide } = fixture();
    enemy.features = [
      featureSchema.parse({
        id: 'res',
        name: 'Nonmagical piercing',
        enabled: true,
        description: '',
        nonmagicalResistances: ['piercing'],
      }),
    ];
    const request = input();
    submitAction(
      state,
      player,
      request,
      () => 20,
      () => 4,
    );
    decide('approve', request.requestId, () => 20);
    expect(enemy.hp.current).toBe(95);
    expect(state.chat.find((e) => e.id === request.requestId)?.action?.critical).toBe(true);
    expect(state.combat.actors.find((a) => a.id === c.id)?.attacks).toBe(0);
    expect(() => decide('approve', request.requestId)).toThrow('rozliczona');
    expect(enemy.hp.current).toBe(95);
  });
  it('natural 1 misses even with a large attack bonus and does not roll damage', () => {
    const { state, player, c, enemy, input, decide } = fixture();
    c.weapons[0].attackBonus = 30;
    const request = input(),
      die = vi.fn(() => 4);
    submitAction(state, player, request, () => 1, die);
    decide('approve', request.requestId, () => 1, die);
    expect(enemy.hp.current).toBe(100);
    expect(die).not.toHaveBeenCalled();
    expect(state.chat.find((e) => e.id === request.requestId)?.action?.outcome).toBe('miss');
  });
  it('pauses an approved attack for Lucky and only applies it after accepting a die', () => {
    const { state, player, c, enemy, input, decide } = fixture();
    c.resources.push({
      id: 'lucky',
      name: 'Lucky',
      max: 3,
      remaining: 3,
      recharge: 'long',
      recovery: '',
      cost: 'free',
      active: false,
      description: '',
      selections: [],
    });
    const request = input();
    submitAction(
      state,
      player,
      request,
      () => 15,
      () => 4,
    );
    decide('approve', request.requestId);
    expect(enemy.hp.current).toBe(100);
    controlRoll(
      state,
      player,
      reviewCommandSchema.parse({
        requestId: randomUUID(),
        entryId: request.requestId,
        kind: 'lucky',
      }),
      () => 20,
    );
    controlRoll(
      state,
      player,
      reviewCommandSchema.parse({
        requestId: randomUUID(),
        entryId: request.requestId,
        kind: 'choose',
        index: 1,
      }),
      () => 20,
    );
    controlRoll(
      state,
      player,
      reviewCommandSchema.parse({
        requestId: randomUUID(),
        entryId: request.requestId,
        kind: 'accept',
      }),
      () => 20,
    );
    resumeAutomatic(
      state,
      () => 20,
      () => 4,
    );
    expect(enemy.hp.current).toBe(89);
    expect(c.resources[0].remaining).toBe(2);
  });
  it('keeps Shield reactions open and compares against the updated AC', () => {
    const { state, dm, c, input, decide } = fixture(),
      target = state.characters.find((c) => c.id === 'borin')!,
      from = state.scene.tokens.find((t) => t.id === c.id)!,
      to = state.scene.tokens.find((t) => t.id === target.id)!;
    to.x = from.x + 48;
    to.y = from.y;
    const request = input({ targetIds: [target.id] });
    submitAction(
      state,
      dm,
      request,
      () => 10,
      () => 4,
    );
    expect(state.chat.find((e) => e.id === request.requestId)?.action?.waitingReactions).toBe(true);
    const hp = target.hp.current;
    const reaction = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: target.id,
      kind: 'spell',
      key: 'shield',
      mode: 'normal',
      slotLevel: 1,
      targeted: true,
      targetIds: [target.id],
      reactionTo: request.requestId,
      combatRevision: state.combat.revision,
    });
    submitAction(
      state,
      state.identities[2],
      reaction,
      () => 10,
      () => 4,
    );
    expect(() => decide('finish', request.requestId)).toThrow('reakcję');
    decide('approve', reaction.requestId);
    expect(armorClass(target)).toBe(17);
    decide('finish', request.requestId);
    expect(target.hp.current).toBe(hp);
  });
  it('rejects approval after the target moved out of range without consuming the original action', () => {
    const { state, player, c, enemy, input, decide } = fixture(),
      request = input();
    submitAction(
      state,
      player,
      request,
      () => 15,
      () => 4,
    );
    state.scene.tokens.find((t) => t.id === enemy.id)!.x += 800;
    expect(() => decide('approve', request.requestId)).toThrow('zasięgiem');
    expect(state.combat.actors.find((a) => a.id === c.id)?.action).toBe(true);
  });
  it('rolls back an approved action if persistence fails', async () => {
    const { state, player, dm, input } = fixture(),
      request = input();
    submitAction(
      state,
      player,
      request,
      () => 15,
      () => 4,
    );
    const engine = new CampaignEngine(state, async () => {
      throw Error('disk full');
    });
    await expect(
      engine.characterCommand(dm, randomUUID(), (draft, d20, die) =>
        actionDecision(
          draft,
          dm,
          decisionSchema.parse({ requestId: randomUUID(), kind: 'approve', id: request.requestId }),
          d20,
          die,
        ),
      ),
    ).rejects.toThrow('disk full');
    expect(engine.state.proposals).toHaveLength(1);
    expect(engine.state.characters.find((c) => c.id === 'kobold-1')?.hp.current).toBe(100);
  });
});
describe('Haste, concentration and movement', () => {
  it('grants +2 AC, doubled speed and one additional weapon attack rather than another Extra Attack action', () => {
    const { state, c } = fixture();
    c.attacksPerAction = 2;
    state.combat.concentrations.push({
      id: 'haste-con',
      actorId: 'borin',
      label: 'Haste',
      targetIds: [c.id],
      area: null,
      expiresRound: 10,
      spellId: 'haste',
    });
    addCondition(state, c.id, 'haste', 'Haste', 'borin', 'haste-con', 10);
    syncEffectState(state);
    beginTurn(state, c.id);
    expect(armorClass(c)).toBe(16);
    expect(movementBudget(c, state.combat)).toBe(60);
    consumeAction(state, c, 'weapon');
    consumeAction(state, c, 'weapon');
    consumeAction(state, c, 'weapon');
    expect(() => consumeAction(state, c, 'weapon')).toThrow();
  });
  it('cannot use the Haste attack for Grapple, and ending concentration creates lethargy until the end of the next own turn', () => {
    const { state, dm, c } = fixture();
    state.combat.concentrations.push({
      id: 'hc',
      actorId: 'borin',
      label: 'Haste',
      targetIds: [c.id],
      area: null,
      expiresRound: 10,
    });
    addCondition(state, c.id, 'haste', 'Haste', 'borin', 'hc');
    syncEffectState(state);
    beginTurn(state, c.id);
    consumeAction(state, c, 'weapon');
    expect(() => specialAction(state, c, 'grapple', 'action', ['kobold-1'], () => 15)).toThrow(
      'Haste',
    );
    endConcentration(state, 'borin');
    syncEffectState(state);
    expect(armorClass(c)).toBe(14);
    expect(movementBudget(c, state.combat)).toBe(0);
    expect(() => consumeAction(state, c, 'action')).toThrow('niezdolna');
    const next = () =>
      combatCommand(
        state,
        dm,
        combatCommandSchema.parse({
          requestId: randomUUID(),
          revision: state.combat.revision,
          kind: 'next',
        }),
        () => 10,
      );
    next();
    next();
    next();
    expect(state.combat.currentId).toBe(c.id);
    expect(state.combat.effects.some((e) => e.condition === 'lethargy')).toBe(true);
    next();
    expect(state.combat.effects.some((e) => e.condition === 'lethargy')).toBe(false);
  });
  it('clips movement through Spike Growth and does not stack overlapping difficult terrain', () => {
    const { state } = fixture(false),
      area = { x: 240, y: 240, shape: 'circle' as const, sizeFeet: 10, widthFeet: 5, angle: 0 };
    state.combat.concentrations = [1, 2].map((n) => ({
      id: String(n),
      actorId: 'borin',
      label: 'Spike Growth',
      targetIds: [],
      area,
      expiresRound: null,
      tags: ['spike-growth'],
    }));
    const trace = movementTrace(state.scene, state.combat, { x: 0, y: 240 }, { x: 480, y: 240 });
    expect(trace.distance).toBe(50);
    expect(trace.cost).toBeCloseTo(70);
    expect(trace.zones[0].distance).toBeCloseTo(20);
    expect(
      movementTrace(state.scene, state.combat, { x: 0, y: 240 }, { x: 480, y: 240 }, true).cost,
    ).toBe(50);
  });
  it('keeps sub-five-foot Spike Growth travel across separate moves and charges difficult terrain', () => {
    const { state, c } = fixture(),
      from = state.scene.tokens.find((t) => t.id === c.id)!;
    c.hp = { current: 100, max: 100, temp: 0 };
    state.combat.concentrations.push({
      id: 'spikes',
      actorId: 'borin',
      label: 'Spike Growth',
      targetIds: [],
      area: { x: from.x, y: from.y, shape: 'circle', sizeFeet: 20, widthFeet: 5, angle: 0 },
      expiresRound: null,
      tags: ['spike-growth'],
    });
    const middle = { x: from.x + 24, y: from.y },
      end = { x: from.x + 48, y: from.y };
    spendMovement(state, c.id, from, middle);
    expect(c.hp.current).toBe(100);
    spendMovement(state, c.id, middle, end);
    expect(c.hp.current).toBeLessThanOrEqual(98);
    expect(c.hp.current).toBeGreaterThanOrEqual(92);
    expect(state.combat.actors.find((a) => a.id === c.id)?.moved).toBe(10);
  });
  it('keeps the caster concentration after a Hex target dies and transfers it without a slot', () => {
    const { state, c, enemy } = fixture();
    state.combat.concentrations.push({
      id: 'hex-con',
      actorId: c.id,
      label: 'Hex',
      targetIds: [enemy.id],
      area: null,
      expiresRound: 600,
      spellId: 'hex',
    });
    c.concentration = 'Hex';
    addCondition(state, enemy.id, 'hexed', 'Hex', c.id, 'hex-con');
    receiveDamage(state, enemy, 100);
    expect(enemy.lifeState).toBe('dead');
    expect(state.combat.effects.filter((e) => e.actorId === enemy.id)).toHaveLength(0);
    expect(c.concentration).toBe('Hex');
    const target = state.characters.find((t) => t.id === 'borin')!;
    const slots = JSON.stringify(c.slots);
    specialAction(state, c, 'hex-move', 'bonus', [target.id], () => 15);
    expect(
      state.combat.effects.some((e) => e.condition === 'hexed' && e.actorId === target.id),
    ).toBe(true);
    expect(JSON.stringify(c.slots)).toBe(slots);
  });
});
describe('familiars, equipment and personal libraries', () => {
  it('has all fifteen normal forms and preserves one familiar across reforming and pocket dismissal', () => {
    const { state, dm, c } = fixture(false);
    expect(familiarForms).toHaveLength(15);
    const id = createFamiliar(state, c.id, 'owl', 'fey');
    expect(state.characters.find((p) => p.id === id)?.weapons).toHaveLength(0);
    toggleFamiliar(state, dm, id, false);
    expect(state.scene.tokens.find((t) => t.id === id)?.visible).toBe(false);
    toggleFamiliar(state, dm, id, true);
    expect(createFamiliar(state, c.id, 'cat', 'celestial')).toBe(id);
    expect(state.characters.filter((p) => p.familiar?.parentId === c.id)).toHaveLength(1);
    const saved = campaignSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(saved.characters.find((p) => p.id === id)?.familiar?.form).toBe('cat');
  });
  it('casts Find Familiar as a ritual with consumed 10 gp materials and no spell slot', () => {
    const { state, dm, c } = fixture(false);
    c.spells.push(structuredClone(spellLibrary.find((s) => s.id === 'find-familiar')!));
    c.ritualCasting = 'book';
    c.componentMode = 'strict';
    c.inventory.push(
      inventoryItemSchema.parse({
        id: 'incense',
        name: 'Incense',
        location: 'components',
        componentKey: 'familiar-incense',
        unitValueGP: 10,
        quantity: 1,
      }),
      inventoryItemSchema.parse({
        id: 'brazier',
        name: 'Brazier',
        location: 'components',
        componentKey: 'brass-brazier',
        unitValueGP: 1,
        quantity: 1,
      }),
    );
    const slots = JSON.stringify(c.slots);
    performAction(
      state,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'spell',
        key: 'find-familiar',
        mode: 'normal',
        slotLevel: 1,
        ritual: true,
        targeted: true,
        targetIds: [c.id],
        familiarForm: 'owl',
      }),
      () => 10,
      () => 4,
    );
    expect(c.inventory[0].quantity).toBe(0);
    expect(c.inventory[1].quantity).toBe(1);
    expect(JSON.stringify(c.slots)).toBe(slots);
    expect(c.concentration).toBeNull();
    expect(state.characters.some((p) => p.familiar?.parentId === c.id)).toBe(true);
  });
  it('requires recasting after a familiar reaches 0 HP and does not leave a corpse token', () => {
    const { state, dm, c } = fixture(false),
      id = createFamiliar(state, c.id, 'owl', 'fey'),
      f = state.characters.find((c) => c.id === id)!;
    receiveDamage(state, f, 2);
    expect(f.familiar?.dismissed).toBe(true);
    expect(f.lifeState).toBe('unconscious');
    expect(state.scene.tokens.find((t) => t.id === id)?.visible).toBe(false);
    expect(() => toggleFamiliar(state, dm, id, true)).toThrow('ponowne');
  });
  it('heals with a consumable roll and consumes one inventory unit', () => {
    const { state, c } = fixture(false);
    c.hp.current = 1;
    const potion = structuredClone(itemCatalog.find((i) => i.item.id === 'healing')!.item);
    c.inventory.push(potion);
    useItem(state, c, potion.id, () => 3);
    expect(c.hp.current).toBe(9);
    expect(potion.quantity).toBe(0);
    expect(() => useItem(state, c, potion.id, () => 3)).toThrow('Brak');
  });
  it('selects magical ammunition and applies typed resistance to its extra fire damage separately', () => {
    const { state, player, c, enemy, input, decide } = fixture(),
      bow = itemCatalog.find((i) => i.item.id === 'longbow')!.weapon!;
    c.weapons = [{ ...structuredClone(bow), equipped: true }];
    const arrow = inventoryItemSchema.parse({
      id: 'arrow',
      name: 'Magic arrow',
      quantity: 1,
      location: 'backpack',
      ammo: {
        kind: 'arrows',
        attackBonus: 1,
        magical: true,
        extraDamage: { count: 1, sides: '6', bonus: 0, type: 'Ogień' },
      },
    });
    c.inventory.push(arrow);
    enemy.features = [
      featureSchema.parse({
        id: 'res',
        name: 'Resist',
        enabled: true,
        description: '',
        nonmagicalResistances: ['piercing'],
        damageResistances: ['fire'],
      }),
    ];
    const request = input({ key: bow.id, ammoId: arrow.id });
    submitAction(
      state,
      player,
      request,
      () => 15,
      () => 4,
    );
    expect(arrow.quantity).toBe(1);
    decide('approve', request.requestId);
    expect(arrow.quantity).toBe(0);
    expect(enemy.hp.current).toBe(90);
  });
  it('equips an armor template and updates its capped AC without double counting', () => {
    const { state, dm, c } = fixture(false),
      template = itemCatalog.find((i) => i.item.id === 'breastplate')!;
    libraryCommand(
      state,
      dm,
      libraryCommandSchema.parse({
        requestId: randomUUID(),
        kind: 'apply',
        characterId: c.id,
        entry: {
          id: 'plate',
          ownerId: 'srd',
          name: template.item.name,
          kind: 'item',
          shared: true,
          tags: [],
          data: { ...template.item, armor: template.armor },
        },
      }),
    );
    const copy = structuredClone(c);
    copy.inventory.at(-1)!.equipped = true;
    copy.inventory.at(-1)!.location = 'equipment';
    saveCharacter(state, dm, copy);
    expect(armorClass(state.characters.find((p) => p.id === c.id)!)).toBe(16);
  });
  it('distinguishes Magic Resistance from resistance to magical damage', () => {
    const { c } = fixture(false);
    c.features = [
      featureSchema.parse({
        id: 'magic',
        name: 'Magic Resistance',
        enabled: true,
        description: '',
        magicResistance: true,
      }),
    ];
    expect(damageAdjustment(c, 10, 'fire', true).amount).toBe(10);
    c.features[0].magicalResistances = ['fire'];
    expect(damageAdjustment(c, 10, 'fire', true).amount).toBe(5);
    expect(damageAdjustment(c, 10, 'fire', false).amount).toBe(10);
  });
  it('restricts library edits and creature deployment to the appropriate identity', () => {
    const { state, player, dm, c } = fixture(false),
      item = itemCatalog[0].item;
    const id = libraryCommand(
      state,
      player,
      libraryCommandSchema.parse({
        requestId: randomUUID(),
        kind: 'save',
        entry: {
          id: 'private-item',
          ownerId: dm.id,
          name: 'My item',
          kind: 'item',
          shared: false,
          tags: [],
          data: item,
        },
      }),
    );
    expect(state.compendium[0].ownerId).toBe(player.id);
    expect(() =>
      libraryCommand(
        state,
        dm,
        libraryCommandSchema.parse({
          requestId: randomUUID(),
          kind: 'apply',
          id,
          characterId: c.id,
        }),
      ),
    ).toThrow('dostępu');
  });
  it('paints fog with grid offsets, persists it and rejects player editing', () => {
    const { state, dm, player } = fixture(false);
    state.scene.grid.offsetX = 12;
    state.scene.grid.offsetY = 8;
    fogCommand(state, dm, fogCommandSchema.parse({ requestId: randomUUID(), kind: 'cover' }));
    expect(fogReveals(state.scene, { x: 36, y: 32 })).toBe(false);
    fogCommand(
      state,
      dm,
      fogCommandSchema.parse({ requestId: randomUUID(), kind: 'paint', x: 36, y: 32, radius: 0 }),
    );
    expect(fogReveals(state.scene, { x: 36, y: 32 })).toBe(true);
    expect(fogReveals(state.scene, { x: 84, y: 32 })).toBe(false);
    expect(campaignSchema.parse(JSON.parse(JSON.stringify(state))).scene.fog?.revealed).toEqual([
      '0,0',
    ]);
    expect(() =>
      fogCommand(state, player, fogCommandSchema.parse({ requestId: randomUUID(), kind: 'clear' })),
    ).toThrow('DM');
  });
  it('validates all 319 extracted SRD reference spells and keeps explicit automation labels', async () => {
    const records = JSON.parse(
      await readFile('public/compendium/srd-spells.json', 'utf8'),
    ) as ReferenceSpell[];
    expect(records).toHaveLength(319);
    expect(new Set(records.map((s) => s.id)).size).toBe(319);
    for (const record of records)
      expect(spellSchema.safeParse(referenceSpell(record)).success, record.name).toBe(true);
    expect(referenceSpell(records.find((s) => s.id === 'haste')!).condition).toBe('haste');
    expect(referenceSpell(records.find((s) => s.id === 'wish')!).automation).toBe('manual');
  });
});
