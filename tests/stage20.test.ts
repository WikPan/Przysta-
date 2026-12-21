import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { blankCharacter, spellLibrary, armorClass } from '../src/shared/characters';
import { progressionSchema, classIds } from '../src/shared/progression-schema';
import { applyStartingEquipment } from '../src/shared/starting-equipment';
import { equipmentErrors } from '../src/shared/equipment';
import { inventoryItemSchema, effectiveBonuses } from '../src/shared/character-extras';
import { generatedFeatures } from '../src/shared/character-build';
import { syncEffectState } from '../src/server/effect-state';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction } from '../src/server/action-workflow';
import { endConcentration, receiveDamage } from '../src/server/combat-rules';
import { animateDead } from '../src/server/undead';
import { schoolKey } from '../src/shared/spell-schools';
function fixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    c = blankCharacter('lira', dm.id, 'Mag');
  s.characters = [c];
  c.spells = structuredClone(spellLibrary);
  c.slots = c.slots.map(() => ({ max: 5, remaining: 5 }));
  return { s, dm, c };
}
function cast(key: string, options: object = {}) {
  const f = fixture();
  submitAction(
    f.s,
    f.dm,
    sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: f.c.id,
      kind: 'spell',
      key,
      mode: 'normal',
      slotLevel: spellLibrary.find((s) => s.id === key)!.level,
      targeted: true,
      targetIds: [f.c.id],
      ...options,
    }),
    () => 15,
    () => 4,
  );
  syncEffectState(f.s);
  return f;
}
describe('stage 20 character workshop and effects', () => {
  it.each([
    [8, 10],
    [21, 10],
    [23, 11],
    [30, 15],
  ])('concentration after %i damage uses DC %i', (damage, dc) => {
    const { s, c } = cast('fly');
    c.hp.current = c.hp.max = 80;
    receiveDamage(s, c, damage, () => 10);
    expect(s.combat.checks.at(-1)?.dc).toBe(dc);
  });
  it('requires attunement before casting a spell granted by an item', () => {
    const { s, dm, c } = fixture();
    const item = inventoryItemSchema.parse({
      id: 'wand',
      name: 'Wand',
      quantity: 1,
      location: 'equipment',
      equipped: true,
      requiresAttunement: true,
      attuned: false,
      grantedSpell: 'mage-armor',
      charges: { max: 3, remaining: 3, recharge: 'long', recovery: '' },
    });
    c.inventory = [item];
    const intent = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: 'mage-armor',
      mode: 'normal',
      slotLevel: 1,
      slotSource: 'item',
      itemId: item.id,
      targeted: true,
      targetIds: [c.id],
    });
    expect(() =>
      submitAction(
        s,
        dm,
        intent,
        () => 15,
        () => 4,
      ),
    ).toThrow();
    expect(item.charges?.remaining).toBe(3);
    item.attuned = true;
    submitAction(
      s,
      dm,
      intent,
      () => 15,
      () => 4,
    );
    expect(item.charges?.remaining).toBe(2);
  });
  for (const [name, classId, subclassId, level, spellLevel, saveHalf, hp] of [
    ['normal half damage', 'wizard', 'abjuration', 5, 1, true, 94],
    ['Evasion success', 'rogue', 'thief', 7, 1, true, 100],
    ['Potent Cantrip success', 'wizard', 'evocation', 6, 0, false, 94],
    ['below Potent Cantrip level', 'wizard', 'evocation', 5, 0, false, 100],
  ] as const)
    it(`automatically resolves ${name}`, () => {
      const { s, dm, c } = fixture();
      c.hp = { current: 100, max: 100, temp: 0 };
      c.progression = progressionSchema.parse({
        raceId: 'human',
        classes: [{ classId, subclassId, level }],
      });
      c.spells = [
        {
          ...structuredClone(spellLibrary.find((s) => s.id === 'burning-hands')!),
          id: 'probe',
          level: spellLevel,
          saveHalf,
          targeting: { ...spellLibrary[0].targeting, rangeFeet: 5 },
        },
      ];
      submitAction(
        s,
        dm,
        sheetActionSchema.parse({
          requestId: randomUUID(),
          characterId: c.id,
          kind: 'spell',
          key: 'probe',
          mode: 'normal',
          slotLevel: spellLevel,
          targeted: true,
          targetIds: [c.id],
        }),
        () => 15,
        () => 4,
      );
      expect(c.hp.current).toBe(hp);
    });
  for (const classId of classIds)
    it(`creates real starting equipment and tagged features for ${classId}`, () => {
      const c = blankCharacter('c', 'dm', 'Hero');
      c.progression = progressionSchema.parse({
        raceId: 'human',
        classes: [{ classId, level: 1 }],
      });
      applyStartingEquipment(c);
      generatedFeatures(c);
      expect(c.inventory.length).toBeGreaterThan(3);
      expect(c.weapons.length).toBeGreaterThan(0);
      expect(c.features.some((f) => f.tags?.includes(`class:${classId}`))).toBe(true);
      expect(equipmentErrors(c)).toEqual([]);
    });
  it('requires attunement before applying item bonuses and enforces a limit of three', () => {
    const c = blankCharacter('c', 'dm', 'Hero');
    const item = inventoryItemSchema.parse({
      id: 'i',
      name: 'Cloak',
      quantity: 1,
      location: 'equipment',
      equipped: true,
      requiresAttunement: true,
      bonuses: [{ id: 'b', label: 'Ochrona', target: 'ac', value: 1, enabled: true }],
    });
    c.inventory = [item];
    expect(effectiveBonuses(c)).toHaveLength(0);
    item.attuned = true;
    expect(effectiveBonuses(c)).toHaveLength(1);
    c.inventory = Array.from({ length: 4 }, (_, i) => ({ ...item, id: String(i) }));
    expect(equipmentErrors(c)[0]).toContain('3');
  });
  it('applies Mage Armor without concentration or permanent armor mutation', () => {
    const { s, c } = cast('mage-armor');
    expect(armorClass(c)).toBe(13 + Math.floor((c.abilities.dex - 10) / 2));
    expect(c.armor.base).toBe(10);
    expect(c.concentration).toBeNull();
    expect(s.combat.effects[0].condition).toBe('mageArmor');
    c.armor.category = 'light';
    syncEffectState(s);
    expect(s.combat.effects).toHaveLength(0);
  });
  it('enlarges token footprint and restores it when concentration ends', () => {
    const { s, c } = cast('enlarge-reduce');
    expect(s.scene.tokens.find((t) => t.id === c.id)?.footprint).toBe(2);
    endConcentration(s, c.id);
    syncEffectState(s);
    expect(s.scene.tokens.find((t) => t.id === c.id)?.footprint).toBe(1);
  });
  it('reduces to Small while retaining the correct one-square rules footprint', () => {
    const { s, c } = cast('enlarge-reduce', { sizeMode: 'reduce', willing: false });
    expect(s.combat.checks).toHaveLength(0);
    const token = s.scene.tokens.find((t) => t.id === c.id)!;
    expect(token.footprint).toBe(1);
    expect(token.visualScale).toBe(0.75);
  });
  it('marks flight and clears spell flight on lost concentration', () => {
    const { s, c } = cast('fly');
    expect(c.flight.active).toBe(true);
    expect(s.scene.tokens.find((t) => t.id === c.id)?.flying).toBe(true);
    s.combat.settings.concentrationAuto = true;
    receiveDamage(s, c, 1, () => 1);
    syncEffectState(s);
    expect(c.concentration).toBeNull();
    expect(c.flight.active).toBe(false);
  });
  it('keeps declared winged flight after Fly ends and allows landing independently', () => {
    const { s, c } = cast('fly');
    const token = s.scene.tokens.find((t) => t.id === c.id)!;
    token.naturalFlight = true;
    endConcentration(s, c.id);
    syncEffectState(s);
    expect(c.flight.active).toBe(false);
    expect(token.flying).toBe(true);
    token.naturalFlight = false;
    syncEffectState(s);
    expect(token.flying).toBe(false);
  });
  it('applies magical size changes on top of the declared map size without editing the sheet', () => {
    const { s, c } = cast('enlarge-reduce');
    const token = s.scene.tokens.find((t) => t.id === c.id)!;
    token.declaredSize = 'tiny';
    syncEffectState(s);
    expect(token.visualScale).toBe(0.75);
    endConcentration(s, c.id);
    syncEffectState(s);
    expect(token.footprint).toBe(0.5);
    expect(c.size).toBe('medium');
  });
  it('creates undead from a valid corpse once and permits a narrative corpse', () => {
    const { s, c } = fixture(),
      corpse = blankCharacter('borin', 'dm', 'Zwłoki');
    corpse.lifeState = 'dead';
    corpse.hp.current = 0;
    s.characters.push(corpse);
    const origin = s.scene.tokens.find((t) => t.id === c.id)!,
      token = s.scene.tokens.find((t) => t.id === corpse.id)!;
    token.x = origin.x + s.scene.grid.size;
    token.y = origin.y;
    expect(() => animateDead(s, c, [corpse.id, corpse.id], 'zombie', false, 4)).toThrow(
      'tylko raz',
    );
    animateDead(s, c, [corpse.id], 'zombie', false, 3);
    expect(s.characters.at(-1)?.creatureType).toBe('undead');
    expect(token.visible).toBe(false);
    expect(() => animateDead(s, c, [corpse.id], 'zombie', false, 3)).toThrow();
    animateDead(s, c, [], 'skeleton', true, 3);
    expect(s.characters.at(-1)?.name).toContain('Szkielet');
    expect(s.characters.at(-1)?.weapons.find((w) => w.ammunition === 'arrows')?.range).toBe(
      '80/320 stóp',
    );
    expect(s.characters.at(-1)?.inventory[0].quantity).toBe(20);
  });
  it('normalizes spell schools including ritual suffixes', () => {
    expect(schoolKey('Divination (ritual)')).toBe('divination');
    expect(schoolKey('Nekromancja')).toBe('necromancy');
  });
});
