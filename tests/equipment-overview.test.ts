import { describe, it, expect } from 'vitest';
import {
  blankCharacter,
  weaponSchema,
  spellLibrary,
  armorClass,
  saveBonus,
  spellDC,
} from '../src/shared/characters';
import { equipmentErrors, syncEquipment, carryingLoad } from '../src/shared/equipment';
import { inventoryItemSchema, itemActive } from '../src/shared/character-extras';
import { magicItemCatalog } from '../src/shared/magic-item-catalog';
import { metamagicEligible } from '../src/shared/magic';

describe('equipment overview rules', () => {
  it('allows three worn rings while preserving attunement and duplicate restrictions', () => {
    const c = blankCharacter('lira', 'owner', 'Test');
    c.inventory = Array.from({ length: 3 }, (_, n) =>
      inventoryItemSchema.parse({
        id: `ring-${n}`,
        name: `Ring ${n}`,
        slot: 'ring-left',
        location: 'equipment',
        equipped: true,
        attuned: true,
        requiresAttunement: true,
        quantity: 1,
      }),
    );
    expect(equipmentErrors(c)).toEqual([]);
    c.inventory.push({ ...c.inventory[0], id: 'ring-4' });
    expect(equipmentErrors(c).join(' ')).toContain('3');
    c.inventory.pop();
    c.inventory[0].magicItemId = c.inventory[1].magicItemId = 'same';
    expect(equipmentErrors(c).join(' ')).toContain('dwóch kopii');
  });
  it('applies protection to AC and saves, never spell DC, and removes it when taken off', () => {
    const c = blankCharacter('lira', 'owner', 'Test');
    c.inventory = [];
    const ac = armorClass(c),
      save = saveBonus(c, 'dex'),
      dc = spellDC(c);
    const cloak = structuredClone(magicItemCatalog.find((i) => i.id === 'cloak-protection')!);
    Object.assign(cloak, { location: 'equipment', equipped: true, attuned: true });
    c.inventory = [cloak];
    expect(armorClass(c)).toBe(ac + 1);
    expect(saveBonus(c, 'dex')).toBe(save + 1);
    expect(spellDC(c)).toBe(dc);
    cloak.attuned = false;
    expect(armorClass(c)).toBe(ac);
    cloak.attuned = true;
    cloak.equipped = false;
    expect(saveBonus(c, 'dex')).toBe(save);
  });
  it('stowing disables a weapon without removing its mass or attunement', () => {
    const c = blankCharacter('lira', 'owner', 'Test');
    const w = weaponSchema.parse({
      id: 'sword',
      name: 'Sword',
      ability: 'str',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '8', bonus: 0, type: 'slashing' },
      range: '5 ft',
    });
    c.weapons = [w];
    c.inventory = [
      inventoryItemSchema.parse({
        id: w.id,
        name: w.name,
        location: 'equipment',
        quantity: 1,
        equipped: true,
        stowedAt: 'belt',
        weight: 3,
        attuned: true,
        requiresAttunement: true,
      }),
    ];
    syncEquipment(c);
    expect(w.equipped).toBe(false);
    expect(itemActive(c.inventory[0])).toBe(false);
    expect(carryingLoad(c).weight).toBe(3);
    expect(c.inventory[0].attuned).toBe(true);
    c.inventory[0].stowedAt = undefined;
    syncEquipment(c);
    expect(w.equipped).toBe(true);
  });
  it('uses size and quantity in basic carrying capacity', () => {
    const c = blankCharacter('lira', 'owner', 'Test');
    c.abilities.str = 10;
    c.inventory = [
      inventoryItemSchema.parse({
        id: 'load',
        name: 'Load',
        location: 'backpack',
        quantity: 10,
        weight: 20,
      }),
    ];
    expect(carryingLoad(c)).toMatchObject({
      weight: 200,
      capacity: 150,
      overloaded: true,
      pushDragLift: 300,
    });
    c.size = 'large';
    expect(carryingLoad(c).capacity).toBe(300);
    c.size = 'tiny';
    expect(carryingLoad(c).capacity).toBe(75);
  });
  it('highlights only spells meeting metamagic requirements', () => {
    const c = blankCharacter('lira', 'owner', 'Test');
    const fire = spellLibrary.find((s) => s.id === 'fire-bolt')!;
    expect(metamagicEligible(c, fire, 0, 'heightened')).toBe(false);
    expect(metamagicEligible(c, fire, 0, 'extended')).toBe(false);
    expect(metamagicEligible(c, fire, 0, 'distant')).toBe(true);
    expect(metamagicEligible(c, fire, 0, 'quickened')).toBe(true);
    const hold = spellLibrary.find((s) => s.id === 'hold-person')!;
    expect(metamagicEligible(c, hold, 2, 'heightened')).toBe(true);
  });
});
