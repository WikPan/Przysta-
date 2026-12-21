import { progressionSchema } from '../src/shared/progression-schema';
import { hitDieHealing } from '../src/shared/feat-development';
import { effectiveFeatures } from '../src/shared/character-extras';
import { proficiency } from '../src/shared/characters';
import { storeSpell } from '../src/server/magic-items';
import { magicStoreSchema } from '../src/shared/magic-items';
import {
  darkvisionFeet,
  effectiveLanguages,
  magicalSaveAdvantage,
  advantageReason,
} from '../src/shared/character-extras';
import { abilityScore } from '../src/shared/character-extras';
import { carryingLoad, spendGear } from '../src/shared/equipment';
import { spellDC, weaponAbility } from '../src/shared/characters';
import {
  attackBonus,
  skillBonus,
  abilityBonus,
  saveBonus,
  spellAttack,
} from '../src/shared/characters';
import { effectiveSpeed } from '../src/shared/effects';
import { bonusTotal, weaponTags } from '../src/shared/character-extras';
import { creatureCatalog } from '../src/shared/creature-catalog';
import { creatureTemplateSchema } from '../src/shared/creature-template';
import { saveCharacter } from '../src/server/character-actions';
import { receiveDamage, spendMovement } from '../src/server/combat-rules';
import { syncEquipment } from '../src/shared/equipment';
import { armorClass } from '../src/shared/characters';
import { improvisedWeapon } from '../src/shared/equipment-actions';
import { syncEffectState } from '../src/server/effect-state';
import { damageAdjustment } from '../src/server/rules-runtime';
import { assembleItem, unpackItem, weaponDice } from '../src/shared/item-blueprint';
import { routePower } from '../src/shared/forge-powers';
import { writePowers, readPowers, newPower } from '../src/shared/forge-powers';
import { itemCatalog } from '../src/shared/item-catalog';
import { itemPowers, itemPools } from '../src/shared/magic-items';
import { useItem } from '../src/server/activities';
import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { campaignSchema } from '../src/shared/model';
import { blankCharacter, spellLibrary } from '../src/shared/characters';
import { inventoryItemSchema, featureSchema, type ItemRule } from '../src/shared/character-extras';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
import { sheetActionSchema, performDamage } from '../src/server/character-actions';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { actionDecision, decisionSchema, submitAction } from '../src/server/action-workflow';

function setup(options: Partial<ItemRule> = {}) {
  const s = createCampaign(),
    dm = s.identities[0],
    c = blankCharacter('lira', 'lira', 'Lin'),
    enemy = blankCharacter('kobold-1', 'dm', 'Cel');
  s.characters = [c, enemy];
  enemy.hp = { max: 100, current: 100, temp: 0 };
  s.scene.tokens = s.scene.tokens.filter((t) => [c.id, enemy.id].includes(t.id));
  Object.assign(s.scene.tokens[0], { x: 504, y: 504 });
  Object.assign(s.scene.tokens[1], { x: 552, y: 504 });
  c.weapons = [
    {
      id: 'knife',
      name: 'Sztylet',
      ability: 'str',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '4', bonus: 0, type: 'Kłute' },
      range: '5 stóp',
      tags: ['dagger'],
    },
  ];
  c.spells = [structuredClone(spellLibrary.find((x) => x.id === 'fire-bolt')!)];
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Żar',
      id: 'ember',
      location: 'equipment',
      quantity: 1,
      equipped: true,
      hitRules: [
        {
          id: randomUUID(),
          trigger: 'weapon',
          enabled: true,
          frequency: 'turn',
          effect: 'damage',
          type: 'fire',
          count: 1,
          sides: '6',
          bonus: 0,
          criticalOnly: false,
          attackTags: [],
          ownerTags: [],
          targetTags: [],
          ...options,
        },
      ],
    }),
  ];
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  const command = (data: object) =>
    combatCommand(
      s,
      dm,
      combatCommandSchema.parse({ requestId: randomUUID(), revision: s.combat.revision, ...data }),
      vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
      () => 4,
    );
  command({ kind: 'start', tokenIds: [c.id, enemy.id] });
  const a = s.combat.actors.find((x) => x.id === c.id)!;
  const hit = (natural = 15, spell = false, ammoId = '') => {
    a.action = true;
    a.attackAction = false;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: spell ? 'spell' : 'weapon',
      key: spell ? 'fire-bolt' : 'knife',
      ammoId,
      mode: 'normal',
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
    });
    submitAction(
      s,
      dm,
      input,
      () => natural,
      () => 4,
    );
    return s.chat.find((e) => e.id === input.requestId)!;
  };
  return { s, c, enemy, dm, a, hit, command };
}
it('charges first confirmed weapon hit only and resets at next turn', () => {
  const { s, c, enemy, a, hit } = setup();
  hit(1);
  expect(a.usedItemRules).toBeUndefined();
  expect(enemy.hp.current).toBe(100);
  hit();
  expect(enemy.hp.current).toBe(92);
  expect(
    campaignSchema.parse(JSON.parse(JSON.stringify(s))).combat.actors.find((x) => x.id === c.id)
      ?.usedItemRules,
  ).toHaveLength(1);
  hit();
  expect(enemy.hp.current).toBe(88);
  beginTurn(s, c.id);
  hit();
  expect(enemy.hp.current).toBe(80);
});
it('matches owner, target and weapon tags, doubles only dice and respects fire resistance', () => {
  const { c, enemy, hit } = setup({
    attackTags: ['dagger', 'melee'],
    targetTags: ['undead'],
    ownerTags: ['humanoid'],
    criticalOnly: true,
    bonus: 2,
  });
  enemy.features = [
    featureSchema.parse({
      id: 'fire',
      name: 'Ochrona',
      enabled: true,
      description: '',
      damageResistances: ['fire'],
    }),
  ];
  hit(20);
  expect(enemy.hp.current).toBe(92);
  enemy.creatureType = 'undead';
  hit();
  expect(enemy.hp.current).toBe(88);
  c.inventory[0].equipped = false;
  hit(20);
  expect(enemy.hp.current).toBe(80);
  c.inventory[0].equipped = true;
  hit(20);
  expect(enemy.hp.current).toBe(67);
});
it('triggers spell attack rules separately and temporary HP do not stack', () => {
  const { c, hit } = setup({
    trigger: 'spell',
    attackTags: ['school-evocation', 'fire'],
    effect: 'temp',
    frequency: 'always',
  });
  hit();
  expect(c.hp.temp).toBe(0);
  hit(15, true);
  expect(c.hp.temp).toBe(4);
  hit(15, true);
  expect(c.hp.temp).toBe(4);
});
it('manual damage preview and skipped hit do not consume the effect', () => {
  const { s, c, a, hit, dm, command, enemy } = setup();
  s.settings.autoResolve = false;
  const entry = hit();
  performDamage(s, dm, { characterId: c.id, entryId: entry.id, requestId: randomUUID() }, () => 4);
  expect(a.usedItemRules).toBeUndefined();
  command({ kind: 'apply', id: entry.id, targetId: enemy.id, accept: false });
  expect(a.usedItemRules).toBeUndefined();
});
function forged() {
  const ctx = setup();
  const { c, s, enemy, dm, a } = ctx;
  c.spells = [];
  const item = c.inventory[0];
  item.id = 'knife';
  item.forge = { attack: 12, restore: 1, slot: false, onKill: false };
  item.grantedSpell = 'fire-bolt';
  item.charges = { remaining: 1, max: 2, recharge: 'short', recovery: '', destroyOnEmpty: false };
  item.chargeCasting = { baseCost: 1, upcast: false };
  const cast = (itemSlot = false) => {
    a.action = true;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: item.grantedSpell,
      mode: 'normal',
      slotSource: 'item',
      itemId: item.id,
      itemSlot,
      slotLevel: item.grantedSpell === 'fire-bolt' ? 0 : 1,
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
    });
    submitAction(
      s,
      dm,
      input,
      () => 9,
      () => 4,
    );
    return s.chat.find((e) => e.id === input.requestId);
  };
  return { ...ctx, cast, item };
}
it('casts a weapon cantrip with fixed attack, consumes a charge, restores only one on rest', () => {
  const { s, c, dm, cast, item } = forged();
  expect(cast()?.roll?.bonus).toBe(12);
  expect(item.charges?.remaining).toBe(0);
  expect(() => cast()).toThrow(/ładunków/);
  s.combat.active = false;
  manageCharacter(
    s,
    dm,
    manageSchema.parse({ kind: 'rest', characterId: c.id, requestId: randomUUID(), rest: 'short' }),
    () => 1,
  );
  expect(item.charges?.remaining).toBe(1);
  item.equipped = false;
  expect(() => cast()).toThrow(/Wyposaż/);
});
it('uses a matching slot only when the item permits it', () => {
  const { c, item, cast } = forged();
  item.grantedSpell = 'guiding-bolt';
  c.slots[0] = { max: 1, remaining: 1 };
  expect(() => cast(true)).toThrow(/slot/);
  item.forge!.slot = true;
  cast(true);
  expect(c.slots[0].remaining).toBe(0);
  expect(item.charges?.remaining).toBe(1);
});
it('restores a charge on a lethal blow with this weapon only', () => {
  const { s, item, enemy, hit } = forged();
  item.forge!.onKill = true;
  item.charges!.recharge = 'none';
  s.scene.tokens.find((t) => t.id === enemy.id)!.kind = 'creature';
  hit();
  expect(item.charges?.remaining).toBe(1);
  enemy.hp.current = 1;
  hit();
  expect(enemy.lifeState).toBe('dead');
  expect(item.charges?.remaining).toBe(2);
});

it.each([true, false])(
  'Lay on Hands spends selected HP, shared=%s, without duplicate rest recovery',
  (shared) => {
    const { c, s, item, dm, a, cast } = forged();
    Object.assign(
      item,
      writePowers([
        { ...newPower('fire-bolt'), max: 8, restore: 2, event: 'short' },
        { ...newPower('lay-on-hands'), shared, event: 'long' },
      ]),
    );
    c.hp = { max: 50, current: 12, temp: 0 };
    const heal = (healingPoints: number) => {
      a.action = true;
      submitAction(
        s,
        dm,
        sheetActionSchema.parse({
          requestId: randomUUID(),
          characterId: c.id,
          kind: 'spell',
          key: 'lay-on-hands',
          mode: 'normal',
          slotSource: 'item',
          itemId: item.id,
          healingPoints,
          targeted: true,
          targetIds: [c.id],
          combatRevision: s.combat.revision,
        }),
        () => 10,
        () => 3,
      );
    };
    heal(3);
    expect(c.hp.current).toBe(15);
    expect(item.charges!.remaining).toBe(shared ? 5 : 8);
    expect(() => heal(6)).toThrow(/pula/);
    cast();
    expect(itemPowers(item).map((i) => i.charges?.remaining)).toEqual(shared ? [4, 4] : [7, 2]);
    s.combat.active = false;
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        kind: 'rest',
        characterId: c.id,
        requestId: randomUUID(),
        rest: 'short',
      }),
      () => 1,
    );
    expect(itemPowers(item).map((i) => i.charges?.remaining)).toEqual(shared ? [6, 6] : [8, 2]);
    expect(itemPools(item)).toHaveLength(shared ? 1 : 2);
    expect(readPowers(inventoryItemSchema.parse(JSON.parse(JSON.stringify(item))))[1].shared).toBe(
      shared,
    );
  },
);
it('secondary spell spends only its private pool and retains independent attack bonus', () => {
  const { s, c, dm, item } = forged();
  Object.assign(
    item,
    writePowers([
      newPower('lay-on-hands'),
      { ...newPower('fire-bolt'), mode: 'fixed', attack: 11 },
    ]),
  );
  const input = sheetActionSchema.parse({
    requestId: randomUUID(),
    characterId: c.id,
    kind: 'spell',
    key: 'fire-bolt',
    mode: 'normal',
    slotSource: 'item',
    itemId: item.id,
    targeted: true,
    targetIds: ['kobold-1'],
    combatRevision: s.combat.revision,
  });
  submitAction(
    s,
    dm,
    input,
    () => 9,
    () => 4,
  );
  expect(s.chat.find((e) => e.id === input.requestId)?.roll?.bonus).toBe(11);
  expect(item.charges!.remaining).toBe(5);
  expect(item.extraPowers![0].pool!.remaining).toBe(0);
});
it('catalog preserves wand recharge dice, attunement, risk and upcasting; classifies consumables and weapons', () => {
  for (const { item, weapon } of itemCatalog) {
    expect(inventoryItemSchema.parse(item).tags?.length).toBeGreaterThan(0);
    if (weapon?.heavy) expect(weapon.tags).toEqual(expect.arrayContaining(['two-handed', 'heavy']));
    if (item.consumable) expect(item.tags).toContain('single-use');
    if (item.grantedSpell) {
      const copy = inventoryItemSchema.parse({ ...item, ...writePowers(readPowers(item)) });
      expect(copy.charges).toEqual(item.charges);
      expect(copy.chargeCasting).toEqual(item.chargeCasting);
      expect(copy.requiresAttunement).toBe(item.requiresAttunement);
    }
  }
});
it('one-use healing potions consume one unit at a time and stop at zero', () => {
  const { s, c } = setup();
  s.combat.active = false;
  const potion = structuredClone(itemCatalog.find((x) => x.item.id === 'healing')!.item);
  potion.quantity = 2;
  c.inventory.push(potion);
  c.hp = { current: 2, max: 30, temp: 0 };
  useItem(s, c, potion.id, () => 2);
  expect(potion.quantity).toBe(1);
  expect(c.hp.current).toBe(8);
  useItem(s, c, potion.id, () => 2);
  expect(() => useItem(s, c, potion.id, () => 2)).toThrow();
  expect(potion.quantity).toBe(0);
  expect(c.hp.current).toBe(14);
});

it('locks an item spell to the selected circle for one charge or matching spell slot', () => {
  const { s, c, dm, item, a } = forged();
  Object.assign(item, writePowers([{ ...newPower('guiding-bolt'), castLevel: 4, slot: true }]));
  c.slots[3] = { max: 1, remaining: 1 };
  const attempt = (slotLevel: number, itemSlot: boolean) => {
    a.action = true;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: 'guiding-bolt',
      mode: 'normal',
      slotSource: 'item',
      itemId: item.id,
      targeted: true,
      targetIds: ['kobold-1'],
      combatRevision: s.combat.revision,
      slotLevel,
      itemSlot,
    });
    submitAction(
      s,
      dm,
      input,
      () => 16,
      () => 2,
    );
  };
  expect(() => attempt(1, false)).toThrow();
  expect(() => attempt(1, true)).toThrow();
  attempt(4, false);
  expect(item.charges!.remaining).toBe(0);
  expect(c.slots[3].remaining).toBe(1);
  attempt(4, true);
  expect(c.slots[3].remaining).toBe(0);
});

it('groups two secondary powers, detaches and promotes a new pool owner', () => {
  const { item } = forged();
  const list = [newPower('fire-bolt'), newPower('lay-on-hands'), newPower('guiding-bolt')];
  const paired = routePower(list, 2, 1);
  Object.assign(item, writePowers(paired));
  const saved = inventoryItemSchema.parse(item);
  const views = itemPowers(saved);
  views[2].charges!.remaining -= 2;
  expect(views[1].charges!.remaining).toBe(3);
  expect(views[0].charges!.remaining).toBe(1);
  expect(itemPools(saved)).toHaveLength(2);
  expect(readPowers(saved)[2].parent).toBe(1);
  expect(routePower(paired, 1, 'remove')[1]).toMatchObject({
    key: 'guiding-bolt',
    shared: false,
    max: 5,
  });
  expect(routePower(paired, 2, 'own')[2].shared).toBe(false);
});
it('rolls every damage group and reflects only damage taken after resistance', () => {
  const { c, enemy, hit } = setup();
  c.inventory = [];
  c.hp = { max: 60, current: 60, temp: 0 };
  c.weapons[0].extraDamage = { count: 1, sides: '4', type: 'fire', bonus: 0 };
  c.weapons[0].additionalDamage = ['cold', 'force', 'fire', 'acid'].map((type) => ({
    count: 1,
    sides: '4',
    type,
    bonus: 0,
  }));
  enemy.inventory = [
    inventoryItemSchema.parse({
      name: 'Lustro',
      id: 'mirror',
      location: 'equipment',
      quantity: 1,
      equipped: true,
      reflectPercent: 50,
      features: [
        featureSchema.parse({
          id: 'fire',
          name: 'Fire',
          description: '',
          enabled: true,
          damageResistances: ['fire'],
        }),
      ],
    }),
  ];
  hit();
  expect(enemy.hp.current).toBe(80);
  expect(c.hp.current).toBe(50);
  enemy.inventory[0].equipped = false;
  hit();
  expect(enemy.hp.current).toBe(56);
  expect(c.hp.current).toBe(50);
});
it('all catalog entries round trip through the block model without losing mechanical data', () => {
  for (const { item, weapon } of itemCatalog) {
    const built = assembleItem(item, weapon, unpackItem(item, weapon));
    expect(inventoryItemSchema.parse(built.item)).toEqual(inventoryItemSchema.parse(item));
    if (weapon) expect(weaponDice(built.weapon!)).toEqual(weaponDice(weapon));
  }
});

it('fires the last +2 arrow, changes the base damage and saves against poison', () => {
  const { c, enemy, s, hit } = setup();
  Object.assign(c.weapons[0], { ammunition: 'arrows', ranged: true, range: '80/320' });
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Jad',
      id: 'venom',
      category: 'ammunition',
      location: 'backpack',
      quantity: 1,
      ammo: { kind: 'arrows', magical: true, attackBonus: 2, damageType: 'fire' },
      impact: { condition: 'poisoned', ability: 'con', dc: 30, rounds: 2, repeat: true },
    }),
  ];
  hit(18, false, 'venom');
  expect(c.inventory[0].quantity).toBe(0);
  expect(enemy.hp.current).toBe(94);
  expect(s.combat.effects.find((e) => e.actorId === enemy.id)).toMatchObject({
    condition: 'poisoned',
    saveAbility: 'con',
    dc: 30,
  });
  expect(s.chat.some((e) => e.action?.parts[0]?.type === 'fire')).toBe(true);
  campaignSchema.parse(s);
});
it('adamantine turns a critical into a hit, burning triggers at start, immunity blocks poison', () => {
  const { c, enemy, s, hit } = setup();
  enemy.inventory = [
    inventoryItemSchema.parse({
      id: 'plate',
      name: 'Płyta',
      quantity: 1,
      equipped: true,
      location: 'equipment',
      features: [
        featureSchema.parse({
          id: 'test',
          name: 'Adamant',
          description: '',
          enabled: true,
          criticalProtection: true,
          immuneConditions: ['poisoned'],
        }),
      ],
    }),
  ];
  c.inventory = [
    inventoryItemSchema.parse({
      id: 'knife',
      name: 'Nóż',
      quantity: 1,
      equipped: true,
      location: 'equipment',
      impact: { condition: 'burning', ability: 'none', dc: 10, rounds: 3, repeat: false },
    }),
  ];
  hit(20);
  expect(enemy.hp.current).toBe(96);
  beginTurn(s, enemy.id);
  expect(enemy.hp.current).toBeLessThan(96);
  beginTurn(s, c.id);
  c.inventory[0].impact!.condition = 'poisoned';
  hit(18);
  expect(s.combat.effects.some((e) => e.condition === 'poisoned')).toBe(false);
});

it('drinks a single-use resistance potion and removes protection on expiration', () => {
  const { s, c } = setup();
  const potion = structuredClone(
    itemCatalog.find((x) => x.item.id === 'potion-resistance-fire')!.item,
  );
  c.inventory = [potion];
  useItem(s, c, potion.id, () => 1);
  syncEffectState(s);
  expect(potion.quantity).toBe(0);
  expect(damageAdjustment(c, 12, 'fire', true).amount).toBe(6);
  s.combat.round += 600;
  beginTurn(s, c.id);
  syncEffectState(s);
  expect(damageAdjustment(c, 12, 'fire', true).amount).toBe(12);
});

it('equips plate +2, applies its resistance, and removes both bonuses on unequip', () => {
  const { c } = setup();
  const plate = structuredClone(itemCatalog.find((x) => x.item.id === 'plate')!.item);
  Object.assign(plate, {
    equipped: true,
    location: 'equipment',
    slot: 'body',
    bonuses: [
      { id: 'armor-enchantment', target: 'ac', value: 2, label: 'KP', enabled: true, note: '' },
    ],
    features: [
      featureSchema.parse({
        name: 'Lód',
        id: 'cold',
        description: '',
        enabled: true,
        damageResistances: ['cold'],
      }),
    ],
  });
  c.inventory = [plate];
  syncEquipment(c);
  expect(armorClass(c)).toBe(20);
  expect(damageAdjustment(c, 11, 'cold', true).amount).toBe(5);
  const previous = structuredClone(c);
  plate.equipped = false;
  syncEquipment(c, previous);
  expect(armorClass(c)).toBe(10);
  expect(damageAdjustment(c, 11, 'cold', true).amount).toBe(11);
});
it('uses the crafted dice and enhancement when throwing a tagged weapon', () => {
  const { c } = setup();
  c.inventory = [
    inventoryItemSchema.parse({
      name: 'Nóż',
      id: 'knife',
      location: 'equipment',
      equipped: true,
      quantity: 1,
      tags: ['thrown'],
    }),
  ];
  c.weapons[0].attackBonus = 3;
  c.weapons[0].extraDamage = { count: 2, sides: '6', type: 'fire', bonus: 0 };
  expect(improvisedWeapon(c, 'knife')).toMatchObject({
    attackBonus: 3,
    range: '20/60 stóp',
    extraDamage: { count: 2, sides: '6', type: 'fire' },
  });
});

function relicTest() {
  const ctx = setup();
  const { c, s, dm } = ctx;
  const item = structuredClone(itemCatalog.find((x) => x.item.id === 'winter-fang')!.item);
  item.location = 'equipment';
  item.attuned = true;
  item.equipped = true;
  c.inventory = [item];
  const activate = (kind: string, targetId = item.id, person = dm) =>
    manageCharacter(
      s,
      person,
      manageSchema.parse({
        kind,
        requestId: randomUUID(),
        targetId,
        characterId: c.id,
        minutes: 1,
      }),
      () => 3,
    );
  return { ...ctx, item, activate };
}
it('binds a cursed amulet until the DM cleanses it', () => {
  const { s, c, dm, item, activate } = relicTest();
  expect(damageAdjustment(c, 7, 'fire', true).amount).toBe(14);
  expect(damageAdjustment(c, 7, 'cold', true).amount).toBe(3);
  expect(() => saveCharacter(s, dm, { ...c, inventory: [] })).toThrow(/klątwa/);
  expect(() => activate('breakCurse', item.id, { ...dm, role: 'player', id: c.ownerId })).toThrow();
  activate('breakCurse');
  expect(damageAdjustment(c, 7, 'fire', true).amount).toBe(7);
  saveCharacter(s, dm, { ...c, inventory: [] });
});
it('uses a bonus action to transform without druid levels and restores the original on damage', () => {
  const { s, c, a, item, activate } = relicTest();
  const before = structuredClone(c.weapons);
  activate('transformation');
  expect(a.bonus).toBe(false);
  expect(a.action).toBe(true);
  expect(item.transformation?.remaining).toBe(0);
  expect(c.wildShape?.formId).toBe('brown-bear');
  expect(campaignSchema.parse(s).characters[0].wildShape?.itemSource).toBe(item.id);
  receiveDamage(s, c, c.wildShape!.hp, () => 10);
  expect(c.wildShape).toBeNull();
  expect(c.weapons).toEqual(before);
  expect(() => activate('transformation')).toThrow();
});
it('places a controlled ally in initiative, persists it and expires it with campaign time', () => {
  const { s, c, a, item, activate } = relicTest();
  const id = activate('calling')!;
  expect(a.action).toBe(false);
  expect(s.combat.actors[1].id).toBe(id);
  expect(s.scene.tokens.find((t) => t.id === id)?.ownerId).toBe(c.ownerId);
  const saved = campaignSchema.parse(s);
  expect(saved.characters.find((t) => t.id === id)?.summon).toMatchObject({
    parentId: c.id,
    itemSource: item.id,
    remainingRounds: 10,
  });
  expect(() => activate('calling')).toThrow();
  s.combat.active = false;
  activate('time');
  expect(s.characters.some((t) => t.id === id)).toBe(false);
  expect(s.scene.tokens.some((t) => t.id === id)).toBe(false);
  expect(s.combat.actors.some((t) => t.id === id)).toBe(false);
  activate('rest');
  expect(item.calling?.remaining).toBe(1);
});

it('expires form and summoned token after ten complete rounds and keeps the owner next', () => {
  const { s, c, activate, command } = relicTest();
  const id = activate('calling');
  activate('transformation');
  for (let i = 0; i < 30; i++) command({ kind: 'next' });
  expect(s.combat.round).toBe(11);
  expect(s.combat.currentId).toBe(c.id);
  expect(c.wildShape).toBeNull();
  expect(s.scene.tokens.some((t) => t.id === id)).toBe(false);
  expect(s.combat.actors).toHaveLength(2);
  campaignSchema.parse(s);
});

it('cleansing cursed plate keeps resistance but removes both vulnerabilities on that copy', () => {
  const { c, activate } = relicTest();
  const base = itemCatalog.find((e) => e.item.id === 'vulnerability-slashing')!.item;
  const plate = structuredClone(base);
  Object.assign(plate, { location: 'equipment', equipped: true, attuned: true });
  c.inventory = [plate];
  const damage = () =>
    ['slashing', 'piercing', 'bludgeoning'].map((t) => damageAdjustment(c, 9, t, true).amount);
  expect(damage()).toEqual([4, 18, 18]);
  activate('breakCurse', plate.id);
  expect(damage()).toEqual([4, 9, 9]);
  expect(base.curse).toBeDefined();
});
it('can dismiss a summoned companion without getting the charge back', () => {
  const { s, c, activate, item } = relicTest();
  const id = activate('calling')!;
  activate('dismiss', id);
  expect(s.characters.some((p) => p.summon?.parentId === c.id)).toBe(false);
  expect(item.calling?.remaining).toBe(0);
});

it('Remove Curse spends a spell slot and releases only the chosen item, which stays cursed', () => {
  const { s, c, dm, item } = relicTest();
  c.spells = [structuredClone(spellLibrary.find((t) => t.id === 'remove-curse')!)];
  c.slots[2] = { max: 2, remaining: 2 };
  const extra = structuredClone(item);
  extra.id = 'second';
  c.inventory.push(extra);
  const cast = (curseItemId?: string) =>
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        kind: 'spell',
        characterId: c.id,
        requestId: randomUUID(),
        targeted: true,
        targetIds: [c.id],
        slotLevel: 3,
        key: 'remove-curse',
        mode: 'normal',
        curseItemId,
        combatRevision: s.combat.revision,
      }),
      () => 12,
      () => 3,
    );
  expect(() => cast()).toThrow(/Wybierz jeden/);
  expect(c.slots[2].remaining).toBe(2);
  cast(item.id);
  expect(c.slots[2].remaining).toBe(1);
  expect(item.curse).toBeDefined();
  expect(item).toMatchObject({ attuned: false, equipped: false, location: 'backpack' });
  expect(extra.attuned).toBe(true);
});

it('summons a saved creature snapshot with its own attacks and resistances', () => {
  const { item, activate, s } = relicTest();
  const template = creatureTemplateSchema.parse({
    ...creatureCatalog[0].data,
    name: 'Strażnik',
    resistances: ['fire'],
  });
  item.calling!.template = template;
  item.calling!.form = 'other';
  const id = activate('calling');
  const pet = s.characters.find((p) => p.id === id)!;
  expect(pet.name).toBe('Strażnik');
  expect(pet.weapons).toEqual(template.weapons);
  expect(pet.weapons).not.toBe(template.weapons);
  expect(damageAdjustment(pet, 10, 'fire', true).amount).toBe(5);
  campaignSchema.parse(s);
});

function wornTemplate(id: string) {
  const item = structuredClone(itemCatalog.find((x) => x.item.id === id)!.item);
  item.location = 'equipment';
  item.equipped = item.attuned = true;
  return item;
}
it('requires both an empty shield hand and no armour for defence bracers', () => {
  const { c } = setup();
  c.inventory = [wornTemplate('bracers-defense')];
  expect(armorClass(c)).toBe(12);
  c.armor.shield = 2;
  expect(bonusTotal(c, 'ac')).toBe(0);
  c.armor.shield = 0;
  c.inventory.push(wornTemplate('plate'));
  expect(bonusTotal(c, 'ac')).toBe(0);
});
it('grants bow training once and damage only for ranged bow attacks', () => {
  const { c } = setup();
  c.inventory = [wornTemplate('bracers-archery')];
  const w = c.weapons[0];
  Object.assign(w, { baseType: 'shortbow', ranged: true, proficient: false });
  expect(attackBonus(c, w)).toBe(2);
  w.proficient = true;
  expect(attackBonus(c, w)).toBe(2);
  expect(bonusTotal(c, 'damage', weaponTags(w))).toBe(2);
  Object.assign(w, { baseType: 'light-crossbow', proficient: false });
  expect(attackBonus(c, w)).toBe(0);
  expect(bonusTotal(c, 'damage', weaponTags(w))).toBe(0);
});
it('includes the luckstone in skill checks, raw checks and saves only when attuned', () => {
  const { c } = setup();
  c.inventory = [wornTemplate('luckstone')];
  expect(skillBonus(c, 'athletics')).toBe(1);
  expect(abilityBonus(c, 'dex')).toBe(1);
  expect(saveBonus(c, 'con')).toBe(1);
  expect(spellAttack(c)).toBe(2);
  c.inventory[0].attuned = false;
  expect(abilityBonus(c, 'dex')).toBe(0);
});
it('preserves faster walking speeds and multiplies jumps', () => {
  const { c, s } = setup();
  c.inventory = [wornTemplate('boots-striding')];
  c.speed = 20;
  expect(effectiveSpeed(c, s.combat)).toBe(30);
  c.speed = 40;
  expect(effectiveSpeed(c, s.combat)).toBe(40);
  expect(bonusTotal(c, 'jumpMultiplier')).toBe(3);
});
it('applies the war mage wand only to spell attacks', () => {
  const { c, hit } = setup();
  c.inventory = [wornTemplate('war-mage-plus-2')];
  expect(spellAttack(c)).toBe(4);
  expect(hit(15, true).action?.ignoreHalfCover).toBe(true);
});

it.each([
  [2, 0],
  [5, 5],
])('resolves DM approved spell cover +%i as +%i with the wand', (cover, expected) => {
  const { s, c, dm, enemy } = setup();
  s.settings.actionApproval = true;
  c.inventory = [wornTemplate('war-mage-plus-1')];
  const requestId = randomUUID();
  const input = sheetActionSchema.parse({
    requestId,
    characterId: c.id,
    kind: 'spell',
    key: 'fire-bolt',
    mode: 'normal',
    targeted: true,
    targetIds: [enemy.id],
    combatRevision: s.combat.revision,
  });
  submitAction(
    s,
    s.identities.find((i) => i.id === c.ownerId)!,
    input,
    () => 15,
    () => 4,
  );
  actionDecision(
    s,
    dm,
    decisionSchema.parse({
      requestId: randomUUID(),
      id: s.proposals[0].id,
      kind: 'approve',
      cover,
    }),
    () => 15,
    () => 4,
  );
  expect(s.chat.find((e) => e.id === requestId)?.action?.coverBonus).toBe(expected);
});

it('charges the actual distance of a standing jump and stops at triple range', () => {
  const { s, c, a } = setup();
  s.scene.tokens = s.scene.tokens.filter((t) => t.id === c.id);
  c.jumpMode = { standing: true };
  const jump = (squares: number) =>
    spendMovement(s, c.id, { x: 504, y: 504 }, { x: 504 + squares * s.scene.grid.size, y: 504 });
  expect(() => jump(3)).toThrow('maksymalnie 5 stóp');
  c.inventory = [wornTemplate('boots-striding')];
  expect(() => jump(4)).toThrow('maksymalnie 15 stóp');
  jump(3);
  expect(a.moved).toBe(15);
});

it('uses equipped skill and save proficiency without stacking or replacing expertise', () => {
  const { c } = setup();
  const gear = wornTemplate('bracers-defense');
  gear.bonuses = ['skillTraining:stealth', 'saveTraining:wis'].map((target) => ({
    ...gear.bonuses[0],
    target,
    requiresTags: ['no-shield'],
    value: 1,
  }));
  c.inventory = [inventoryItemSchema.parse(gear)];
  expect(skillBonus(c, 'stealth')).toBe(2);
  expect(skillBonus(c, 'athletics')).toBe(0);
  expect(saveBonus(c, 'wis')).toBe(2);
  expect(saveBonus(c, 'dex')).toBe(0);
  c.armor.shield = 2;
  expect(skillBonus(c, 'stealth')).toBe(0);
  c.armor.shield = 0;
  c.skillRanks.stealth = 2;
  c.saveProficiencies.push('wis');
  expect(skillBonus(c, 'stealth')).toBe(4);
  expect(saveBonus(c, 'wis')).toBe(2);
});
it('rolls only the requested situational check and cancels opposing disadvantage', () => {
  const { c, s, dm } = setup();
  const boots = wornTemplate('boots-elvenkind'),
    gloves = wornTemplate('gloves-swimming');
  c.inventory = [boots, gloves];
  function roll(key: string, id?: string, mode = 'normal') {
    const requestId = randomUUID();
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId,
        characterId: c.id,
        kind: 'skill',
        key,
        mode,
        checkBonusId: id,
      }),
      () => 12,
      () => 4,
    );
    return s.chat.find((e) => e.id === requestId)!.roll!;
  }
  const edge = boots.bonuses[0].id;
  expect(roll('stealth').dice).toHaveLength(1);
  expect(roll('stealth', edge).dice).toHaveLength(2);
  expect(roll('stealth', edge, 'disadvantage').mode).toBe('normal');
  expect(roll('athletics').result).toBe(12);
  expect(roll('athletics', gloves.bonuses[0].id).result).toBe(17);
  expect(() => roll('athletics', edge)).toThrow('efekt');
  boots.equipped = false;
  expect(() => roll('stealth', edge)).toThrow('efekt');
});

it('sets strength without lowering a higher score and applies it to attacks, load and skills', () => {
  const { c, hit, enemy } = setup();
  const gloves = wornTemplate('ogre-power');
  c.inventory = [gloves];
  expect(c.abilities.str).toBe(10);
  expect(attackBonus(c, c.weapons[0])).toBe(6);
  expect(carryingLoad(c).capacity).toBe(285);
  expect(skillBonus(c, 'athletics')).toBe(4);
  expect(saveBonus(c, 'str')).toBe(4);
  hit();
  expect(enemy.hp.current).toBe(92);
  c.abilities.str = 22;
  expect(abilityScore(c, 'str')).toBe(22);
  c.abilities.str = 10;
  c.abilities.dex = 14;
  c.weapons[0].ability = 'finesse';
  expect(weaponAbility(c, c.weapons[0])).toBe('str');
  gloves.attuned = false;
  expect(weaponAbility(c, c.weapons[0])).toBe('dex');
  expect(abilityScore(c, 'str')).toBe(10);
});
it('applies capped increases after floors regardless of equipment order', () => {
  const { c } = setup();
  const belt = wornTemplate('dwarvenkind');
  belt.bonuses[0].target = 'scoreAdd:str';
  c.inventory = [belt];
  expect(abilityScore(c, 'str')).toBe(12);
  c.inventory.push(wornTemplate('ogre-power'));
  expect(abilityScore(c, 'str')).toBe(20);
  c.inventory.reverse();
  expect(abilityScore(c, 'str')).toBe(20);
  belt.bonuses[0].scoreCap = 24;
  expect(abilityScore(c, 'str')).toBe(21);
  belt.bonuses[0].scoreCap = 20;
  c.abilities.str = 25;
  expect(abilityScore(c, 'str')).toBe(25);
  expect(abilityScore(c, 'con')).toBe(10);
});
it('updates HP once for each change of effective Constitution and preserves damage', () => {
  const { s, c, dm } = setup();
  c.level = 5;
  c.hp = { max: 40, current: 33, temp: 4 };
  const next = structuredClone(c);
  next.inventory = [wornTemplate('amulet-health')];
  saveCharacter(s, dm, next);
  expect(s.characters[0].hp).toEqual({ max: 60, current: 53, temp: 4 });
  saveCharacter(s, dm, structuredClone(s.characters[0]));
  expect(s.characters[0].hp.max).toBe(60);
  const removed = structuredClone(s.characters[0]);
  removed.inventory = [];
  saveCharacter(s, dm, removed);
  expect(s.characters[0].hp).toEqual({ max: 40, current: 33, temp: 4 });
});
it('uses item intelligence on spells and checks, dexterity on AC and initiative', () => {
  const { c } = setup();
  c.spellAbility = 'int';
  c.inventory = [wornTemplate('intellect')];
  expect(spellDC(c)).toBe(14);
  expect(spellAttack(c)).toBe(6);
  expect(skillBonus(c, 'arcana')).toBe(4);
  c.inventory[0].bonuses[0].target = 'scoreFloor:dex';
  expect(armorClass(c)).toBe(14);
  expect(abilityBonus(c, 'dex')).toBe(4);
  expect(spellDC(c)).toBe(10);
});

it('reverts the HP change on destruction and does not revive an unconscious owner', () => {
  const { c } = setup();
  const previous = structuredClone(c);
  c.hp = { max: 10, current: 0, temp: 0 };
  c.inventory = [wornTemplate('amulet-health')];
  syncEquipment(c, previous);
  expect(c.hp).toEqual({ max: 14, current: 0, temp: 0 });
  spendGear(c, c.inventory[0], true);
  expect(c.hp).toEqual({ max: 10, current: 0, temp: 0 });
});
it('uses the strongest giant belt, and skips stowed and inactive items', () => {
  const { c } = setup();
  c.inventory = [wornTemplate('giant-storm'), wornTemplate('ogre-power')];
  expect(abilityScore(c, 'str')).toBe(29);
  c.inventory[0].stowedAt = 'belt';
  expect(abilityScore(c, 'str')).toBe(19);
  c.inventory[1].equipped = false;
  expect(abilityScore(c, 'str')).toBe(10);
});

it('grants belt traits to non-dwarves only while worn', () => {
  const { c } = setup();
  const belt = wornTemplate('dwarvenkind');
  c.inventory = [belt];
  expect(abilityScore(c, 'con')).toBe(12);
  expect(effectiveLanguages(c)).toContain('Dwarvish');
  expect(c.languages).not.toContain('Dwarvish');
  expect(darkvisionFeet(c)).toBe(60);
  expect(damageAdjustment(c, 11, 'poison').amount).toBe(5);
  expect(magicalSaveAdvantage(c, 'con', false, ['poison'])).toBeTruthy();
  expect(advantageReason(c, 'poisoned')).toBeTruthy();
  c.ancestry = 'Krasnolud';
  expect(abilityScore(c, 'con')).toBe(12);
  expect(darkvisionFeet(c)).toBe(60);
  expect(effectiveLanguages(c)).not.toContain('Dwarvish');
  expect(damageAdjustment(c, 11, 'poison').amount).toBe(11);
  c.ancestry = 'Human';
  belt.equipped = false;
  expect(effectiveLanguages(c)).not.toContain('Dwarvish');
  expect(darkvisionFeet(c)).toBe(0);
});
it('uses the maximum minimum, then extends natural and granted vision', () => {
  const { c } = setup();
  const goggles = wornTemplate('night-goggles');
  c.inventory = [goggles];
  expect(darkvisionFeet(c)).toBe(60);
  c.ancestry = 'Elf';
  expect(darkvisionFeet(c)).toBe(120);
  c.ancestry = 'Drow';
  expect(darkvisionFeet(c)).toBe(180);
  c.ancestry = 'Human';
  c.inventory.push(wornTemplate('robe-eyes'), wornTemplate('dwarvenkind'));
  expect(darkvisionFeet(c)).toBe(180);
  goggles.features[0].darkvision!.feet = 35;
  expect(darkvisionFeet(c)).toBe(155);
});
it('grows a beard at dawn on 50 but not 51 and respects capability and attunement', () => {
  const { c, s, dm } = setup();
  const belt = wornTemplate('dwarvenkind');
  belt.equipped = false;
  belt.location = 'backpack';
  c.inventory = [belt];
  const dawn = (roll: number) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({ kind: 'dawn', requestId: randomUUID() }),
      () => roll,
    );
  dawn(51);
  expect(c.beard).toBeUndefined();
  dawn(50);
  expect(c.beard).toBe('full');
  dawn(1);
  expect(c.beard).toBe('thick');
  c.beard = 'unable';
  dawn(1);
  expect(c.beard).toBe('unable');
  c.beard = 'none';
  belt.attuned = false;
  dawn(1);
  expect(c.beard).toBe('none');
  expect(s.chat.filter((e) => e.roll?.formula === '1d100')).toHaveLength(3);
  expect(campaignSchema.safeParse(s).success).toBe(true);
});

for (const [id, key] of [
  ['agility', 'dex'],
  ['fortitude', 'con'],
  ['insight', 'wis'],
  ['intellect', 'int'],
  ['leadership', 'cha'],
  ['strength', 'str'],
] as const)
  it('caps Ioun ' + id + ' without altering the base score and removes it when stowed', () => {
    const { c } = setup();
    c.abilities[key] = 19;
    const stone = wornTemplate('ioun-' + id);
    c.inventory = [stone];
    expect(abilityScore(c, key)).toBe(20);
    expect(c.abilities[key]).toBe(19);
    c.abilities[key] = 22;
    expect(abilityScore(c, key)).toBe(22);
    c.abilities[key] = 15;
    stone.attuned = false;
    expect(abilityScore(c, key)).toBe(15);
    stone.attuned = true;
    stone.location = 'backpack';
    expect(abilityScore(c, key)).toBe(15);
    stone.location = 'equipment';
    expect(abilityScore(c, key)).toBe(17);
    const rebuilt = assembleItem(stone, undefined, unpackItem(stone)).item;
    expect(rebuilt.bonuses).toEqual(stone.bonuses);
  });
it('applies Ioun Mastery to expertise, trained saves and both attack types, not raw ability checks', () => {
  const { c } = setup();
  c.skillRanks.arcana = 2;
  c.saveProficiencies = ['int'];
  const before = [
    proficiency(c),
    skillBonus(c, 'arcana'),
    saveBonus(c, 'int'),
    saveBonus(c, 'wis'),
    attackBonus(c, c.weapons[0]),
    spellAttack(c),
    spellDC(c),
    abilityBonus(c, 'str'),
  ];
  c.inventory = [wornTemplate('ioun-mastery')];
  expect([
    proficiency(c),
    skillBonus(c, 'arcana'),
    saveBonus(c, 'int'),
    saveBonus(c, 'wis'),
    attackBonus(c, c.weapons[0]),
    spellAttack(c),
    spellDC(c),
    abilityBonus(c, 'str'),
  ]).toEqual(before.map((n, i) => n + [1, 2, 1, 0, 1, 1, 1, 0][i]));
  c.inventory[0].equipped = false;
  expect(proficiency(c)).toBe(before[0]);
});
it('removes Ioun protection when attunement ends', () => {
  const { c } = setup();
  const base = armorClass(c);
  c.inventory = [wornTemplate('ioun-protection')];
  expect(armorClass(c)).toBe(base + 1);
  c.inventory[0].attuned = false;
  expect(armorClass(c)).toBe(base);
});
it('stores three circles in Ioun Reserve and rejects overflow before spending a slot', () => {
  const { c, s, dm } = setup();
  s.combat.active = false;
  const stone = wornTemplate('ioun-reserve');
  c.inventory = [stone];
  const spell = structuredClone(spellLibrary.find((x) => x.id === 'sleep')!);
  spell.prepared = true;
  c.spells = [spell];
  c.slots[2] = { max: 2, remaining: 2 };
  c.slots[0] = { max: 2, remaining: 2 };
  const input = magicStoreSchema.parse({
    requestId: randomUUID(),
    characterId: c.id,
    itemId: stone.id,
    spellId: spell.id,
    slotLevel: 3,
  });
  const dc = spellDC(c, spell);
  storeSpell(s, dm, input);
  expect(c.slots[2].remaining).toBe(1);
  expect(stone.spellStoring!.spells[0].saveDC).toBe(dc);
  expect(() => storeSpell(s, dm, { ...input, requestId: randomUUID(), slotLevel: 1 })).toThrow(
    '3 kręgów',
  );
  expect(c.slots[0].remaining).toBe(2);
  expect(stone.spellStoring!.spells).toHaveLength(1);
  expect(campaignSchema.parse(s).characters[0].inventory[0].spellStoring!.capacity).toBe(3);
  expect(assembleItem(stone, undefined, unpackItem(stone)).item.spellStoring).toEqual(
    stone.spellStoring,
  );
});

it('blocks every Magic Missile before damage but only resists other force damage', () => {
  const { s, c, enemy, dm } = setup();
  s.combat.active = false;
  s.settings.reviewRolls = false;
  c.inventory = [];
  c.spells = [structuredClone(spellLibrary.find((x) => x.id === 'magic-missile')!)];
  c.spells[0].prepared = true;
  c.slots[0] = { max: 3, remaining: 3 };
  const brooch = wornTemplate('brooch-shielding');
  enemy.inventory = [brooch];
  const cast = () =>
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'spell',
        key: 'magic-missile',
        slotLevel: 1,
        mode: 'normal',
        targeted: true,
        targetIds: [enemy.id, enemy.id, enemy.id],
      }),
      () => 10,
      () => 3,
    );
  cast();
  expect(enemy.hp.current).toBe(100);
  expect(
    s.chat
      .filter((e) => e.action?.sourceId === 'magic-missile')
      .flatMap((e) => e.action!.targets ?? [])
      .every((t) => t.applied && t.blockedReason === 'Brooch of Shielding'),
  ).toBe(true);
  expect(damageAdjustment(enemy, 11, 'force', true).amount).toBe(5);
  brooch.attuned = false;
  cast();
  expect(enemy.hp.current).toBe(88);
});
it('stabilizes a dying wearer at turn start without rolling or regaining HP, and cannot revive the dead', () => {
  const { s, c } = setup();
  c.inventory = [wornTemplate('wound-closure')];
  c.hp.current = 0;
  c.deathSaves = { successes: 1, failures: 2, stable: false, lastTurn: '' };
  const die = vi.fn(() => 1);
  beginTurn(s, c.id, die);
  expect(c.hp.current).toBe(0);
  expect(c.deathSaves.stable).toBe(true);
  expect(c.deathSaves.failures).toBe(0);
  expect(die).not.toHaveBeenCalled();
  c.lifeState = 'dead';
  c.deathSaves.stable = false;
  beginTurn(s, c.id, die);
  expect(c.lifeState).toBe('dead');
  expect(c.deathSaves.stable).toBe(false);
});
it('does not stabilize after a periapt loses attunement', () => {
  const { s, c } = setup();
  const amulet = wornTemplate('wound-closure');
  amulet.attuned = false;
  c.inventory = [amulet];
  c.hp.current = 0;
  c.deathSaves = { successes: 0, failures: 0, stable: false, lastTurn: '' };
  const die = vi.fn(() => 10);
  beginTurn(s, c.id, die);
  expect(die).toHaveBeenCalled();
  expect(c.deathSaves.stable).toBe(false);
});
it('doubles complete hit-die recovery once, using effective CON and Durable before multiplication', () => {
  const { c } = setup();
  c.abilities.con = 14;
  c.inventory = [wornTemplate('wound-closure')];
  expect(hitDieHealing(c, 3).amount).toBe(10);
  const duplicate = structuredClone(c.inventory[0]);
  duplicate.id = 'another-periapt';
  c.inventory.push(duplicate);
  expect(hitDieHealing(c, 3).amount).toBe(10);
  c.inventory.push(wornTemplate('amulet-health'));
  expect(hitDieHealing(c, 3).amount).toBe(14);
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'fighter', level: 1 }],
    feats: ['durable'],
  });
  expect(hitDieHealing(c, 1).amount).toBe(16);
  c.inventory = [];
  c.abilities.con = 1;
  expect(hitDieHealing(c, 1).amount).toBe(2);
});
it('uses the periapt during real short rest, spends a hit die and caps HP', () => {
  const { s, c, dm } = setup();
  s.combat.active = false;
  c.inventory = [wornTemplate('wound-closure')];
  c.abilities.con = 14;
  c.hp = { max: 12, current: 4, temp: 0 };
  c.hitDice = [{ classId: 'fighter', sides: 10, max: 2, remaining: 2 }];
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      requestId: randomUUID(),
      kind: 'rest',
      characterId: c.id,
      rest: 'short',
      hitDiceSpend: { fighter: 1 },
    }),
    () => 3,
  );
  expect(c.hp.current).toBe(12);
  expect(c.hitDice[0].remaining).toBe(1);
});
it('does not stack duplicate Ioun stones but keeps distinct protection effects and another active copy', () => {
  const { c } = setup();
  const base = armorClass(c);
  const first = wornTemplate('ioun-protection'),
    second = structuredClone(first);
  second.id = 'second-stone';
  c.inventory = [first, second];
  expect(armorClass(c)).toBe(base + 1);
  first.attuned = false;
  expect(armorClass(c)).toBe(base + 1);
  c.inventory.push(wornTemplate('cloak-protection'));
  expect(armorClass(c)).toBe(base + 2);
});
it('round trips the new protection blocks and derives their visible tags', () => {
  for (const id of ['brooch-shielding', 'wound-closure']) {
    const item = wornTemplate(id),
      rebuilt = assembleItem(item, undefined, unpackItem(item)).item;
    expect(rebuilt.features).toEqual(item.features);
    expect(rebuilt.tags).toEqual(
      expect.arrayContaining(
        id === 'brooch-shielding'
          ? ['immune-magic-missile', 'resist-force']
          : ['stabilize-dying', 'double-hit-die-healing'],
      ),
    );
    const { c, s } = setup();
    c.inventory = [rebuilt];
    expect(effectiveFeatures(c).length).toBeGreaterThan(0);
    expect(campaignSchema.parse(s).characters[0].inventory[0].features).toEqual(item.features);
  }
});
