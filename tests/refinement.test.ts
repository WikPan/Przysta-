import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { CampaignEngine, createCampaign } from '../src/server/campaign';
import { performAction, sheetActionSchema } from '../src/server/character-actions';
import { addCheck, addCondition, receiveDamage, resolveCheck } from '../src/server/combat-rules';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import {
  armorClass,
  attackBonus,
  saveBonus,
  spellAttack,
  spellDC,
  spellLibrary,
} from '../src/shared/characters';
import {
  featureLibrary,
  immunityReason,
  inventoryItemSchema,
  materialsFor,
  skillGroups,
  type NamedBonus,
} from '../src/shared/character-extras';
import { parseDiceExpression, rollExpression } from '../src/shared/dice';
import { campaignSchema } from '../src/shared/model';

const bonus = (target: string, value: number, label = 'Test'): NamedBonus => ({
  id: randomUUID(),
  label,
  target,
  value,
  enabled: true,
  note: '',
});
function fixture() {
  const state = createCampaign(),
    c = state.characters[1],
    dm = state.identities[0],
    person = state.identities[2];
  const cast = (key: string, extra: object = {}) => {
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key,
      mode: 'normal',
      slotLevel: c.spells.find((s) => s.id === key)?.level ?? 1,
      ...extra,
    });
    performAction(
      state,
      person,
      input,
      () => 14,
      () => 4,
    );
    return input.requestId;
  };
  return { state, c, dm, person, cast };
}
const pearl = (quantity = 1, value = 100) =>
  inventoryItemSchema.parse({
    id: randomUUID(),
    name: 'Perła',
    location: 'components',
    componentKey: 'pearl',
    quantity,
    unitValueGP: value,
  });
describe('free dice, bonuses, materials and traits', () => {
  it('rolls d100 and mixed signed dice without character bonuses and keeps each die', () => {
    expect(rollExpression('3d6 + 2', () => 4)).toMatchObject({
      result: 14,
      dice: [4, 4, 4],
      bonus: 2,
    });
    expect(rollExpression('d100 + 2d4 - 1d6 - 3', (s) => s)).toMatchObject({
      result: 99,
      dice: [100, 4, 4, 6],
      bonus: -3,
    });
  });
  it('rejects code, unknown die sizes, excessive counts and excessive constants', () => {
    for (const input of [
      'Math.random()',
      '2d6;alert(1)',
      '101d6',
      '2d7',
      '1d6+999999999999',
      '1d20/2',
      '99d4+2d6',
    ])
      expect(() => parseDiceExpression(input)).toThrow();
  });
  it('persists and deduplicates arbitrary dice on the authoritative host', async () => {
    const state = createCampaign(),
      engine = new CampaignEngine(state, async () => {}),
      id = randomUUID();
    await Promise.all([
      engine.customRoll(state.identities[1], id, '3d6'),
      engine.customRoll(state.identities[1], id, '3d6'),
    ]);
    expect(engine.state.chat).toHaveLength(1);
    expect(engine.state.chat[0].roll?.groups?.[0].dice).toHaveLength(3);
    expect(engine.state.chat[0].roll?.result).toBeGreaterThanOrEqual(3);
    expect(engine.state.chat[0].roll?.result).toBeLessThanOrEqual(18);
  });
  it('adds named AC, attack and save bonuses only while enabled and equipped', () => {
    const { c } = fixture();
    c.modifiers = [bonus('ac', 3, 'Kamienna skóra')];
    const cloak = inventoryItemSchema.parse({
      id: randomUUID(),
      name: 'Cloak',
      location: 'equipment',
      quantity: 1,
      equipped: true,
      bonuses: [bonus('ac', 1), bonus('saves', 1), bonus('attack', 2)],
    });
    c.inventory = [cloak];
    expect(armorClass(c)).toBe(16);
    expect(saveBonus(c, 'con')).toBe(3);
    expect(attackBonus(c, c.weapons[0])).toBe(4);
    cloak.equipped = false;
    expect(armorClass(c)).toBe(15);
    expect(saveBonus(c, 'con')).toBe(2);
    c.modifiers[0].enabled = false;
    expect(armorClass(c)).toBe(12);
  });
  it('keeps spell attack modifiers separate from spell save DC modifiers', () => {
    const { c } = fixture();
    c.modifiers = [bonus('spellAttack', 2), bonus('spellDC', 1)];
    expect(spellAttack(c)).toBe(7);
    expect(spellDC(c)).toBe(14);
  });
  it('groups every skill exactly once', () => {
    const keys = skillGroups.flatMap((g) => g.keys);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
  });
  it('requires costly non-consumed components even with a focus, but reuses them', () => {
    const { c, cast } = fixture();
    const identify = c.spells.find((s) => s.id === 'identify')!;
    c.componentMode = 'focus';
    c.inventory = [pearl(1, 99)];
    expect(materialsFor(c, identify, 1).possible).toBe(false);
    c.inventory = [pearl()];
    identify.prepared = false;
    const slots = c.slots[0].remaining;
    cast('identify', { ritual: true });
    expect(c.slots[0].remaining).toBe(slots);
    expect(c.inventory[0].quantity).toBe(1);
    expect(materialsFor(c, identify, 1).maxCasts).toBeNull();
  });
  it('checks tracked mundane components and never replaces consumed ones with a pouch', () => {
    const { c } = fixture(),
      spell = structuredClone(spellLibrary.find((s) => s.id === 'sleep')!);
    spell.materials = [
      { key: 'sand', label: 'Piasek', quantity: 1, costGP: 0, consumed: false, perSlot: 0 },
    ];
    c.componentMode = 'strict';
    expect(materialsFor(c, spell, 1).possible).toBe(false);
    c.componentMode = 'pouch';
    expect(materialsFor(c, spell, 1).possible).toBe(true);
    spell.materials[0].consumed = true;
    expect(materialsFor(c, spell, 1).possible).toBe(false);
  });
  it('spends a consumed material and chosen spell slot together and computes remaining casts', () => {
    const { c, cast } = fixture();
    c.slots[2] = { max: 3, remaining: 3 };
    c.inventory = [
      inventoryItemSchema.parse({
        id: randomUUID(),
        name: 'Diament',
        location: 'components',
        componentKey: 'revivify-diamond',
        quantity: 2,
        unitValueGP: 300,
      }),
    ];
    const spell = c.spells.find((s) => s.id === 'revivify')!;
    expect(materialsFor(c, spell, 3).maxCasts).toBe(2);
    cast('revivify');
    expect(c.inventory[0].quantity).toBe(1);
    expect(c.slots[2].remaining).toBe(2);
    cast('revivify');
    expect(c.inventory[0].quantity).toBe(0);
    expect(() => cast('revivify')).toThrow('składników');
    expect(c.slots[2].remaining).toBe(1);
  });
  it('does not spend one material twice when two clients cast concurrently', async () => {
    const { state, c, person } = fixture();
    c.slots[2] = { max: 3, remaining: 3 };
    c.inventory = [
      inventoryItemSchema.parse({
        id: randomUUID(),
        name: 'Diament',
        location: 'components',
        componentKey: 'revivify-diamond',
        quantity: 1,
        unitValueGP: 300,
      }),
    ];
    const engine = new CampaignEngine(state, async () => {});
    const run = () => {
      const input = sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'spell',
        key: 'revivify',
        slotLevel: 3,
        mode: 'normal',
      });
      return engine.characterCommand(person, input.requestId, (state, d20, die) =>
        performAction(state, person, input, d20, die),
      );
    };
    const result = await Promise.allSettled([run(), run()]);
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(engine.state.characters[1].inventory[0].quantity).toBe(0);
    expect(engine.state.characters[1].slots[2].remaining).toBe(2);
  });
  it('enforces ritual ability, preparation and base level without spending a slot', () => {
    const { state, c, cast } = fixture();
    c.spells.find((s) => s.id === 'detect-magic')!.prepared = false;
    c.ritualCasting = 'prepared';
    expect(() => cast('detect-magic', { ritual: true })).toThrow('rytuału');
    c.ritualCasting = 'book';
    cast('detect-magic', { ritual: true });
    expect(c.slots[0].remaining).toBe(4);
    expect(() => cast('detect-magic', { ritual: true, slotLevel: 2 })).toThrow('wyższym');
    state.combat.active = true;
    expect(() =>
      cast('detect-magic', { ritual: true, combatRevision: state.combat.revision }),
    ).toThrow('10 minut');
  });
  it('models Fey Ancestry as charm advantage and magical sleep immunity, not charm immunity', () => {
    const { state } = fixture(),
      elf = state.characters[0];
    expect(immunityReason(elf, 'charmed')).toBeNull();
    expect(immunityReason(elf, 'unconscious', ['magical-sleep'])).toBe('Fey Ancestry');
    const check = addCheck(state, {
      actorId: elf.id,
      kind: 'condition',
      ability: 'wis',
      dc: 12,
      label: 'Zauroczenie',
      entryId: null,
      effectId: null,
      concentrationId: null,
      condition: 'charmed',
    });
    let n = 0;
    resolveCheck(state, state.identities[1], check.id, 'normal', 'roll', () =>
      ++n === 1 ? 3 : 18,
    );
    expect(check.success).toBe(true);
    expect(state.chat.at(-1)?.roll?.mode).toBe('advantage');
    expect(state.chat.at(-1)?.roll?.dice).toEqual([3, 18]);
  });
  it('blocks charm from an immunity tag without a save or a false applied-state message', () => {
    const { state, cast } = fixture();
    state.characters[0].features = [structuredClone(featureLibrary[1])];
    cast('charm-person', { targeted: true, targetIds: ['lira'] });
    expect(state.combat.checks).toHaveLength(0);
    expect(state.chat.at(-1)?.action?.targets?.[0]).toMatchObject({
      applied: true,
      blockedReason: 'Odporność na zauroczenie',
    });
    expect(state.combat.effects).toHaveLength(0);
    const size = state.chat.length;
    addCondition(state, 'lira', 'charmed', 'Test');
    expect(state.chat.slice(size).some((e) => e.text.includes('nie można'))).toBe(true);
    expect(state.combat.effects).toHaveLength(0);
  });
  it('records Sleep as a HP pool, skips Fey immunity and never creates an AC attack', () => {
    const { state, cast } = fixture();
    cast('sleep', { targeted: true, targetIds: ['lira'], point: { x: 408, y: 504 } });
    const entry = state.chat.at(-1)!;
    expect(entry.action?.resolution).toBe('pool');
    expect(entry.action?.effect).toBe('pool');
    expect(entry.action?.targets?.[0].applied).toBe(true);
    expect(state.combat.checks).toHaveLength(0);
    expect(entry.roll?.label).toContain('Pula HP');
  });
  it('wakes magical sleepers on damage without removing independent states', () => {
    const { state, c } = fixture();
    addCondition(state, c.id, 'unconscious', 'Sleep', null, null, 10, null, 0, 'end', [
      'magical-sleep',
    ]);
    addCondition(state, c.id, 'prone', 'Powalenie');
    receiveDamage(state, c, 1);
    expect(state.combat.effects.map((e) => e.condition)).toEqual(['prone']);
  });
  it('keeps and removes non-concentration persistent zones independently', () => {
    const { state, cast, person } = fixture();
    cast('grease', { targeted: true, targetIds: [], point: { x: 504, y: 552 } });
    expect(state.combat.zones).toHaveLength(1);
    expect(state.combat.concentrations).toHaveLength(0);
    expect(campaignSchema.safeParse(state).success).toBe(true);
    combatCommand(
      state,
      person,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: state.combat.revision,
        kind: 'removeZone',
        id: state.combat.zones[0].id,
      }),
      () => 1,
    );
    expect(state.combat.zones).toHaveLength(0);
  });
});
