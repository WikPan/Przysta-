import { it, expect } from 'vitest';
import {
  characterTags,
  featureLibrary,
  inventoryItemSchema,
  offhandEligible,
} from '../src/shared/character-extras';
import { spellDC, spellLibrary, starterCharacters, attackBonus } from '../src/shared/characters';
import { sneakEligibility } from '../src/shared/combat-awareness';
import { createCampaign } from '../src/server/campaign';

it('requires all matching character and spell tags on an active amulet', () => {
  const c = starterCharacters()[1],
    base = spellDC(c);
  const amulet = inventoryItemSchema.parse({
    name: 'Amulet',
    id: 'test',
    quantity: 1,
    location: 'equipment',
    equipped: true,
    requiresAttunement: true,
    attuned: true,
    bonuses: [
      {
        label: 'DC',
        id: 'dc',
        enabled: true,
        target: 'spellDC',
        value: 1,
        requiresTags: ['school-necromancy', 'fey-ancestry'],
      },
    ],
  });
  const necro = spellLibrary.find((s) => s.id === 'animate-dead')!;
  c.inventory.push(amulet);
  expect(spellDC(c, necro)).toBe(base);
  c.features.push(structuredClone(featureLibrary.find((f) => f.id === 'fey-ancestry')!));
  expect(characterTags(c)).toEqual(
    expect.arrayContaining(['fey-ancestry', 'advantage-charmed', 'immune-magical-sleep']),
  );
  expect(spellDC(c, necro)).toBe(base + 1);
  expect(
    spellDC(
      c,
      spellLibrary.find((s) => s.id === 'fire-bolt'),
    ),
  ).toBe(base);
  expect(spellDC(c)).toBe(base);
  amulet.attuned = false;
  expect(spellDC(c, necro)).toBe(base);
});
it('uses custom weapon tags for conditional accuracy and a distinct second weapon', () => {
  const c = starterCharacters()[0],
    w = c.weapons[0],
    base = attackBonus(c, w);
  w.tags = ['two-weapon', 'dagger'];
  const other = { ...w, id: 'second', tags: ['two-weapon'] };
  c.weapons.push(other);
  c.modifiers.push({
    id: 'dagger-bonus',
    target: 'attack',
    value: 1,
    requiresTags: ['dagger'],
    label: 'Dagger',
    enabled: true,
    note: '',
  });
  expect(attackBonus(c, w)).toBe(base + 1);
  expect(attackBonus(c, other)).toBe(base);
  expect(offhandEligible(c, other, [w.id])).toBe(true);
  expect(offhandEligible(c, w, [w.id])).toBe(false);
  other.equipped = false;
  expect(offhandEligible(c, other, [w.id])).toBe(false);
  expect(sneakEligibility(createCampaign(), c, w, 'kobold-1', 'advantage').ok).toBe(true);
});
