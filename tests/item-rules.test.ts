import { magicAura } from '../src/server/strikes';
import { receiveHealing } from '../src/server/combat-rules';
import { dosePower, doseStart, doseEnd } from '../src/server/doses';
import { mixtures } from '../src/shared/doses';
import { globeBlocks, crossesWall } from '../src/shared/utility-powers';

import { itemSpell, itemChargeCost, powerItem } from '../src/shared/magic-items';
import { lightRadii } from '../src/shared/item-light';
import { addCondition, endConcentration } from '../src/server/combat-rules';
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

function regenSetup() {
  const ctx = setup();
  const { s, c, dm } = ctx;
  c.hp = { max: 100, current: 1, temp: 5 };
  c.inventory = [wornTemplate('ring-regeneration')];
  s.combat.active = false;
  const minutes = (minutes: number) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({ kind: 'time', requestId: randomUUID(), minutes }),
      () => 3,
    );
  return { ...ctx, minutes };
}
it('keeps elapsed rounds over a save and heals on complete periods only', () => {
  const { s, c, dm, minutes } = regenSetup();
  minutes(9);
  expect(c.hp.current).toBe(1);
  const loaded = campaignSchema.parse(JSON.parse(JSON.stringify(s)));
  manageCharacter(
    loaded,
    dm,
    manageSchema.parse({ kind: 'time', requestId: randomUUID(), minutes: 11 }),
    () => 4,
  );
  expect(loaded.characters[0].hp).toEqual({ max: 100, current: 9, temp: 5 });
  minutes(1440);
  expect(c.hp.current).toBe(100);
});
it('never revives, stacks different sources, and ignores duplicate catalog benefits', () => {
  const { c, minutes } = regenSetup();
  c.inventory.push(wornTemplate('ioun-regeneration'), {
    ...wornTemplate('ring-regeneration'),
    id: 'second',
  });
  c.hp.current = 0;
  minutes(60);
  expect(c.hp.current).toBe(0);
  c.hp.current = 1;
  minutes(60);
  expect(c.hp.current).toBe(34);
});
it('resets progress on unequip and counts a short rest only for the resting owner', () => {
  const { c, minutes, s, dm, enemy } = regenSetup();
  minutes(9);
  const next = structuredClone(c);
  next.inventory[0].equipped = false;
  saveCharacter(s, dm, next);
  next.revision = s.characters[0].revision;
  next.inventory[0].equipped = true;
  saveCharacter(s, dm, next);
  minutes(1);
  expect(s.characters[0].hp.current).toBe(1);
  enemy.inventory = [wornTemplate('ioun-regeneration')];
  enemy.hp.current = 1;
  manageCharacter(
    s,
    dm,
    manageSchema.parse({ kind: 'rest', rest: 'short', characterId: c.id, requestId: randomUUID() }),
    () => 2,
  );
  expect(s.characters[0].hp.current).toBe(13);
  expect(enemy.hp.current).toBe(1);
});
it('counts whole combat rounds and uses custom healing blocks without catalog IDs', () => {
  const { c, command } = setup();
  c.hp = { max: 60, current: 1, temp: 0 };
  const item = wornTemplate('ring-regeneration');
  item.magicItemId = undefined;
  item.features[0].regeneration = { minutes: 1, amount: 2, sides: 4 };
  c.inventory = [item];
  for (let i = 0; i < 19; i++) command({ kind: 'next' });
  expect(c.hp.current).toBe(1);
  command({ kind: 'next' });
  expect(c.hp.current).toBe(9);
});

it('skips blocked pulses and heals after the block expires in the same time advance', () => {
  const { s, c, minutes } = regenSetup();
  addCondition(s, c.id, 'healingBlocked', 'Chill Touch', null, null, 150);
  minutes(20);
  expect(c.hp.current).toBe(4);
});

it('regrows a named body part after exactly 1d6+1 continuous days, including save and reload', () => {
  const { s, c, dm, minutes } = regenSetup();
  const roll = vi.fn().mockReturnValue(1);
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'injury',
      characterId: c.id,
      name: 'Dłoń',
      revision: c.revision,
      requestId: randomUUID(),
    }),
    roll,
  );
  expect(roll).toHaveBeenCalledWith(6);
  expect(c.injuries?.[0].remaining).toBe(28800);
  minutes(1440);
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'injury',
      characterId: c.id,
      name: 'Prawa dłoń',
      targetId: c.injuries![0].id,
      revision: c.revision,
      requestId: randomUUID(),
    }),
    roll,
  );
  expect(roll).toHaveBeenCalledTimes(1);
  const loaded = campaignSchema.parse(JSON.parse(JSON.stringify(s)));
  const tick = (n: number) =>
    manageCharacter(
      loaded,
      dm,
      manageSchema.parse({ kind: 'time', minutes: n, requestId: randomUUID() }),
      () => 5,
    );
  tick(1439);
  expect(loaded.characters[0].injuries?.[0]).toMatchObject({ part: 'Prawa dłoń', remaining: 10 });
  tick(1);
  expect(loaded.characters[0].injuries).toEqual([]);
});
it('interrupts recovery at zero HP and when removed without rerolling the duration', () => {
  const { s, c, dm, minutes } = regenSetup();
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'injury',
      characterId: c.id,
      name: 'Oko',
      revision: c.revision,
      requestId: randomUUID(),
    }),
    () => 2,
  );
  minutes(100);
  receiveDamage(s, c, c.hp.current + 5);
  expect(c.hp.current).toBe(0);
  expect(c.injuries![0].remaining).toBe(43200);
  c.hp.current = 20;
  minutes(30);
  expect(c.injuries![0].remaining).toBe(42900);
  const next = structuredClone(c);
  next.inventory[0].attuned = false;
  next.injuries = [];
  saveCharacter(s, dm, next);
  expect(s.characters[0].injuries![0].remaining).toBe(43200);
  minutes(20);
  expect(s.characters[0].injuries![0].remaining).toBe(43200);
});
it('allows only the DM to add injuries and supports fixed minutes on custom items', () => {
  const { s, c, dm, minutes } = regenSetup();
  const cmd = manageSchema.parse({
    kind: 'injury',
    characterId: c.id,
    name: 'Ogon',
    revision: c.revision,
    requestId: randomUUID(),
  });
  expect(() =>
    manageCharacter(
      s,
      s.identities.find((i) => i.id === c.ownerId)!,
      cmd,
      () => 1,
    ),
  ).toThrow();
  c.inventory[0].magicItemId = undefined;
  c.inventory[0].features.find((f) => f.regrowth)!.regrowth = {
    unit: 'minutes',
    sides: 0,
    bonus: 3,
  };
  manageCharacter(s, dm, cmd, () => 1);
  minutes(2);
  expect(c.injuries![0].remaining).toBe(10);
  minutes(1);
  expect(c.injuries).toEqual([]);
});
it.each([
  [19, 20, 0, 96],
  [20, 19, 0, 76],
  [20, 20, 1, 76],
])('sharpness attack %i and confirmation %i', (natural, confirmation, count, hp) => {
  const { s, c, enemy, dm } = setup();
  const blade = wornTemplate('sword-sharpness');
  blade.id = 'knife';
  c.inventory = [blade];
  enemy.inventory = [wornTemplate('ring-regeneration')];
  const input = sheetActionSchema.parse({
    requestId: randomUUID(),
    characterId: c.id,
    kind: 'weapon',
    key: 'knife',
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
    (sides) => (sides === 20 ? confirmation : 4),
  );
  expect(enemy.hp.current).toBe(hp);
  expect(enemy.injuries?.length ?? 0).toBe(count);
  if (count) expect(enemy.injuries![0].duration).toBe(72000);
});

it.each([
  [15, 86],
  [20, 72],
])('maximizes only weapon dice against an object on %i', (roll, hp) => {
  const { c, enemy, hit } = setup();
  c.inventory = [{ ...wornTemplate('sword-sharpness'), id: 'knife' }];
  enemy.creatureType = 'object';
  c.weapons[0].damage.sides = '8';
  c.weapons[0].extraDamage = { count: 1, sides: '6', type: 'Ogień', bonus: 0 };
  hit(roll);
  expect(enemy.hp.current).toBe(hp);
  expect(enemy.injuries?.length ?? 0).toBe(0);
});
it('toggles light, spends the bonus action, applies fire only while lit and extinguishes on stow', () => {
  const { s, c, enemy, dm, hit } = setup();
  const item = { ...wornTemplate('flame-tongue'), id: 'knife' };
  c.inventory = [item];
  const toggle = () =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        kind: 'light',
        revision: c.revision,
        requestId: randomUUID(),
        characterId: c.id,
        itemId: item.id,
      }),
      () => 1,
    );
  hit();
  expect(enemy.hp.current).toBe(96);
  toggle();
  expect(lightRadii(c)).toEqual({ bright: 40, outer: 80 });
  expect(() => toggle()).toThrow();
  hit();
  expect(enemy.hp.current).toBe(84);
  item.equipped = false;
  syncEquipment(c);
  item.equipped = true;
  expect(lightRadii(c)).toBeUndefined();
});
it('combines bright and outer radii independently and honors attunement', () => {
  const { c } = setup();
  const sword = wornTemplate('sword-sharpness'),
    other = wornTemplate('flame-tongue');
  c.inventory = [sword, other];
  sword.lit = true;
  other.features.find((f) => f.light)!.light = { bright: 5, dim: 55, cost: 'always' };
  expect(lightRadii(c)).toEqual({ bright: 10, outer: 60 });
  other.attuned = false;
  expect(lightRadii(c)).toEqual({ bright: 10, outer: 20 });
});
it.each([
  ['dragon-slayer', 15, 84],
  ['vicious-longsword', 20, 84],
] as const)('checks hit conditions for %s', (id, roll, hp) => {
  const { c, enemy, hit } = setup();
  c.inventory = [{ ...wornTemplate(id), id: 'knife' }];
  hit();
  expect(enemy.hp.current).toBe(96);
  enemy.hp.current = 100;
  enemy.creatureType = 'dragon';
  hit(roll);
  expect(enemy.hp.current).toBe(hp);
});

function charged(id: string) {
  const ctx = setup(),
    { s, c, enemy, dm, a } = ctx,
    item = wornTemplate(id);
  c.inventory = [item];
  c.className = 'Wizard';
  c.proficiencies.tools = ['Flet'];
  c.slots[2] = { max: 2, remaining: 2 };
  const cast = (key: string, options: Record<string, unknown> = {}, roll = 4) => {
    a.action = true;
    a.bonus = true;
    const power = powerItem(item, key),
      spell = itemSpell(power, key)!;
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key,
      mode: 'normal',
      slotSource: 'item',
      itemId: item.id,
      slotLevel: power.forge?.castLevel ?? spell.level,
      targeted: true,
      targetIds: [spell.targeting.kind === 'self' ? c.id : enemy.id],
      point: { x: 552, y: 504 },
      angle: 0,
      combatRevision: s.combat.revision,
      ...options,
    });
    submitAction(
      s,
      dm,
      input,
      () => 3,
      (sides) => Math.min(sides, roll),
    );
    return s.chat.find((e) => e.id === input.requestId);
  };
  return { ...ctx, cast, item };
}
const chargedIds = [
  'circlet-of-blasting',
  'eyes-of-charming',
  'hat-of-disguise',
  'helm-of-comprehending-languages',
  'helm-of-telepathy',
  'mace-of-terror',
  'medallion-of-thoughts',
  'necklace-of-fireballs',
  'necklace-of-prayer-beads',
  'pearl-of-power',
  'pipes-of-haunting',
  'ring-of-animal-influence',
  'ring-of-jumping',
  'ring-of-telekinesis',
  'rod-of-rulership',
  'spell-scroll',
  'staff-of-charming',
  'staff-of-fire',
  'staff-of-frost',
  'staff-of-healing',
  'staff-of-power',
  'staff-of-swarming-insects',
  'staff-of-the-magi',
  'staff-of-the-woodlands',
  'staff-of-thunder-and-lightning',
  'trident-of-fish-command',
  'wand-of-binding',
  'wand-of-fear',
  'wand-of-paralysis',
  'wand-of-polymorph',
  'wand-of-web',
  'wind-fan',
];
const chargedSet = itemCatalog.filter((v) => chargedIds.includes(v.item.id));
it('includes the 32 charged item profiles', () => expect(chargedSet).toHaveLength(32));
it.each(chargedSet.map((v) => v.item.id))(
  'uses a power of %s through combat and serializes the result',
  (id) => {
    const { cast, c, item, s, enemy } = charged(id);
    const key = item.grantedSpell,
      spell = itemSpell(item, key)!;
    if (id === 'pearl-of-power') c.slots[2].remaining = 1;
    if (
      id === 'ring-of-animal-influence' ||
      id === 'staff-of-the-woodlands' ||
      id === 'trident-of-fish-command'
    ) {
      enemy.creatureType = 'beast';
      enemy.abilities.int = 2;
      enemy.features.push(
        featureSchema.parse({
          id: 'swim',
          name: 'Pływanie',
          source: 'item',
          enabled: true,
          description: 'Pływanie',
        }),
      );
    }
    if (id === 'ring-of-telekinesis') enemy.creatureType = 'object';
    if (id === 'staff-of-healing') enemy.hp.current = 10;
    const pool = item.charges!,
      before = pool.remaining;
    cast(key, { powerChoice: id === 'wand-of-polymorph' ? 'bat' : '' });
    expect(pool.remaining).toBe(before - itemChargeCost(item, spell, spell.level));
    expect(c.slots[2].remaining).toBe(2);
    if (id === 'ring-of-jumping')
      expect(s.combat.effects.some((e) => e.condition === 'jumpSpell')).toBe(true);
    if (id === 'wand-of-polymorph') expect(enemy.wildShape?.formId).toBe('bat');
    if (id === 'wand-of-paralysis')
      expect(s.combat.effects.some((e) => e.condition === 'paralyzed')).toBe(true);
    if (id === 'spell-scroll') expect(item.quantity).toBe(0);
    if (id === 'staff-of-healing') expect(enemy.hp.current).toBeGreaterThan(10);
    campaignSchema.parse(s);
  },
);
it('debits a shared staff, caps upcast, and removes only one matching condition', () => {
  const { cast, item, enemy, s } = charged('staff-of-healing');
  enemy.hp.current = 10;
  expect(() => cast('cure-wounds', { slotLevel: 5 })).toThrow();
  cast('cure-wounds', { slotLevel: 4 });
  expect(enemy.hp.current).toBe(26);
  addCondition(s, enemy.id, 'poisoned', 'Toksyna');
  addCondition(s, enemy.id, 'blinded', 'Kurz');
  cast('lesser-restoration');
  expect(item.charges?.remaining).toBe(4);
  expect(s.combat.effects.map((e) => e.condition)).toEqual(['blinded']);
});
it('allows a free spell from a depleted pool and preserves all nineteen power profiles', () => {
  const { cast, item } = charged('staff-of-the-magi');
  expect(itemPowers(item)).toHaveLength(19);
  item.charges!.remaining = 0;
  cast('detect-magic');
  expect(item.charges?.remaining).toBe(0);
  expect(() => cast('fireball')).toThrow();
});
it('checks shared and separate prayer beads', () => {
  const { cast, item } = charged('necklace-of-prayer-beads');
  cast('cure-wounds');
  expect(powerItem(item, 'lesser-restoration').charges?.remaining).toBe(0);
  expect(item.charges?.remaining).toBe(1);
});
it('overdraw fails before applying the second effect', () => {
  const { cast, item } = charged('wind-fan');
  cast('gust-of-wind');
  cast('gust-of-wind', {}, 1);
  expect(item.quantity).toBe(0);
});

it.each(
  chargedSet.flatMap(({ item }) =>
    itemPowers(item)
      .slice(1)
      .map((v) => [item.id, v.grantedSpell]),
  ),
)('resolves secondary power %s / %s and charges the declared pool', (id, key) => {
  const { s, c, cast, item, enemy } = charged(id);
  if (key === 'suggestion') {
    cast('detect-thoughts');
  }
  if (key.endsWith('-restoration'))
    addCondition(s, enemy.id, key === 'lesser-restoration' ? 'poisoned' : 'charmed', 'Test');
  if (key === 'fear') {
    enemy.creatureType = 'beast';
    enemy.abilities.int = 2;
  }
  if (key === 'thunderclap-staff') enemy.hp.current = 100;
  const view = powerItem(item, key),
    pool = view.charges!,
    before = pool.remaining;
  const spell = itemSpell(view, key)!;
  if (['mage-hand', 'knock', 'arcane-lock'].includes(key)) enemy.creatureType = 'object';
  if (key === 'awaken') {
    enemy.creatureType = 'beast';
    enemy.abilities.int = 2;
  }
  cast(key);
  expect(pool.remaining).toBe(
    before - itemChargeCost(view, spell, view.forge?.castLevel ?? spell.level),
  );
  expect(c.slots[2].remaining).toBe(2);
  campaignSchema.parse(s);
});

it('restores a shared pool only once at dawn and resets the risk of overdraw', () => {
  const { s, c, dm, item } = charged('staff-of-power');
  const fan = wornTemplate('wind-fan');
  c.inventory.push(fan);
  fan.charges!.remaining = 0;
  fan.charges!.overdraws = 2;
  item.charges!.remaining = 0;
  manageCharacter(s, dm, manageSchema.parse({ kind: 'dawn', requestId: randomUUID() }), () => 2);
  expect(item.charges?.remaining).toBe(8);
  expect(fan.charges?.remaining).toBe(1);
  expect(fan.charges?.overdraws).toBeUndefined();
});
it('rolls for the last charge only after paid spells, with separate 1 and 20 outcomes', () => {
  const { cast, item } = charged('staff-of-power');
  item.charges!.remaining = 2;
  cast('levitate', {}, 20);
  expect(item.charges?.remaining).toBe(10);
  item.charges!.remaining = 2;
  cast('levitate', {}, 1);
  expect(item.grantedSpell).toBe('');
  expect(item.quantity).toBe(1);
  expect(item.bonuses).toHaveLength(0);
});
it('consumes all six beads for a fireball at level eight', () => {
  const { cast, item } = charged('necklace-of-fireballs');
  const entry = cast('fireball', { slotLevel: 8 });
  expect(entry?.action?.parts[0].count).toBe(13);
  expect(item.quantity).toBe(0);
});
it('blocks missing tool proficiency and the wrong type of target before debiting', () => {
  const pipes = charged('pipes-of-haunting');
  pipes.c.proficiencies.tools = [];
  expect(() => pipes.cast('wave-of-terror')).toThrow(/biegłość/);
  expect(pipes.item.charges?.remaining).toBe(3);
  const eyes = charged('eyes-of-charming');
  eyes.enemy.creatureType = 'undead';
  expect(() => eyes.cast('charm-person')).toThrow(/warunku/);
  expect(eyes.item.charges?.remaining).toBe(3);
});
it('removes a transformed form after concentration ends', () => {
  const { s, enemy, cast } = charged('wand-of-polymorph');
  cast('polymorph', { powerChoice: 'bat' });
  expect(enemy.wildShape?.formId).toBe('bat');
  s.combat.effects = [];
  s.combat.concentrations = [];
  syncEffectState(s);
  expect(enemy.wildShape).toBeNull();
});
it('applies a minimum AC and a stealth bonus only while their effects are active', () => {
  const { s, enemy, cast } = charged('staff-of-the-woodlands');
  cast('barkskin');
  syncEffectState(s);
  expect(armorClass(enemy)).toBe(16);
  cast('pass-without-trace');
  syncEffectState(s);
  expect(armorClass(enemy)).toBe(10);
  expect(bonusTotal(enemy, 'skill:stealth')).toBe(10);
  s.scene.tokens.find((t) => t.id === enemy.id)!.x += 500;
  syncEffectState(s);
  expect(bonusTotal(enemy, 'skill:stealth')).toBe(0);
});

function control(
  ctx: ReturnType<typeof setup>,
  actor: typeof ctx.c,
  kind: string,
  itemId = '',
  targetId = '',
  roll = 1,
) {
  return manageCharacter(
    ctx.s,
    ctx.dm,
    manageSchema.parse({
      kind,
      requestId: randomUUID(),
      revision: actor.revision,
      characterId: actor.id,
      itemId,
      targetId,
    }),
    (n) => Math.min(n, roll),
  );
}
it('absorbs a single targeted spell once and releases concentration and saves', () => {
  const ctx = charged('staff-of-the-magi'),
    { enemy, s, cast, c } = ctx;
  const staff = wornTemplate('staff-of-the-magi');
  enemy.inventory = [staff];
  staff.charges!.remaining = 40;
  const e = cast('invisibility')!;
  expect(e.action?.waitingReactions).toBe(true);
  control(ctx, enemy, 'absorb', staff.id, e.id);
  expect(staff.charges!.remaining).toBe(42);
  expect(e.action?.cancelled).toBe(true);
  expect(c.concentration).toBeNull();
  expect(s.combat.actors.find((x) => x.id === enemy.id)?.reaction).toBe(false);
  expect(() => control(ctx, enemy, 'absorb', staff.id, e.id)).toThrow();
  campaignSchema.parse(s);
});
it('does not absorb a fireball with only one affected actor', () => {
  const ctx = charged('staff-of-the-magi'),
    { enemy, cast } = ctx;
  const staff = wornTemplate('staff-of-the-magi');
  enemy.inventory = [staff];
  const e = cast('fireball')!;
  expect(() => control(ctx, enemy, 'absorb', staff.id, e.id)).toThrow();
  expect(enemy.hp.current).toBeLessThan(100);
});
it('triggers an overloaded staff on absorption and returns the survivor from another plane', () => {
  const ctx = charged('staff-of-the-magi'),
    { enemy, cast, s } = ctx;
  const staff = wornTemplate('staff-of-the-magi');
  enemy.inventory = [staff];
  staff.charges!.remaining = 49;
  const e = cast('invisibility')!;
  control(ctx, enemy, 'absorb', staff.id, e.id);
  expect(enemy.plane).toBeTruthy();
  expect(staff.equipped).toBe(false);
  control(ctx, enemy, 'returnPlane');
  expect(enemy.plane).toBeUndefined();
  campaignSchema.parse(s);
});
it.each([
  [0, 16],
  [15, 12],
  [25, 8],
  [35, 0],
])('detonates using vertical separation %s and a successful save', (height, damage) => {
  const ctx = charged('staff-of-power'),
    { s, enemy, c, item } = ctx;
  s.scene.tokens.find((t) => t.id === enemy.id)!.altitude = height;
  item.charges!.remaining = 4;
  c.hp = { max: 100, current: 100, temp: 0 };
  control(ctx, c, 'detonate', item.id, '', 100);
  expect(c.hp.current).toBe(36);
  expect(enemy.hp.current).toBe(100 - damage);
  expect(() => control(ctx, c, 'detonate', item.id)).toThrow();
  campaignSchema.parse(s);
});
it('converts an equipped staff into a tree and recovers it', () => {
  const ctx = charged('staff-of-the-woodlands'),
    { c, cast, item } = ctx;
  cast('tree-form');
  expect(item.planted).toBeDefined();
  ctx.a.action = true;
  control(ctx, c, 'directPower', item.id);
  expect(item.planted).toBeUndefined();
});
it('awakens permanently and ends charm on damage', () => {
  const { enemy, cast, s } = charged('staff-of-the-woodlands');
  enemy.creatureType = 'plant';
  enemy.abilities.int = 2;
  cast('awaken', { powerChoice: 'Sylvan' });
  expect(enemy.abilities.int).toBe(10);
  expect(enemy.languages).toContain('Sylvan');
  expect(s.combat.effects.some((e) => e.condition === 'charmed')).toBe(true);
  receiveDamage(s, enemy, 1);
  expect(s.combat.effects.some((e) => e.condition === 'charmed')).toBe(false);
  expect(enemy.abilities.int).toBe(10);
});
it('applies radiant damage once on the next weapon hit', () => {
  const { enemy, cast, hit, s } = charged('necklace-of-prayer-beads');
  cast('branding-smite');
  hit();
  expect(enemy.hp.current).toBe(88);
  expect(s.combat.effects.some((e) => e.tags.includes('branded'))).toBe(true);
  hit();
  expect(enemy.hp.current).toBe(84);
});
it('creates separate insects and removes them on loss of concentration', () => {
  const { cast, s, c } = charged('staff-of-swarming-insects');
  cast('giant-insect', { powerChoice: '1', powerCount: 4 });
  expect(s.characters.filter((x) => x.summon)).toHaveLength(4);
  campaignSchema.parse(s);
  endConcentration(s, c.id);
  expect(s.characters).toHaveLength(2);
});
it('hands a freed elemental to the DM', () => {
  const { cast, s, c, dm } = charged('staff-of-the-magi');
  cast('conjure-elemental');
  const pet = s.characters.at(-1)!;
  expect(pet.creatureType).toBe('elemental');
  endConcentration(s, c.id);
  expect(pet.ownerId).toBe(dm.id);
});
it('locks an object, suppresses the lock and opens it', () => {
  const { cast, enemy } = charged('staff-of-the-magi');
  enemy.creatureType = 'object';
  cast('arcane-lock');
  expect(enemy.objectOpen).toBe(false);
  cast('knock');
  expect(enemy.objectOpen).toBe(true);
});
it('rams a target with a flaming sphere using the bonus action', () => {
  const ctx = charged('staff-of-the-magi'),
    { cast, c, enemy, a } = ctx;
  cast('flaming-sphere');
  control(ctx, c, 'directPower', '', enemy.id, 2);
  expect(a.bonus).toBe(false);
  expect(enemy.hp.current).toBe(96);
});

it('round trips area and duration through forge data and applies the configured barrier', () => {
  const { s, item, cast } = charged('staff-of-power');
  const ps = readPowers(item),
    p = ps.find((p) => p.key === 'globe-of-invulnerability')!;
  p.rounds = 42;
  p.areaFeet = 25;
  Object.assign(item, writePowers(ps));
  cast(p.key);
  const k = s.combat.concentrations[0];
  expect(k.expiresRound).toBe(s.combat.round + 42);
  const inner = { x: 504 + 4 * s.scene.grid.size, y: 504 },
    outside = { x: 504 + 6 * s.scene.grid.size, y: 504 };
  expect(globeBlocks(s, outside, inner, 5)).toBe(true);
  expect(globeBlocks(s, outside, inner, 6)).toBe(false);
  expect(globeBlocks(s, inner, outside, 1)).toBe(false);
});
it('prevents movement across the wall but not above it', () => {
  const { s, c, cast } = charged('staff-of-power');
  cast('wall-of-force');
  const from = { x: 600, y: 450 },
    to = { x: 600, y: 550 };
  expect(() => spendMovement(s, c.id, from, to)).toThrow(/Ściana/);
  expect(crossesWall(s, { ...from, altitude: 15 }, { ...to, altitude: 15 })).toBe(false);
});
it('blocks fear from undead while protected', () => {
  const { s, enemy, cast, c } = charged('staff-of-the-magi');
  cast('protection-from-evil-and-good');
  c.creatureType = 'undead';
  expect(addCondition(s, enemy.id, 'frightened', 'Strach', c.id)).toBe(false);
  c.creatureType = 'humanoid';
  expect(addCondition(s, enemy.id, 'frightened', 'Strach', c.id)).toBe(true);
});
it('wind walk changes flight speed and permits a timed return', () => {
  const ctx = charged('necklace-of-prayer-beads'),
    { s, c, cast } = ctx;
  cast('wind-walk', { targetIds: [c.id] });
  syncEffectState(s);
  expect(c.flight.active).toBe(true);
  expect(effectiveSpeed(c, s.combat)).toBe(300);
  control(ctx, c, 'directPower');
  expect(s.combat.effects.find((e) => e.actorId === c.id)?.expiresRound).toBe(s.combat.round + 10);
});
it('applies sphere damage at the end of the turn', () => {
  const { command, enemy, cast } = charged('staff-of-the-magi');
  cast('flaming-sphere', { point: { x: 580, y: 504 } });
  expect(enemy.hp.current).toBe(100);
  command({ kind: 'next' });
  command({ kind: 'next' });
  expect(enemy.hp.current).toBe(92);
});
it('moves the caster and willing party to the same plane', () => {
  const { s, c, enemy, cast } = charged('staff-of-the-magi');
  cast('plane-shift', { powerChoice: '2' });
  expect(c.plane?.name).toBe('Ognia');
  expect(enemy.plane?.name).toBe('Ognia');
  expect(s.scene.tokens.every((t) => !t.visible)).toBe(true);
});

it.each([
  ['helm-of-comprehending-languages', 'comprehend-languages', 'Rozumienie wszystkich języków'],
  ['ring-of-animal-influence', 'speak-with-animals', 'Mowa bestii'],
  ['staff-of-the-woodlands', 'speak-with-animals', 'Mowa bestii'],
  ['staff-of-the-woodlands', 'speak-with-plants', 'Mowa roślin'],
])('grants the language effect for %s / %s only until expiry', (id, key, name) => {
  const { s, c, cast } = charged(id);
  cast(key);
  syncEffectState(s);
  expect(effectiveLanguages(c)).toContain(name);
  s.combat.effects = [];
  syncEffectState(s);
  expect(effectiveLanguages(c)).not.toContain(name);
});
it('replaces an illusion without renaming the character', () => {
  const { s, c, cast } = charged('hat-of-disguise');
  cast('disguise-self', { powerChoice: 'Gość' });
  cast('disguise-self', { powerChoice: 'Podróżnik' });
  expect(
    s.combat.effects.filter((e) => e.tags.includes('power-disguise-self')).map((e) => e.label),
  ).toEqual(['Podróżnik']);
  expect(c.name).toBe('Lin');
});
it('supports a DM-controlled planar ally', () => {
  const { s, dm, cast } = charged('necklace-of-prayer-beads');
  cast('planar-ally', { powerChoice: '1' });
  expect(s.characters.at(-1)).toMatchObject({
    ownerId: dm.id,
    creatureType: 'fiend',
    summon: { controllerId: dm.id },
  });
});
it('reports bearing and distance for the matching beast', () => {
  const { s, enemy, cast } = charged('staff-of-the-woodlands');
  enemy.creatureType = 'beast';
  enemy.name = 'Wilk';
  cast('locate-animals-or-plants', { powerChoice: 'wilk' });
  expect(s.chat.some((e) => e.text.includes('Najbliższy okaz · 5 stóp · E'))).toBe(true);
});
it('moves through a closed object only within the passage', () => {
  const { s, enemy, cast, c } = charged('staff-of-the-magi');
  enemy.creatureType = 'object';
  enemy.objectOpen = false;
  const walk = () => spendMovement(s, c.id, { x: 504, y: 504 }, { x: 600, y: 504 });
  expect(walk).toThrow(/blokuje/);
  cast('passwall');
  expect(walk).not.toThrow();
});
it('uses a hand to manipulate unlocked objects remotely', () => {
  const { enemy, cast } = charged('staff-of-the-magi');
  enemy.creatureType = 'object';
  cast('mage-hand');
  expect(enemy.objectOpen).toBe(true);
  cast('mage-hand');
  expect(enemy.objectOpen).toBe(false);
});
it('prices ground movement through entangled plants', () => {
  const { s, c, cast, a } = charged('staff-of-the-woodlands');
  cast('speak-with-plants', { powerChoice: '1' });
  spendMovement(s, c.id, { x: 504, y: 504 }, { x: 504, y: 552 });
  expect(a.moved).toBe(10);
});
it('cancels the pending save on absorption of a hostile hold spell', () => {
  const ctx = charged('wand-of-binding'),
    { s, enemy, cast } = ctx;
  const staff = wornTemplate('staff-of-the-magi');
  staff.charges!.remaining = 0;
  enemy.inventory = [staff];
  const e = cast('hold-person')!;
  const checkId = e.action?.targets?.[0].checkId;
  expect(checkId).toBeTruthy();
  control(ctx, enemy, 'absorb', staff.id, e.id);
  expect(s.combat.checks.some((check) => check.id === checkId)).toBe(false);
  expect(staff.charges!.remaining).toBe(2);
});
it('absorbs all rays of one cast only once', () => {
  const ctx = charged('circlet-of-blasting'),
    { s, enemy, cast } = ctx;
  const staff = wornTemplate('staff-of-the-magi');
  staff.charges!.remaining = 0;
  enemy.inventory = [staff];
  const e = cast('scorching-ray', { targetIds: [enemy.id, enemy.id, enemy.id] })!;
  control(ctx, enemy, 'absorb', staff.id, e.id);
  expect(s.chat.filter((x) => x.action?.cancelled)).toHaveLength(3);
  expect(staff.charges!.remaining).toBe(2);
});

function recipe(id: string) {
  const ctx = setup(),
    { s, c } = ctx;
  const i = wornTemplate(id);
  i.equipped = false;
  i.location = 'backpack';
  c.inventory = [i];
  c.hp = { current: 60, max: 100, temp: 0 };
  const use = (choice = '', roll = 2, target = '') => {
    const input = sheetActionSchema.parse({
      kind: 'item',
      mode: 'normal',
      characterId: c.id,
      key: i.id,
      powerChoice: choice,
      targetIds: target ? [target] : [],
      requestId: randomUUID(),
      combatRevision: s.combat.revision,
    });
    submitAction(
      s,
      ctx.dm,
      input,
      () => roll,
      (n) => Math.min(n, roll),
    );
    syncEffectState(s);
  };
  return { ...ctx, i, use };
}
it.each(mixtures().map((v) => [v.id!, v.consumable!.mix!.parts[0].kind]))(
  'uses and serializes %s / %s',
  (id, kind) => {
    const { s, use, i, c } = recipe(id);
    if (i.consumable!.mix!.prep) s.combat.active = false;
    use(kind === 'coat' ? 'knife' : '');
    expect(i.quantity).toBe(0);
    expect(() => use()).toThrow();
    expect(c.inventory[0].tags).toContain('dose-' + kind);
    expect(campaignSchema.parse(JSON.parse(JSON.stringify(s))).combat.effects).toHaveLength(
      s.combat.effects.length,
    );
  },
);
it('rolls one duration for dust and ends invisibility separately', () => {
  const { s, use, hit, enemy } = recipe('dust-disappearance');
  use();
  expect(s.combat.effects.map((e) => e.expiresRound)).toEqual([
    s.combat.round + 40,
    s.combat.round + 40,
  ]);
  hit();
  expect(s.combat.effects.map((e) => e.actorId)).toEqual([enemy.id]);
});
it('lowers poison dice on each successful end save', () => {
  const { s, use, c } = recipe('potion-poison');
  use();
  expect(c.hp.current).toBe(54);
  for (const left of [3, 2, 1]) {
    expect(s.combat.effects[0].dose?.left).toBe(left);
    doseStart(s, c, () => 1);
    doseEnd(s, c, () => 20);
  }
  expect(c.hp.current).toBe(48);
  expect(s.combat.effects).toHaveLength(0);
});
it('grants haste immediately, expires and causes lethargy', () => {
  const { s, c, a, use } = recipe('potion-speed');
  use();
  expect(a.hasteAction).toBe(true);
  expect(effectiveSpeed(c, s.combat)).toBe(60);
  s.combat.round += 10;
  beginTurn(s, c.id);
  syncEffectState(s);
  expect(a.hasteAction).toBe(false);
  expect(effectiveSpeed(c, s.combat)).toBe(0);
});
it('removes remaining heroism HP on expiry', () => {
  const { s, c, use } = recipe('potion-heroism');
  use();
  expect(c.hp.temp).toBe(10);
  expect(s.combat.effects.some((e) => e.condition === 'blessed')).toBe(true);
  receiveDamage(s, c, 4);
  s.combat.round += 600;
  beginTurn(s, c.id);
  syncEffectState(s);
  expect(c.hp.temp).toBe(0);
  expect(c.hp.current).toBe(60);
});
it('restricts oil to eligible weapons outside combat and boosts attacks and damage', () => {
  const { s, c, use, i, hit, enemy } = recipe('oil-sharpness');
  expect(() => use('knife')).toThrow();
  s.combat.active = false;
  expect(() => use('invalid')).toThrow();
  expect(i.quantity).toBe(1);
  use('knife');
  s.combat.active = true;
  const e = hit();
  expect(e.roll?.result).toBe(20);
  expect(enemy.hp.current).toBe(93);
  expect(c.weapons[0].attackBonus).toBe(0);
});
it('allows repeated animal charm while active', () => {
  const { s, c, use, enemy, a } = recipe('potion-animal-friendship');
  use();
  const id = s.combat.effects[0].id;
  a.action = true;
  expect(() => dosePower(s, c, id, enemy.id, '', () => 2)).toThrow();
  enemy.creatureType = 'beast';
  enemy.abilities.int = 2;
  dosePower(s, c, id, enemy.id, '', () => 2);
  expect(s.combat.effects.some((e) => e.condition === 'charmed' && e.actorId === enemy.id)).toBe(
    true,
  );
});

it('restricts touch, scales vials by size and protects from magical restraint', () => {
  const { s, enemy, use, i } = recipe('oil-slipperiness');
  s.combat.active = false;
  enemy.size = 'large';
  expect(() => use('', 2, enemy.id)).toThrow();
  i.quantity = 2;
  s.scene.tokens[1].x += 100;
  expect(() => use('', 2, enemy.id)).toThrow();
  expect(i.quantity).toBe(2);
  s.scene.tokens[1].x -= 100;
  use('', 2, enemy.id);
  expect(effectiveFeatures(enemy).some((f) => f.freeAction)).toBe(true);
  expect(i.quantity).toBe(0);
});
it('creates a slippery area instead of applying an oil', () => {
  const { s, use } = recipe('oil-slipperiness');
  use('spill');
  expect(s.combat.zones[0].spellId).toBe('dose-grease');
  expect(s.combat.effects.some((e) => e.condition === 'prone')).toBe(true);
});
it('holds breath underwater after the water breathing effect expires', () => {
  const { s, c, use } = recipe('potion-water');
  use();
  dosePower(s, c, 'dive', undefined, '', () => 2);
  for (let n = 0; n < 20; n++) doseStart(s, c, () => 2);
  expect(c.hp.current).toBe(60);
  s.combat.effects = s.combat.effects.filter((e) => !e.dose);
  for (let n = 0; n < 20; n++) doseStart(s, c, () => 2);
  expect(c.hp.current).toBe(0);
});
it('uses a floor without rewriting base strength', () => {
  const { s, c, use } = recipe('potion-strength-storm');
  use();
  expect(abilityScore(c, 'str')).toBe(29);
  expect(c.abilities.str).toBe(10);
  s.combat.effects = [];
  syncEffectState(s);
  expect(abilityScore(c, 'str')).toBe(10);
});
it('allows a single remote observation point', () => {
  const { s, c, use } = recipe('potion-clairvoyance');
  use();
  const e = s.combat.effects[0];
  dosePower(s, c, e.id, undefined, '480,480', () => 2);
  expect(e.dose?.anchor?.x).toBe(480);
  expect(() => dosePower(s, c, e.id, undefined, '100,100', () => 2)).toThrow();
});
it('removes mind reading on a resisted probe', () => {
  const { s, c, use, enemy, a } = recipe('potion-mind');
  use();
  const e = s.combat.effects[0];
  a.action = true;
  dosePower(s, c, e.id, enemy.id, '', () => 2);
  a.action = true;
  dosePower(s, c, e.id, enemy.id, 'deep', () => 20);
  expect(s.combat.effects).toHaveLength(0);
});
it('uses the first seen creature as the source of charm and stops attacks against it', () => {
  const { s, c, use, enemy, hit } = recipe('philter-love');
  use();
  dosePower(s, c, s.combat.effects[0].id, enemy.id, '', () => 2);
  expect(hit).toThrow(/Zauroczenie/);
});
it('applies ointment to a wounded poisoned ally', () => {
  const { s, enemy, use } = recipe('restorative-ointment');
  enemy.hp.current = 20;
  addCondition(s, enemy.id, 'poisoned', 'Toksyna');
  use('', 3, enemy.id);
  expect(enemy.hp.current).toBe(28);
  expect(s.combat.effects).toHaveLength(0);
});

it('flies at walking speed and falls on expiry', () => {
  const { s, c, use } = recipe('potion-flying');
  use();
  expect(effectiveSpeed(c, s.combat)).toBe(c.speed);
  s.scene.tokens[0].altitude = 30;
  s.combat.round += 600;
  beginTurn(
    s,
    c.id,
    () => 1,
    () => 3,
  );
  syncEffectState(s);
  expect(c.hp.current).toBe(51);
  expect(c.flight.active).toBe(false);
});

function armed(id: string) {
  const ctx = setup(),
    { s, c, dm, a, enemy } = ctx;
  const item = wornTemplate(id),
    base = itemCatalog.find((x) => x.item.id === (id === 'arrow-slaying' ? 'longbow' : id))!;
  c.inventory = [item];
  c.weapons = [];
  if (base.weapon) c.weapons = [{ ...structuredClone(base.weapon), equipped: true }];
  if (id === 'oathbow') c.inventory.push(wornTemplate('arrows'));
  if (id === 'dwarven-thrower') c.ancestry = 'Dwarf';
  if (id === 'sun-blade') item.lit = true;
  if (id === 'hammer-thunderbolts')
    c.inventory.push(wornTemplate('ogre-power'), wornTemplate('giant-hill'));
  const attack = (mode = 'normal', natural = 15, n = 2, spend = 0, immune = false) => {
    const input = sheetActionSchema.parse({
      kind: 'weapon',
      key: c.weapons[0]?.id ?? id,
      mode: 'normal',
      characterId: c.id,
      requestId: randomUUID(),
      targeted: true,
      targetIds: [enemy.id],
      combatRevision: s.combat.revision,
      ammoId: id === 'arrow-slaying' ? id : 'arrows',
      strike: { mode, spend, immune },
    });
    submitAction(
      s,
      dm,
      input,
      () => natural,
      (m) => Math.min(n, m),
    );
    return s.chat.find((e) => e.id === input.requestId);
  };
  const control = (name: string) =>
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        kind: 'item',
        key: 'arm:' + name + ':' + id,
        mode: 'normal',
        characterId: c.id,
        requestId: randomUUID(),
        combatRevision: s.combat.revision,
      }),
      () => 15,
      () => 2,
    );
  const reset = () => {
    a.action = true;
    a.bonus = true;
    a.attackAction = false;
    a.attacks = 1;
  };
  return { ...ctx, attack, item, control, reset };
}
it('has 21 independent strike templates', () =>
  expect(itemCatalog.filter((x) => x.item.arsenal)).toHaveLength(21));
it.each(itemCatalog.filter((x) => x.item.arsenal).map((x) => x.item.id))(
  'uses the combat pipeline and saves %s',
  (id) => {
    const { attack, item, s, enemy } = armed(id),
      ram = id === 'ring-ram';
    attack(ram ? 'ram' : 'normal', 15, 2, ram ? 1 : 0);
    expect(enemy.hp.current).toBeLessThan(100);
    expect(item.arsenal).toBeDefined();
    campaignSchema.parse(s);
  },
);
it('does not spend a staff charge until a hit, restores at dawn', () => {
  const { s, c, attack, item, reset, enemy, dm } = armed('staff-striking');
  attack('normal', 1, 2, 3);
  expect(item.armState?.remaining).toBe(10);
  reset();
  attack('normal', 15, 2, 3);
  expect(item.armState?.remaining).toBe(7);
  expect(enemy.hp.current).toBe(89);
  s.combat.active = false;
  manageCharacter(s, dm, manageSchema.parse({ kind: 'dawn', requestId: randomUUID() }), () => 2);
  expect(c.inventory[0].armState?.remaining).toBe(10);
});
it('arms once, survives a miss and poisons just one victim', () => {
  const { s, control, attack, reset, item } = armed('dagger-venom');
  control('arm');
  reset();
  attack('normal', 1);
  expect(s.combat.effects.some((e) => e.tags.includes('arm-' + item.id))).toBe(true);
  reset();
  attack();
  expect(s.combat.effects.filter((e) => e.condition === 'poisoned')).toHaveLength(1);
  reset();
  attack();
  expect(s.combat.effects.filter((e) => e.condition === 'poisoned')).toHaveLength(1);
});
it('slays low HP targets after damage but only on the correct type', () => {
  const { enemy, attack } = armed('mace-disruption');
  enemy.creatureType = 'fiend';
  enemy.hp.current = 31;
  attack();
  expect(enemy.lifeState).toBe('dead');
});
it('uses a charge only for a critical kill under 100 hp', () => {
  const { enemy, attack, item, reset } = armed('nine-lives');
  attack('normal', 20);
  expect(enemy.lifeState).not.toBe('dead');
  expect(item.armState?.remaining).toBe(3);
  reset();
  attack('normal', 20);
  expect(enemy.lifeState).toBe('dead');
  expect(item.armState?.remaining).toBe(2);
});
it('stacks wounds and caps magical healing until rest', () => {
  const { enemy, c, s, attack, reset } = armed('sword-wounding');
  attack();
  reset();
  attack();
  expect(s.combat.effects[0].wound?.stacks).toBe(1);
  beginTurn(s, c.id);
  attack();
  expect(s.combat.effects[0].wound?.stacks).toBe(2);
  beginTurn(
    s,
    enemy.id,
    () => 1,
    () => 1,
  );
  expect(enemy.hp.current).toBe(92);
  receiveHealing(s, enemy, 50);
  expect(enemy.hp.current).toBe(92);
});
it('scales arrow by target and save', () => {
  const { attack, enemy } = armed('arrow-slaying');
  enemy.creatureType = 'dragon';
  attack();
  expect(enemy.hp.current).toBe(86);
});
it('returns a thrown weapon after a miss and adds two dice against giants', () => {
  const { item, attack, enemy, reset } = armed('dwarven-thrower');
  enemy.creatureType = 'giant';
  attack('throw', 1);
  expect(item.equipped).toBe(true);
  reset();
  attack('throw');
  expect(enemy.hp.current).toBe(91);
});
it('grants aura to the owner', () => {
  const { s, c } = armed('holy-avenger');
  expect(magicAura(s, c)).toBe(true);
});
it('ignores a non-natural critical for life steal and applies the rolled amount on twenty', () => {
  const { attack, c, reset } = armed('life-stealer');
  attack();
  expect(c.hp.temp).toBe(0);
  reset();
  attack('normal', 20);
  expect(c.hp.temp).toBe(6);
});
it('spends bonus rather than Attack on speed and dance', () => {
  for (const [id, m] of [
    ['scimitar-speed', 'bonus'],
    ['dancing-sword', 'dance'],
  ]) {
    const { a, attack } = armed(id);
    attack(m);
    expect(a.action).toBe(true);
    expect(a.bonus).toBe(false);
  }
});
it('binds oath and gets advantage against the marked enemy', () => {
  const { attack, item, enemy } = armed('oathbow');
  const e = attack('mark');
  expect(item.armState?.mark).toBe(enemy.id);
  expect(e?.roll?.mode).toBe('advantage');
  expect(enemy.hp.current).toBe(92);
});
it('offers a nonlethal exception to vorpal', () => {
  const { attack, enemy } = armed('vorpal-sword');
  attack('normal', 20, 2, 0, true);
  expect(enemy.hp.current).toBe(81);
  expect(enemy.lifeState).not.toBe('dead');
});

it('halves the slaying dice on a successful save', () => {
  const { attack, enemy } = armed('arrow-slaying');
  enemy.creatureType = 'dragon';
  attack('normal', 15, 20);
  expect(enemy.hp.current).toBe(62);
});
it('keeps giant damage on a save but not prone', () => {
  const { attack, enemy, s } = armed('giant-slayer');
  enemy.creatureType = 'giant';
  attack('normal', 15, 20);
  expect(enemy.hp.current).toBe(79);
  expect(s.combat.effects.some((e) => e.condition === 'prone')).toBe(false);
});
it('stuns both nearby creatures on a hammer blast', () => {
  const { attack, s, item } = armed('hammer-thunderbolts');
  attack('blast');
  expect(item.armState?.remaining).toBe(4);
  expect(s.combat.effects.filter((e) => e.condition === 'stunned')).toHaveLength(2);
});
it('weakens a victim for an hour', () => {
  const { attack, s, item } = armed('staff-withering');
  attack('normal', 15, 2, 1);
  expect(item.armState?.remaining).toBe(2);
  expect(s.combat.effects.some((e) => e.tags.includes('strike-weak'))).toBe(true);
});
it('burns out striking on a final 1', () => {
  const { attack, c, item } = armed('staff-striking');
  item.arsenal!.max = 1;
  attack('normal', 15, 1, 1);
  expect(item.armState?.broken).toBe(true);
  expect(c.weapons[0].attackBonus).toBe(0);
});
it('controls both light radii', () => {
  const { control, item } = armed('sun-blade');
  control('more');
  expect(item.features.find((f) => f.light)?.light).toMatchObject({ bright: 20, dim: 20 });
});
it('hits an intervening creature on a missed javelin', () => {
  const { attack, s, enemy, item } = armed('javelin-lightning');
  const x = structuredClone(enemy);
  x.id = 'other';
  s.characters.push(x);
  const t = s.scene.tokens.find((t) => t.id === enemy.id)!;
  s.scene.tokens.push({ ...t, id: x.id, x: 552 });
  t.x = 600;
  attack('line', 1);
  expect(x.hp.current).toBe(92);
  expect(enemy.hp.current).toBe(100);
  expect(item.equipped).toBe(false);
});
it('requires dwarven ancestry', () => {
  const { attack, c } = armed('dwarven-thrower');
  c.ancestry = 'Elf';
  expect(() => attack('throw')).toThrow(/pochodzenie/);
});
it('uses all prepared effects once', () => {
  const { attack, item, control, reset, enemy } = armed('dagger-venom');
  item.arsenal!.rules.push({ ...item.arsenal!.rules[0], status: 'none', damage: 'fire' });
  control('arm');
  reset();
  attack();
  expect(enemy.hp.current).toBe(89);
  reset();
  attack();
  expect(enemy.hp.current).toBe(86);
});

it('recharges a fixed one at dawn', () => {
  const { control, s, c, dm } = armed('dagger-venom');
  control('arm');
  s.combat.active = false;
  manageCharacter(s, dm, manageSchema.parse({ kind: 'dawn', requestId: randomUUID() }), () => 2);
  expect(c.inventory[0].armState?.remaining).toBe(1);
});
it('recalls the dancing sword without a target', () => {
  const { control, attack, reset, item } = armed('dancing-sword');
  attack('dance');
  reset();
  control('recall');
  expect(item.armState?.dances).toBe(0);
});
import { specialAction } from '../src/server/activities';
import { tickTravel } from '../src/server/travel';
function journeyTest(id: string) {
  const ctx = setup(),
    { s, c, dm, a } = ctx,
    item = wornTemplate(id);
  c.inventory = [item];
  const act = (op = 'toggle', extra: object = {}) =>
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        kind: 'item',
        characterId: c.id,
        key: 'travel',
        requestId: randomUUID(),
        mode: 'normal',
        travel: { op, id, ...extra },
        combatRevision: s.combat.revision,
      }),
      () => 12,
      () => 3,
    );
  const move = () => {
    a.moved = 0;
    spendMovement(s, c.id, { x: 504, y: 504 }, { x: 504, y: 552 });
    return a.moved;
  };
  const tick = (n: number) => tickTravel(s, c, n, () => 3);
  const speed = () => effectiveSpeed(c, s.combat);
  const token = s.scene.tokens.find((t) => t.id === c.id)!;
  return { ...ctx, act, move, item, tick, speed, token };
}
it.each(itemCatalog.filter((e) => e.item.travel).map((e) => e.item.id))(
  'uses travel template %s on a live character',
  (id) => {
    const { item, act, s, c, move } = journeyTest(id);
    if (item.travel!.cost !== 'passive') act();
    else act('terrain', { surface: 'snow', hooves: true });
    syncEffectState(s);
    if (!item.travel!.flags.includes('levitate')) expect(move()).toBeGreaterThan(0);
    expect(
      campaignSchema.parse(s).characters.find((v) => v.id === c.id)?.inventory[0].travel,
    ).toEqual(item.travel);
  },
);
it('charges swim, climb and rough terrain only when applicable', () => {
  const { act, c, move } = journeyTest('gloves-swimming');
  for (const surface of ['water', 'climb']) {
    act('terrain', { surface });
    expect(move()).toBe(5);
    c.inventory[0].equipped = false;
    expect(move()).toBe(10);
    c.inventory[0].equipped = true;
  }
  act('terrain', { surface: 'snow' });
  expect(move()).toBe(10);
  c.inventory = [wornTemplate('boots-winter')];
  expect(move()).toBe(5);
  act('terrain', { surface: 'rough' });
  expect(move()).toBe(10);
});
it('checks load at both broom thresholds and keeps altitude', () => {
  const { act, token, s, c, speed } = journeyTest('broom-flying');
  act('terrain', { amount: 401 });
  expect(() => act()).toThrow(/udźwig/);
  act('terrain', { amount: 200 });
  act();
  token.altitude = 30;
  syncEffectState(s);
  expect(token.altitude).toBe(30);
  expect(speed()).toBe(50);
  act('terrain', { amount: 201 });
  expect(speed()).toBe(30);
  expect(c.flight.active).toBe(true);
});
it.each([
  [200, 80],
  [400, 60],
  [600, 40],
  [800, 30],
])('slows a carpet at %i lb', (w, v) => {
  const { act, speed } = journeyTest('carpet-' + w);
  act();
  expect(speed()).toBe(v);
  act('terrain', { amount: w + 1 });
  expect(speed()).toBe(v / 2);
  expect(() => act('terrain', { amount: w * 2 + 1 })).toThrow(/udźwig/);
});
it('requires a hood action to swim and breathe underwater', () => {
  const { a, s, act, speed } = journeyTest('cloak-manta');
  act('terrain', { surface: 'water' });
  act();
  expect(a.action).toBe(false);
  expect(speed()).toBe(60);
  act('breath');
  expect(s.chat.at(-1)?.text).toContain('swobodnie');
});
it('distinguishes swimming and walking on another liquid', () => {
  const { act, c, speed, move } = journeyTest('ring-swim');
  act('terrain', { surface: 'water' });
  expect(speed()).toBe(40);
  expect(move()).toBe(5);
  act('terrain', { surface: 'liquid' });
  expect(() => move()).toThrow(/cieczy/);
  c.inventory = [wornTemplate('ring-water')];
  expect(move()).toBe(5);
});
it('distinguishes spider gear, slippery walls and web restraints', () => {
  const { act, c, move, s } = journeyTest('slippers-spider');
  act('terrain', { surface: 'wall' });
  expect(move()).toBe(5);
  act('terrain', { surface: 'slick' });
  expect(() => move()).toThrow(/przyczepności/);
  c.inventory = [wornTemplate('cloak-arachnida')];
  expect(move()).toBe(5);
  expect(itemSpell(c.inventory[0], 'web')?.targeting.sizeFeet).toBe(40);
  expect(addCondition(s, c.id, 'restrained', 'Web', c.id, null, 1, null, 13, 'end', ['web'])).toBe(
    false,
  );
  expect(addCondition(s, c.id, 'restrained', 'Rope')).toBe(true);
});
it('descends 60 feet per turn with no fall damage', () => {
  const { s, c, token, tick } = journeyTest('ring-feather');
  const hp = c.hp.current;
  specialAction(
    s,
    c,
    'fall',
    'action',
    [],
    () => 2,
    '',
    () => 6,
    true,
    150,
  );
  expect(token.altitude).toBe(90);
  tick(1);
  expect(token.altitude).toBe(30);
  tick(1);
  expect(token.altitude).toBe(0);
  expect(c.hp.current).toBe(hp);
});
it('limits levitation to vertical movement and lands on concentration loss', () => {
  const { act, token, s, c, move } = journeyTest('boots-levitation');
  act();
  expect(() => move()).toThrow(/pionowy/);
  spendMovement(s, c.id, token, { ...token, altitude: 20 });
  token.altitude = 20;
  endConcentration(s, c.id);
  expect(token.altitude).toBe(0);
  expect(c.flight.active).toBe(false);
});
it('spends a minute per short flight and restores after 12 idle hours', () => {
  const { act, item, tick } = journeyTest('winged-boots');
  act();
  tick(2);
  act();
  expect(item.journey?.spent).toBe(10);
  tick(7199);
  expect(item.journey?.spent).toBe(10);
  tick(1);
  expect(item.journey?.spent).toBe(0);
});
it('descends at 30 feet when winged boots expire', () => {
  const { act, token, tick } = journeyTest('winged-boots');
  act();
  token.altitude = 80;
  tick(2400);
  expect(token.altitude).toBe(50);
  tick(2);
  expect(token.altitude).toBe(0);
});
it('uses DM time to expire wings then waits the rolled hours', () => {
  const { s, dm, act, item } = journeyTest('wings-flying');
  act();
  s.combat.active = false;
  const time = (minutes: number) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({ kind: 'time', requestId: randomUUID(), minutes }),
      () => 3,
    );
  time(60);
  expect(item.journey?.wait).toBe(1800);
  expect(() => act()).toThrow(/odnowy/);
  time(180);
  act();
  expect(item.journey?.on).toBe(true);
});
it('tracks 100 rounds across speed bursts and restores on long rest', () => {
  const { s, dm, c, act, a, tick, speed, item } = journeyTest('boots-speed');
  act();
  expect(a.bonus).toBe(false);
  expect(speed()).toBe(60);
  tick(99);
  expect(speed()).toBe(60);
  tick(1);
  expect(speed()).toBe(30);
  expect(() => act()).toThrow(/odnowy/);
  s.combat.active = false;
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'rest',
      characterId: c.id,
      rest: 'long',
      requestId: randomUUID(),
      revision: c.revision,
    }),
    () => 3,
  );
  expect(item.journey?.spent).toBe(0);
});

it('speed boots impose disadvantage on the actual opportunity roll', () => {
  const { s, c, dm, enemy, act } = journeyTest('boots-speed');
  enemy.weapons = structuredClone(c.weapons);
  act();
  spendMovement(s, c.id, { x: 504, y: 504 }, { x: 408, y: 504 });
  const o = s.combat.opportunities![0];
  submitAction(
    s,
    dm,
    sheetActionSchema.parse({
      kind: 'weapon',
      key: 'knife',
      mode: 'normal',
      targeted: true,
      targetIds: [c.id],
      opportunityId: o.id,
      characterId: enemy.id,
      requestId: randomUUID(),
      combatRevision: s.combat.revision,
    }),
    () => 12,
    () => 1,
  );
  expect(s.chat.find((e) => e.action?.characterId === enemy.id)?.roll?.mode).toBe('disadvantage');
});
it('rolls against gases with advantage only when attuned', () => {
  const { s, act, item } = journeyTest('necklace-adaptation');
  act('gas', { amount: 13 });
  expect(s.chat.at(-1)?.roll?.mode).toBe('advantage');
  item.attuned = false;
  act('gas');
  expect(s.chat.at(-1)?.roll?.mode).toBe('normal');
});
it('uses the winter clothing threshold and protects at minus 50', () => {
  const { s, c, act } = journeyTest('boots-winter');
  act('cold', { amount: 100, heavy: true });
  expect(s.chat.at(-1)?.text).toContain('−100');
  c.inventory = [wornTemplate('ring-warmth')];
  act('cold', { amount: 50 });
  expect(s.chat.at(-1)?.text).toContain('−50');
});
it('uses hoof speed and ignores difficult terrain for zephyr', () => {
  const { c, act, speed, move, s } = journeyTest('shoes-speed');
  expect(speed()).toBe(30);
  act('terrain', { surface: 'rough', hooves: true });
  expect(speed()).toBe(60);
  c.inventory = [wornTemplate('shoes-zephyr')];
  expect(move()).toBe(5);
  act('march', { amount: 12 });
  expect(s.chat.at(-1)?.text).toContain('12 h');
});
it('moves the rope 10 feet each turn and rolls with advantage when knotted', () => {
  const { act, item, s, tick, a } = journeyTest('rope-climbing');
  act();
  expect(a.action).toBe(false);
  act('knots');
  expect(() => act('extend', { amount: 60 })).toThrow(/długość/);
  act('extend', { amount: 40 });
  expect(item.journey?.length).toBe(10);
  expect(a.bonus).toBe(false);
  tick(3);
  expect(item.journey?.length).toBe(40);
  act('tie');
  act('climb');
  expect(s.chat.at(-1)?.roll?.mode).toBe('advantage');
});
it('ignores a declared load penalty for striding boots and multiplies both jumps', () => {
  const { act, speed, s } = journeyTest('boots-striding');
  act('terrain', { penalty: 20 });
  expect(speed()).toBe(30);
  act('jump');
  expect(s.chat.at(-1)?.text).toContain('9 stóp');
});

it('repairs rope in five-minute units but never restores a destroyed one', () => {
  const { act, tick, item, c, s } = journeyTest('rope-climbing');
  act();
  act('damage', { amount: 19 });
  tick(49);
  expect(item.journey?.damage).toBe(19);
  tick(1);
  expect(item.journey?.damage).toBe(18);
  act('damage', { amount: 2 });
  tick(100);
  expect(item.quantity).toBe(0);
  expect(item.journey?.damage).toBe(20);
  expect(c.inventory[0].equipped).toBe(false);
  campaignSchema.parse(s);
});
it('checks athletics by the movement flags without matching Polish text', () => {
  const { act, item, s } = journeyTest('gloves-swimming');
  item.bonuses[0].note = 'Ocean';
  act('swim');
  expect(s.chat.at(-1)?.roll?.bonus).toBe(5);
  act('climb');
  expect(s.chat.at(-1)?.roll?.bonus).toBe(5);
});

import { defensiveAura, freeHand } from '../src/shared/ward-rules';
import { equipmentErrors } from '../src/shared/equipment';
import { conditionSuppressed } from '../src/shared/character-extras';
import { wardTime } from '../src/server/ward';
function wardUse(ctx: ReturnType<typeof setup>, op: string, id: string, entry = '', actor = ctx.c) {
  const { s, dm } = ctx;
  submitAction(
    s,
    dm,
    sheetActionSchema.parse({
      kind: 'item',
      characterId: actor.id,
      key: id,
      requestId: randomUUID(),
      mode: 'normal',
      ward: { op, id, entry },
      combatRevision: s.combat.revision,
    }),
    () => 6,
    () => 3,
  );
}
it.each(itemCatalog.filter((e) => e.item.ward).map((e) => e.item.id))(
  'preserves ward template %s through inventory and save',
  (id) => {
    const { s, c } = setup(),
      i = wornTemplate(id);
    c.inventory = [i];
    syncEquipment(c);
    expect(
      campaignSchema.parse(s).characters.find((x) => x.id === c.id)?.inventory[0].ward,
    ).toEqual(i.ward);
  },
);
it('invulnerability retains resistance after the 100th round', () => {
  const ctx = setup(),
    { c, a } = ctx;
  c.inventory = [wornTemplate('invulnerable')];
  syncEquipment(c);
  expect(armorClass(c)).toBe(18);
  expect(damageAdjustment(c, 11, 'fire').amount).toBe(5);
  wardUse(ctx, 'activate', 'invulnerable');
  expect(a.action).toBe(false);
  expect(damageAdjustment(c, 11, 'fire').amount).toBe(0);
  expect(damageAdjustment(c, 11, 'fire', true).amount).toBe(11);
  wardTime(c, 100);
  expect(damageAdjustment(c, 11, 'cold').amount).toBe(5);
});
it('frees a shield hand until animation expires', () => {
  const ctx = setup(),
    { c, a } = ctx;
  c.inventory = [wornTemplate('animated-shield'), wornTemplate('defender')];
  expect(freeHand(c)).toBe(false);
  wardUse(ctx, 'activate', 'animated-shield');
  expect(a.bonus).toBe(false);
  expect(freeHand(c)).toBe(true);
  expect(armorClass(c)).toBe(12);
  wardTime(c, 10);
  expect(freeHand(c)).toBe(false);
});
it('turns displacement off on damage and on at next turn', () => {
  const { s, enemy, hit } = setup();
  enemy.inventory = [wornTemplate('displacement')];
  expect(hit().roll?.mode).toBe('disadvantage');
  expect(hit().roll?.mode).toBe('normal');
  beginTurn(s, enemy.id);
  expect(enemy.inventory[0].protection?.hit).toBe(false);
});
it('gives spell attack disadvantage but does not affect a knife', () => {
  const { enemy, hit } = setup();
  enemy.inventory = [wornTemplate('spellguard')];
  expect(hit(15, true).roll?.mode).toBe('disadvantage');
  expect(hit().roll?.mode).toBe('normal');
});
it('exchanges enhancement on the first defender attack', () => {
  const { s, c, dm, enemy } = armed('defender');
  const input = sheetActionSchema.parse({
    kind: 'weapon',
    key: 'defender',
    mode: 'normal',
    characterId: c.id,
    targetIds: [enemy.id],
    transfer: 2,
    combatRevision: s.combat.revision,
    requestId: randomUUID(),
  });
  submitAction(
    s,
    dm,
    input,
    () => 15,
    () => 2,
  );
  expect(armorClass(c)).toBe(12);
  expect(enemy.hp.current).toBe(97);
  beginTurn(s, c.id);
  expect(armorClass(c)).toBe(10);
});
it('suppresses an existing disease without deleting it and blocks new infections', () => {
  const { s, c } = setup();
  addCondition(s, c.id, 'poisoned', 'Choroba', null, null, 0, null, 10, 'end', ['disease']);
  c.inventory = [wornTemplate('periapt-health')];
  expect(conditionSuppressed(c, s.combat.effects[0])).toBe(true);
  expect(
    addCondition(s, c.id, 'poisoned', 'Choroba', null, null, 0, null, 10, 'end', ['disease']),
  ).toBe(false);
  c.inventory = [];
  expect(conditionSuppressed(c, s.combat.effects[0])).toBe(false);
});
it('validates robe alignment and gives spell bonuses and unarmored defense', () => {
  const { c } = setup();
  c.className = 'Wizard';
  c.alignment = 'evil';
  const dc = spellDC(c);
  c.inventory = [wornTemplate('archmagi-good')];
  expect(equipmentErrors(c)).not.toHaveLength(0);
  c.alignment = 'good';
  expect(equipmentErrors(c)).toHaveLength(0);
  expect(armorClass(c)).toBe(15);
  expect(spellDC(c)).toBe(dc + 2);
});
it('locates the closest dragon of matching color and restores at dawn', () => {
  const ctx = setup(),
    { c, s, enemy } = ctx;
  c.inventory = [wornTemplate('dragon-red')];
  enemy.creatureType = 'dragon';
  enemy.ancestry = 'red dragon';
  wardUse(ctx, 'sense', 'dragon-red');
  expect(s.chat.at(-1)?.text).toContain('5 stóp');
  expect(c.inventory[0].protection?.left).toBe(0);
  control(ctx, c, 'dawn');
  expect(c.inventory[0].protection?.left).toBe(1);
});
it('plants an aura at a fixed point and checks altitude', () => {
  const ctx = setup(),
    { s, c, enemy } = ctx;
  c.inventory = [wornTemplate('rod-alertness')];
  enemy.ownerId = c.ownerId;
  wardUse(ctx, 'activate', 'rod-alertness');
  expect(defensiveAura(s, enemy)).toBe(1);
  s.scene.tokens.find((t) => t.id === enemy.id)!.altitude = 61;
  expect(defensiveAura(s, enemy)).toBe(0);
  wardTime(c, 100);
  expect(defensiveAura(s, c)).toBe(0);
});
it('snaring reduces an actual ranged hit only once', () => {
  const ctx = armed('arrow-slaying'),
    { s, enemy, attack } = ctx;
  enemy.inventory = [wornTemplate('snaring')];
  const e = attack()!;
  expect(e.action?.wardWindow).toBe('snare');
  expect(enemy.hp.current).toBe(100);
  wardUse(ctx, 'snare', 'snaring', e.id, enemy);
  expect(enemy.hp.current).toBe(100);
  expect(e.action?.targets?.[0].applied).toBe(true);
  expect(s.combat.actors.find((x) => x.id === enemy.id)?.reaction).toBe(false);
  expect(() => wardUse(ctx, 'snare', 'snaring', e.id, enemy)).toThrow();
});
it('uses the shield bearer as the new target for forced and voluntary redirects', () => {
  for (const id of ['arrow-catcher', 'missile-attraction']) {
    const ctx = armed('arrow-slaying'),
      { s, enemy, attack } = ctx;
    const other = structuredClone(enemy);
    other.id = 'guard';
    other.inventory = [wornTemplate(id)];
    s.characters.push(other);
    s.scene.tokens.push({ ...s.scene.tokens[1], id: other.id, x: 600, y: 504 });
    s.combat.actors.push({ ...s.combat.actors[1], id: other.id });
    const e = attack()!;
    if (id === 'arrow-catcher') {
      expect(e.action?.wardWindow).toBe('intercept');
      wardUse(ctx, 'intercept', id, e.id, other);
    }
    expect(enemy.hp.current).toBe(100);
    expect(other.hp.current).toBe(id === 'arrow-catcher' ? 97 : 99);
  }
});
it('offers a scarab only after failed save against an undead source', () => {
  const ctx = charged('wand-of-binding'),
    { enemy, c, cast, s } = ctx;
  c.creatureType = 'undead';
  enemy.inventory = [wornTemplate('scarab-protection')];
  const e = cast('hold-person')!;
  expect(e.action?.wardWindow).toBe('rescue');
  wardUse(ctx, 'rescue', 'scarab-protection', e.id, enemy);
  expect(enemy.inventory[0].protection?.left).toBe(11);
  expect(s.combat.effects.some((x) => x.condition === 'paralyzed')).toBe(false);
});
it('gives a dex save reaction on fireball', () => {
  const ctx = charged('necklace-of-fireballs'),
    { enemy, cast } = ctx;
  enemy.inventory = [wornTemplate('ring-evasion')];
  const e = cast('fireball')!;
  expect(e.action?.wardWindow).toBe('rescue');
  wardUse(ctx, 'rescue', 'ring-evasion', e.id, enemy);
  expect(enemy.inventory[0].protection?.left).toBe(2);
  expect(enemy.hp.current).toBe(100 - Math.floor(e.action!.damageTotal! / 2));
});
it('tracks both absorption limits and never restores capacity when paying', () => {
  const ctx = charged('wand-of-binding'),
    { enemy, cast } = ctx;
  const rod = wornTemplate('rod-absorption');
  enemy.inventory = [rod];
  wardUse(ctx, 'initialize', rod.id, '', enemy);
  const e = cast('hold-person')!;
  control(ctx, enemy, 'absorb', rod.id, e.id);
  expect(rod.protection).toMatchObject({ left: 5, total: 5 });
  expect(e.action?.cancelled).toBe(true);
});

it('reflects hold person on a natural twenty and rolls the original DC against the attacker', () => {
  const ctx = charged('wand-of-binding'),
    { c, enemy, s, dm, item } = ctx;
  enemy.inventory = [wornTemplate('spell-turning')];
  const roll = vi.fn().mockReturnValueOnce(20).mockReturnValue(2);
  const input = sheetActionSchema.parse({
    kind: 'spell',
    key: 'hold-person',
    slotLevel: 2,
    slotSource: 'item',
    itemId: item.id,
    mode: 'normal',
    targetIds: [enemy.id],
    characterId: c.id,
    combatRevision: s.combat.revision,
    requestId: randomUUID(),
  });
  submitAction(s, dm, input, roll, () => 3);
  const act = s.chat.find((e) => e.id === input.requestId)?.action;
  expect(act?.reflected).toBe(true);
  expect(act?.targets?.[0].id).toBe(c.id);
  expect(
    s.combat.checks.filter((h) => h.entryId === input.requestId).map((h) => h.success),
  ).toEqual([true, false]);
});
it('uses rod energy without replenishing absorption capacity or touching slots', () => {
  const ctx = setup(),
    { c, enemy, s, dm } = ctx,
    rod = wornTemplate('rod-absorption');
  c.inventory = [rod];
  c.spells = [structuredClone(spellLibrary.find((x) => x.id === 'magic-missile')!)];
  c.slots[0] = { max: 2, remaining: 0 };
  wardUse(ctx, 'initialize', rod.id);
  const input = sheetActionSchema.parse({
    kind: 'spell',
    key: 'magic-missile',
    slotLevel: 1,
    energyId: rod.id,
    mode: 'normal',
    targetIds: [enemy.id, enemy.id, enemy.id],
    characterId: c.id,
    combatRevision: s.combat.revision,
    requestId: randomUUID(),
  });
  submitAction(
    s,
    dm,
    input,
    () => 12,
    () => 3,
  );
  expect(rod.protection).toMatchObject({ left: 2, total: 3 });
  expect(c.slots[0].remaining).toBe(0);
});
it('grants the alert rod spells for free', () => {
  const { cast, item } = charged('rod-alertness');
  for (const key of [
    'detect-magic',
    'detect-poison-and-disease',
    'detect-evil-and-good',
    'see-invisibility',
  ])
    cast(key);
  expect(item.charges?.remaining).toBe(1);
});

it('mithral removes plate speed and stealth penalties without removing armor AC', () => {
  const { s, c, dm } = setup();
  c.ancestry = 'human';
  c.inventory = [wornTemplate('plate')];
  function stealth() {
    const requestId = randomUUID();
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        kind: 'skill',
        key: 'stealth',
        requestId,
        mode: 'normal',
        characterId: c.id,
        combatRevision: s.combat.revision,
      }),
      () => 12,
      () => 3,
    );
    return s.chat.find((e) => e.id === requestId)?.roll?.mode;
  }
  expect(effectiveSpeed(c, s.combat)).toBe(20);
  expect(stealth()).toBe('disadvantage');
  c.inventory = [wornTemplate('mithral-plate')];
  syncEquipment(c);
  expect(armorClass(c)).toBe(18);
  expect(effectiveSpeed(c, s.combat)).toBe(30);
  expect(stealth()).toBe('normal');
});
it('arrow catching AC applies to ranged attacks but not melee', () => {
  const { enemy, attack } = armed('arrow-slaying');
  enemy.inventory = [wornTemplate('arrow-catcher')];
  expect(attack('normal', 11)?.action?.outcome).toBe('miss');
  const ctx = setup();
  ctx.enemy.inventory = [wornTemplate('arrow-catcher')];
  expect(ctx.hit(11).action?.outcome).toBe('applied');
});
it('allows the DM to decline a glove reaction without spending it', () => {
  const { s, dm, enemy, attack } = armed('arrow-slaying');
  enemy.inventory = [wornTemplate('snaring')];
  const e = attack()!;
  actionDecision(
    s,
    dm,
    decisionSchema.parse({ kind: 'finish', id: e.id, requestId: randomUUID() }),
    () => 12,
    () => 3,
  );
  expect(enemy.hp.current).toBe(98);
  expect(s.combat.actors.find((x) => x.id === enemy.id)?.reaction).toBe(true);
});

it('spends the last scarab charge once and removes the exhausted item', () => {
  const ctx = charged('wand-of-binding'),
    { c, enemy, cast } = ctx;
  c.creatureType = 'undead';
  const i = wornTemplate('scarab-protection');
  i.ward!.max = 1;
  enemy.inventory = [i];
  const e = cast('hold-person')!;
  wardUse(ctx, 'rescue', i.id, e.id, enemy);
  expect(i.quantity).toBe(0);
  expect(() => wardUse(ctx, 'rescue', i.id, e.id, enemy)).toThrow();
});
it('rejects absorption beyond lifetime capacity even with an empty rod', () => {
  const ctx = charged('wand-of-binding'),
    { enemy, cast } = ctx,
    rod = wornTemplate('rod-absorption');
  enemy.inventory = [rod];
  wardUse(ctx, 'initialize', rod.id, '', enemy);
  rod.protection!.left = 0;
  rod.protection!.total = 49;
  const e = cast('hold-person')!;
  expect(() => control(ctx, enemy, 'absorb', rod.id, e.id)).toThrow();
  expect(rod.protection?.total).toBe(49);
});
it('prevents a second redirect once the bearer is the target and checks vertical range', () => {
  const ctx = armed('arrow-slaying'),
    { s, enemy, attack } = ctx;
  const other = structuredClone(enemy);
  other.id = 'guard';
  other.inventory = [wornTemplate('arrow-catcher')];
  s.characters.push(other);
  s.scene.tokens.push({ ...s.scene.tokens[1], id: other.id, altitude: 20 });
  s.combat.actors.push({ ...s.combat.actors[1], id: other.id });
  const e = attack()!;
  expect(e.action?.wardWindow).toBeUndefined();
  expect(enemy.hp.current).toBe(98);
});

import { advanceItemSummons } from '../src/server/entity-lifecycle';
import { invocationAura, commandsElement } from '../src/shared/attack-conditions';
function bondTest(id: string) {
  const ctx = setup(),
    { s, c, dm } = ctx;
  const gear = structuredClone(itemCatalog.find((x) => x.item.id === id)!.item);
  gear.equipped = gear.attuned = true;
  gear.location = 'equipment';
  c.inventory = [gear];
  const act = (kind = 'calling', value = 3, targetId = id) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        kind,
        characterId: c.id,
        targetId,
        itemId: id,
        requestId: randomUUID(),
        revision: c.revision,
        name: 'Pilnuj miejsca',
      }),
      (sides) => Math.min(value, sides),
    );
  return { ...ctx, gear, act };
}
for (const { item } of itemCatalog.filter((x) => x.item.calling?.bond))
  it('calls and saves ' + item.id, () => {
    const { s, c, gear, act } = bondTest(item.id);
    if (item.id === 'pipes-rats') c.proficiencies.tools.push('Flet');
    if (gear.calling?.bond?.buildDays) {
      s.combat.active = false;
      c.money.gp = 100000;
      c.slots[4] = { max: 2, remaining: 2 };
      act();
      expect(c.money.gp).toBe(100000 - gear.calling.bond.gold);
      expect(() => act()).toThrow();
      advanceItemSummons(s, gear.calling.bond.buildDays * 14400);
    }
    const id = act();
    expect(s.characters.find((x) => x.id === id)?.summon?.parentId).toBe(c.id);
    expect(s.scene.tokens.some((x) => x.id === id)).toBe(true);
    expect(campaignSchema.parse(s).characters.length).toBe(s.characters.length);
    if (gear.calling!.bond!.consume) expect(gear.quantity).toBe(0);
  });
it('rolls one group, no duplicate positions, one cost and seven day cooldown', () => {
  const { act, s, a, gear } = bondTest('valhalla-iron');
  act('calling', 4);
  const pets = s.characters.filter((p) => p.summon);
  expect(pets.length).toBe(24);
  expect(a.action).toBe(false);
  expect(new Set(s.scene.tokens.map((t) => t.x + ',' + t.y)).size).toBe(s.scene.tokens.length);
  expect(s.combat.actors.length).toBe(26);
  advanceItemSummons(s, 600);
  expect(s.characters.length).toBe(2);
  advanceItemSummons(s, 7 * 14400 - 601);
  expect(gear.calling?.remaining).toBe(0);
  advanceItemSummons(s, 1);
  expect(gear.calling?.remaining).toBe(1);
});
it('draws independent forms, orders them and clears the bag at dawn', () => {
  const { act, s, a, gear } = bondTest('bag-gray');
  const id = act('calling', 1)!;
  act('order', 1, id);
  expect(a.bonus).toBe(false);
  a.action = true;
  act('calling', 8);
  a.action = true;
  act('calling', 4);
  expect(s.characters.slice(2).map((p) => p.name)).toEqual(['Łasica', 'Olbrzymi jeleń', 'Dzik']);
  expect(() => act()).toThrow();
  s.combat.active = false;
  act('dawn');
  expect(s.characters.length).toBe(2);
  expect(gear.calling?.remaining).toBe(3);
});
it('loses elemental control but dismisses a djinni on a broken bond', () => {
  for (const key of ['vessel-fire', 'djinni-ring']) {
    const { s, c, dm, act } = bondTest(key);
    const id = act();
    expect(c.concentration).toBeTruthy();
    endConcentration(s, c.id);
    const pet = s.characters.find((p) => p.id === id);
    if (key === 'djinni-ring') expect(pet).toBeUndefined();
    else {
      expect(pet?.ownerId).toBe(dm.id);
      expect(pet?.summon?.itemSource).toBe('unbound');
    }
  }
});
it('returns a python with a bonus action or shatters its staff on death', () => {
  const { act, s, a, gear } = bondTest('python-staff');
  const id = act()!;
  act('dismiss', 3, id);
  expect(a.bonus).toBe(false);
  expect(gear.calling?.remaining).toBe(1);
  a.action = true;
  const next = act();
  const pet = s.characters.find((p) => p.id === next)!;
  receiveDamage(s, pet, 60);
  expect(gear.quantity).toBe(0);
  expect(s.characters.includes(pet)).toBe(false);
});
it('bat concentration restores original form', () => {
  const { act, c, s } = bondTest('bat-cloak');
  act('transformation');
  expect(c.flight.active).toBe(true);
  endConcentration(s, c.id);
  expect(c.wildShape).toBeNull();
});
it('applies aligned light and burns only while lit', () => {
  const { s, c, enemy, gear, act } = bondTest('candle-good');
  c.alignment = 'good';
  enemy.alignment = 'evil';
  act('light');
  expect(invocationAura(s, c.id)).toBe(true);
  expect(invocationAura(s, enemy.id)).toBe(false);
  advanceItemSummons(s, 2399);
  expect(gear.quantity).toBe(1);
  advanceItemSummons(s, 1);
  expect(invocationAura(s, c.id)).toBe(false);
  expect(gear.quantity).toBe(0);
});
it('elemental ring uses matching targets and shared charge pool', () => {
  const { c, enemy, gear } = bondTest('command-fire-awakened');
  enemy.creatureType = 'elemental';
  enemy.ancestry = 'fire';
  expect(commandsElement(c, enemy)).toBe(true);
  enemy.ancestry = 'earth';
  expect(commandsElement(c, enemy)).toBe(false);
  expect(itemPools(gear)).toHaveLength(1);
  expect(itemPowers(gear)).toHaveLength(4);
  expect(damageAdjustment(c, 10, 'fire', true).amount).toBe(0);
});

it('pipes require training and pay both actions for three swarms', () => {
  const { s, c, dm, gear, act, a } = bondTest('pipes-rats');
  c.proficiencies.tools = [];
  expect(() => act()).toThrow(/biegłość/);
  c.proficiencies.tools = ['Flet'];
  manageCharacter(
    s,
    dm,
    manageSchema.parse({
      kind: 'calling',
      characterId: c.id,
      targetId: gear.id,
      requestId: randomUUID(),
      amount: 3,
    }),
    () => 1,
  );
  expect(gear.calling?.remaining).toBe(0);
  expect(a.action || a.bonus).toBe(false);
  expect(s.characters.filter((x) => x.summon?.controllerId === dm.id)).toHaveLength(3);
  s.combat.active = false;
  act('dawn', 2);
  expect(gear.calling?.remaining).toBe(2);
});
it('hostile berserkers go to DM without required training', () => {
  const { s, c, dm, act } = bondTest('valhalla-brass');
  c.ownerId = 'player';
  c.proficiencies.weapons = [];
  const id = act();
  expect(s.characters.find((p) => p.id === id)?.ownerId).toBe(dm.id);
});
it('efreet disposition persists and a hostile one disappears in five rounds', () => {
  const { s, act, gear } = bondTest('efreet-bottle');
  act('calling', 5);
  expect(gear.calling?.bond?.result).toBe(5);
  advanceItemSummons(s, 5);
  expect(s.characters.length).toBe(2);
  advanceItemSummons(s, 14400);
  expect(gear.calling?.remaining).toBe(0);
});
it('golem manual punishes unqualified reading without spending construction gold', () => {
  const { s, c, act } = bondTest('manual-clay');
  s.combat.active = false;
  c.slots = [];
  c.money.gp = 65000;
  c.hp.current = c.hp.max = 50;
  act();
  expect(c.hp.current).toBe(32);
  expect(c.money.gp).toBe(65000);
});
