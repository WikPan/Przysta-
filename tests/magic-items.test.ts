import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import {
  blankCharacter,
  spellLibrary,
  spellDC,
  spellAttack,
  armorClass,
  saveBonus,
} from '../src/shared/characters';
import { magicItemCatalog } from '../src/shared/magic-item-catalog';
import { magicStoreSchema, itemSpell } from '../src/shared/magic-items';
import { storeSpell } from '../src/server/magic-items';
import { submitAction } from '../src/server/action-workflow';
import { sheetActionSchema } from '../src/server/character-actions';
import { equipmentErrors } from '../src/shared/equipment';
import { inventoryItemSchema } from '../src/shared/character-extras';
import { manageCharacter, manageSchema } from '../src/server/character-management';

function fixture() {
  const s = createCampaign(),
    dm = s.identities[0],
    caster = blankCharacter('lira', dm.id, 'Iria'),
    wearer = blankCharacter('borin', dm.id, 'Tomas');
  caster.level = 7;
  caster.abilities.int = 20;
  caster.spellAbility = 'int';
  caster.spells = structuredClone(spellLibrary);
  caster.slots = caster.slots.map(() => ({ max: 5, remaining: 5 }));
  s.characters = [caster, wearer];
  const ring = structuredClone(magicItemCatalog.find((i) => i.id === 'ring-spell-storing')!);
  Object.assign(ring, { location: 'equipment', equipped: true, attuned: true });
  wearer.inventory = [ring];
  return { s, dm, caster, wearer, ring };
}
function load(
  f: ReturnType<typeof fixture>,
  spellId: string,
  slotLevel: number,
  extra: object = {},
) {
  return magicStoreSchema.parse({
    requestId: randomUUID(),
    characterId: f.caster.id,
    targetCharacterId: f.wearer.id,
    itemId: f.ring.id,
    spellId,
    slotLevel,
    ...extra,
  });
}
function cast(f: ReturnType<typeof fixture>, key: string, slotLevel: number, extra: object = {}) {
  submitAction(
    f.s,
    f.dm,
    sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: f.wearer.id,
      kind: 'spell',
      mode: 'normal',
      key,
      slotLevel,
      slotSource: 'item',
      itemId: f.ring.id,
      ...extra,
    }),
    () => 15,
    () => 4,
  );
}

describe('magic item library and attunement', () => {
  it('contains independently cloned SRD templates and activates protection only while attuned', () => {
    expect(magicItemCatalog).toHaveLength(20);
    expect(new Set(magicItemCatalog.map((i) => i.magicItemId)).size).toBe(20);
    const c = blankCharacter('c', 'dm'),
      ring = structuredClone(magicItemCatalog.find((i) => i.id === 'ring-protection')!);
    c.inventory = [ring];
    const base = armorClass(c),
      save = saveBonus(c, 'wis');
    Object.assign(ring, { equipped: true, location: 'equipment' });
    expect(armorClass(c)).toBe(base);
    ring.attuned = true;
    expect(armorClass(c)).toBe(base + 1);
    expect(saveBonus(c, 'wis')).toBe(save + 1);
    c.inventory.push({ ...structuredClone(ring), id: 'copy' });
    expect(equipmentErrors(c)).toContain(
      'Nie można dostroić dwóch kopii tego samego magicznego przedmiotu.',
    );
  });
  it('charges upcast wands, honors dawn recovery and rejects unattuned use', () => {
    const f = fixture(),
      wand = structuredClone(magicItemCatalog.find((i) => i.id === 'wand-fireballs')!);
    Object.assign(wand, { equipped: true, location: 'equipment' });
    f.wearer.spells = structuredClone(spellLibrary);
    f.wearer.inventory = [wand];
    f.ring = wand;
    expect(() => cast(f, 'fireball', 5)).toThrow();
    expect(wand.charges!.remaining).toBe(7);
    wand.attuned = true;
    cast(f, 'fireball', 5);
    expect(wand.charges!.remaining).toBe(4);
    expect(f.wearer.slots.every((s) => s.remaining === 0)).toBe(true);
    manageCharacter(
      f.s,
      f.dm,
      manageSchema.parse({ kind: 'dawn', requestId: randomUUID() }),
      () => 2,
    );
    expect(wand.charges!.remaining).toBe(7);
  });
  it('does not upcast a fixed-level wand', () => {
    const f = fixture(),
      wand = structuredClone(magicItemCatalog.find((i) => i.id === 'wand-magic-detection')!);
    Object.assign(wand, { equipped: true, location: 'equipment' });
    f.wearer.inventory = [wand];
    f.ring = wand;
    expect(() => cast(f, 'detect-magic', 2)).toThrow('niedostępny');
    expect(wand.charges!.remaining).toBe(3);
    cast(f, 'detect-magic', 1);
    expect(wand.charges!.remaining).toBe(2);
  });
});
describe('Ring of Spell Storing', () => {
  it('stores the paid slot and original attack bonus, then uses no wearer slot and consumes once', () => {
    const f = fixture(),
      bonus = spellAttack(f.caster);
    storeSpell(f.s, f.dm, load(f, 'guiding-bolt', 2));
    expect(f.caster.slots[1].remaining).toBe(4);
    const stored = f.ring.spellStoring!.spells[0];
    expect(stored.attackBonus).toBe(bonus);
    expect(itemSpell(f.ring, `stored:${stored.id}`)!.dice.count).toBe(5);
    f.caster.abilities.int = 8;
    cast(f, `stored:${stored.id}`, 2);
    expect(f.s.chat.find((e) => e.roll?.label?.startsWith('Atak: Guiding Bolt'))?.roll?.bonus).toBe(
      bonus,
    );
    expect(f.ring.spellStoring!.spells).toHaveLength(0);
    expect(f.wearer.slots.every((s) => s.remaining === 0)).toBe(true);
    expect(() => cast(f, `stored:${stored.id}`, 2)).toThrow();
  });
  it('freezes upcast targets and save DC and gives concentration to the wearer', () => {
    const f = fixture(),
      dc = spellDC(f.caster);
    storeSpell(f.s, f.dm, load(f, 'hold-person', 3));
    const stored = f.ring.spellStoring!.spells[0];
    expect(itemSpell(f.ring, `stored:${stored.id}`)!.targeting.baseTargets).toBe(2);
    expect(stored.saveDC).toBe(dc);
    cast(f, `stored:${stored.id}`, 3);
    expect(f.wearer.concentration).toBe('Hold Person');
    expect(f.caster.concentration).toBeNull();
  });
  it('enforces total capacity before consuming resources, and rejects cantrips and changed cast levels', () => {
    const f = fixture();
    storeSpell(f.s, f.dm, load(f, 'haste', 3));
    expect(() => storeSpell(f.s, f.dm, load(f, 'hold-person', 3))).toThrow('5 kręgów');
    expect(f.caster.slots[2].remaining).toBe(4);
    expect(() => storeSpell(f.s, f.dm, load(f, 'fire-bolt', 1))).toThrow('1.–5.');
    const stored = f.ring.spellStoring!.spells[0];
    expect(() => cast(f, `stored:${stored.id}`, 4)).toThrow('zapisany krąg');
    expect(f.ring.spellStoring!.spells).toHaveLength(1);
    f.ring.attuned = false;
    expect(() => cast(f, `stored:${stored.id}`, 3)).toThrow();
  });
  it('spends Pact slots and consumed components at storage time while rejecting foreign inventory', () => {
    const f = fixture(),
      spell = f.caster.spells.find((s) => s.id === 'hold-person')!;
    spell.materials = [
      {
        key: 'test-diamond',
        label: 'Diament',
        quantity: 1,
        costGP: 10,
        consumed: true,
        perSlot: 0,
      },
    ];
    f.caster.inventory = [
      inventoryItemSchema.parse({
        id: 'diamond',
        name: 'Diament',
        quantity: 2,
        location: 'components',
        componentKey: 'test-diamond',
        unitValueGP: 10,
      }),
    ];
    f.caster.pactSlots = { level: 2, max: 2, remaining: 2 };
    storeSpell(f.s, f.dm, load(f, 'hold-person', 2, { slotSource: 'pact' }));
    expect(f.caster.pactSlots.remaining).toBe(1);
    expect(f.caster.slots[1].remaining).toBe(5);
    expect(f.caster.inventory[0].quantity).toBe(1);
    expect(() => storeSpell(f.s, f.s.identities[1], load(f, 'hold-person', 2))).toThrow();
  });
  it('keeps storage requests idempotent through the engine', async () => {
    const f = fixture(),
      engine = new CampaignEngine(f.s, async () => {}),
      input = load(f, 'haste', 3);
    await engine.characterCommand(f.dm, input.requestId, (state) => storeSpell(state, f.dm, input));
    await engine.characterCommand(f.dm, input.requestId, (state) => storeSpell(state, f.dm, input));
    expect(engine.state.characters[0].slots[2].remaining).toBe(4);
    expect(engine.state.characters[1].inventory[0].spellStoring!.spells).toHaveLength(1);
  });
});
