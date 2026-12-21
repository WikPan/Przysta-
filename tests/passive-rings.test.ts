import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { blankCharacter, spellLibrary } from '../src/shared/characters';
import { itemCatalog } from '../src/shared/item-catalog';
import { immunityReason } from '../src/shared/character-extras';
import { movementTrace } from '../src/shared/movement';
import { effectiveSpeed } from '../src/shared/effects';
import { mentalKinds, mentalWardReason } from '../src/shared/mind-ward';
import { syncMindRings } from '../src/server/mind-rings';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import {
  addCondition,
  isIncapacitated,
  movementAllowed,
  spendMovement,
} from '../src/server/combat-rules';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { submitAction } from '../src/server/action-workflow';
import { sheetActionSchema } from '../src/server/character-actions';
import { campaignSchema } from '../src/shared/model';
import { assembleItem, unpackItem } from '../src/shared/item-blueprint';
import { attackConditions } from '../src/shared/attack-conditions';
function fixture(id = 'ring-free-action') {
  const s = createCampaign(),
    dm = s.identities[0],
    c = blankCharacter('lira', 'lira', 'Lira'),
    other = blankCharacter('kobold-1', 'dm', 'Cel');
  s.characters = [c, other];
  s.combat.active = false;
  s.settings.reviewRolls = false;
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  const ring = structuredClone(itemCatalog.find((x) => x.item.id === id)!.item);
  ring.equipped = ring.attuned = true;
  ring.location = 'equipment';
  c.inventory = [ring];
  const action = (ringMode: string, more: object = {}) =>
    manageCharacter(
      s,
      dm,
      manageSchema.parse({
        kind: 'mindRing',
        ringMode,
        characterId: c.id,
        itemId: ring.id,
        requestId: randomUUID(),
        ...more,
      }),
      () => 3,
    );
  const start = () => {
    combatCommand(
      s,
      dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: s.combat.revision,
        kind: 'start',
        tokenIds: [c.id, other.id],
      }),
      () => 15,
      () => 3,
    );
    s.combat.currentId = c.id;
  };
  return { s, c, other, ring, dm, action, start };
}
for (const condition of ['paralyzed', 'restrained', 'slowed'] as const)
  it('blocks only magical ' + condition, () => {
    const { s, c, ring } = fixture();
    expect(immunityReason(c, condition, ['spell-effect'])).toBeTruthy();
    expect(immunityReason(c, condition, [])).toBeNull();
    expect(
      addCondition(s, c.id, condition, 'Magia', null, null, 1, null, 10, 'end', ['spell-effect']),
    ).toBe(false);
    expect(addCondition(s, c.id, condition, 'Zwykły efekt')).toBe(true);
    ring.attuned = false;
    expect(immunityReason(c, condition, ['spell-effect'])).toBeNull();
  });
it('suppresses an existing magical paralysis without deleting it and restores it on removal', () => {
  const { s, c, ring, start } = fixture();
  start();
  ring.attuned = false;
  addCondition(s, c.id, 'paralyzed', 'Hold Person', null, null, 10, null, 10, 'end', [
    'spell-effect',
  ]);
  expect(isIncapacitated(s, c.id)).toBe(true);
  ring.attuned = true;
  expect(isIncapacitated(s, c.id)).toBe(false);
  expect(() => movementAllowed(s, c.id)).not.toThrow();
  expect(attackConditions(s, 'kobold-1', c.id, 'normal', true).mode).toBe('normal');
  expect(s.combat.effects.some((e) => e.condition === 'paralyzed')).toBe(true);
  ring.equipped = false;
  expect(isIncapacitated(s, c.id)).toBe(true);
});
it('preserves ordinary grapples, poison paralysis and stunned conditions', () => {
  const { s, c, start } = fixture();
  start();
  addCondition(s, c.id, 'grappled', 'Chwyt');
  expect(() => movementAllowed(s, c.id)).toThrow();
  expect(immunityReason(c, 'stunned', ['spell-effect'])).toBeNull();
});
it('ignores magical slow but still applies nonmagical speed loss', () => {
  const { s, c, ring } = fixture();
  ring.attuned = false;
  addCondition(s, c.id, 'slowed', 'Magia', null, null, 10, null, 10, 'end', ['spell-effect']);
  expect(effectiveSpeed(c, s.combat)).toBe(c.speed - 10);
  ring.attuned = true;
  expect(effectiveSpeed(c, s.combat)).toBe(c.speed);
  addCondition(s, c.id, 'slowed', 'Rana');
  expect(effectiveSpeed(c, s.combat)).toBe(c.speed - 10);
});
it('removes difficult terrain cost while preserving hazard travel', () => {
  const { s } = fixture();
  s.combat.concentrations.push({
    id: 'spikes',
    actorId: 'kobold-1',
    label: 'Kolce',
    spellId: 'spike-growth',
    targetIds: [],
    area: { shape: 'circle', x: 240, y: 240, sizeFeet: 20, angle: 0, widthFeet: 5 },
    expiresRound: null,
    tags: ['spike-growth'],
  });
  const normal = movementTrace(s.scene, s.combat, { x: 192, y: 240 }, { x: 288, y: 240 });
  const free = movementTrace(
    s.scene,
    s.combat,
    { x: 192, y: 240 },
    { x: 288, y: 240 },
    false,
    true,
  );
  expect(normal.cost).toBe(20);
  expect(free.cost).toBe(10);
  expect(free.zones).toEqual(normal.zones);
});
for (const kind of mentalKinds.filter((k) => k !== 'telepathy'))
  it('blocks magical ' + kind + ' only', () => {
    const { c, ring } = fixture('ring-mind-shielding');
    expect(mentalWardReason(c, kind, 'kobold-1')).toBeTruthy();
    expect(mentalWardReason(c, kind, 'kobold-1', false)).toBeNull();
    expect(immunityReason(c, null, ['magical', kind])).toBeTruthy();
    expect(immunityReason(c, 'charmed', ['spell-effect'])).toBeNull();
    ring.attuned = false;
    expect(mentalWardReason(c, kind, 'kobold-1')).toBeNull();
  });
it('grants and revokes consent per telepathic sender', () => {
  const { c, other, action } = fixture('ring-mind-shielding');
  expect(mentalWardReason(c, 'telepathy', other.id)).toBeTruthy();
  action('consent', { targetId: other.id, allowed: true });
  expect(mentalWardReason(c, 'telepathy', other.id)).toBeNull();
  action('consent', { targetId: other.id, allowed: false });
  expect(mentalWardReason(c, 'telepathy', other.id)).toBeTruthy();
});
it('hides the ring for an action, not the character, and ends concealment on removal', () => {
  const { s, c, ring, action, start } = fixture('ring-mind-shielding');
  start();
  action('invisible');
  expect(ring.mindState?.invisible).toBe(true);
  expect(s.combat.actors.find((a) => a.id === c.id)!.action).toBe(false);
  expect(s.combat.effects.some((e) => e.condition === 'invisible')).toBe(false);
  expect(() => action('invisible')).toThrow();
  ring.equipped = false;
  syncMindRings(s);
  expect(ring.mindState!.invisible).toBe(false);
});
it('captures one soul on death, clears concealment and permits its telepathy without consent', () => {
  const { s, c, ring, other, action } = fixture('ring-mind-shielding');
  syncMindRings(s);
  action('invisible');
  c.lifeState = 'dead';
  syncMindRings(s);
  expect(ring.mindState?.soul?.actorId).toBe(c.id);
  expect(ring.mindState!.invisible).toBe(false);
  c.inventory = [];
  other.inventory = [ring];
  expect(mentalWardReason(other, 'telepathy', c.id)).toBeNull();
  expect(mentalWardReason(other, 'telepathy', 'stranger')).toBeTruthy();
  other.lifeState = 'dead';
  syncMindRings(s);
  expect(ring.mindState!.soul!.actorId).toBe(c.id);
  expect(campaignSchema.parse(s).characters[1].inventory[0].mindState?.soul?.actorId).toBe(c.id);
});
it('lets a soul depart without immediate recapture, and does not capture from equipping a corpse', () => {
  const { s, c, ring, action } = fixture('ring-mind-shielding');
  c.lifeState = 'dead';
  syncMindRings(s);
  expect(ring.mindState?.soul).toBeNull();
  c.lifeState = 'alive';
  syncMindRings(s);
  c.lifeState = 'dead';
  syncMindRings(s);
  action('depart');
  syncMindRings(s);
  expect(ring.mindState!.soul).toBeNull();
});
it('round trips custom forge blocks and their runtime state', () => {
  for (const id of ['ring-free-action', 'ring-mind-shielding']) {
    const { ring } = fixture(id);
    const rebuilt = assembleItem(ring, undefined, unpackItem(ring)).item;
    expect(rebuilt.features).toEqual(ring.features);
    expect(rebuilt.tags).toContain(id === 'ring-free-action' ? 'free-action' : 'mind-shielding');
  }
});

it('charges actual movement without extra terrain cost, while keeping hazard damage', () => {
  const { s, c, start } = fixture();
  start();
  c.hp = { max: 100, current: 100, temp: 0 };
  const from = s.scene.tokens.find((t) => t.id === c.id)!;
  const to = { x: from.x + 96, y: from.y };
  s.combat.concentrations.push({
    id: 'spikes',
    actorId: 'kobold-1',
    label: 'Kolce',
    spellId: 'spike-growth',
    targetIds: [],
    area: { shape: 'circle', x: from.x + 48, y: from.y, sizeFeet: 20, angle: 0, widthFeet: 5 },
    expiresRound: null,
    tags: ['spike-growth'],
  });
  spendMovement(s, c.id, from, to);
  expect(s.combat.actors.find((a) => a.id === c.id)!.moved).toBe(10);
  expect(c.hp.current).toBeLessThan(100);
});
it('spends a Hold Person slot while the ring blocks its magical condition', () => {
  const { s, c, other, ring, dm } = fixture();
  c.inventory = [];
  other.inventory = [ring];
  const spell = structuredClone(spellLibrary.find((x) => x.id === 'hold-person')!);
  spell.prepared = true;
  c.spells = [spell];
  c.slots[1] = { max: 2, remaining: 2 };
  const cast = () =>
    submitAction(
      s,
      dm,
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'spell',
        key: spell.id,
        slotLevel: 2,
        mode: 'normal',
        targeted: true,
        targetIds: [other.id],
      }),
      () => 1,
      () => 3,
    );
  cast();
  expect(c.slots[1].remaining).toBe(1);
  expect(s.combat.effects.some((e) => e.actorId === other.id && e.condition === 'paralyzed')).toBe(
    false,
  );
  ring.attuned = false;
  cast();
  expect(s.combat.effects.some((e) => e.actorId === other.id && e.condition === 'paralyzed')).toBe(
    true,
  );
});
it('blocks a tagged utility mind-reading spell without giving immunity to unrelated magic', () => {
  const { s, c, other, ring, dm } = fixture('ring-mind-shielding');
  c.inventory = [];
  other.inventory = [ring];
  const spell = structuredClone(spellLibrary.find((x) => x.id === 'detect-magic')!);
  spell.id = 'test-mind-reading';
  spell.effectTags = ['mind-reading'];
  spell.prepared = true;
  spell.targeting = { ...spell.targeting, kind: 'creatures', rangeFeet: 120 };
  c.spells = [spell];
  c.slots[0] = { max: 1, remaining: 1 };
  submitAction(
    s,
    dm,
    sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: c.id,
      kind: 'spell',
      key: spell.id,
      slotLevel: 1,
      mode: 'normal',
      targeted: true,
      targetIds: [other.id],
    }),
    () => 1,
    () => 3,
  );
  expect(c.slots[0].remaining).toBe(0);
  expect(
    s.chat.some((e) => e.text.includes('zablokowany') && e.text.includes('Osłona umysłu')),
  ).toBe(true);
});

it('allows the soul owner to depart from a ring now held by someone else, but not the new wearer', () => {
  const { s, c, other, ring } = fixture('ring-mind-shielding');
  syncMindRings(s);
  c.lifeState = 'dead';
  syncMindRings(s);
  c.inventory = [];
  other.inventory = [ring];
  const player = s.identities.find((p) => p.id === c.ownerId)!;
  manageCharacter(
    s,
    player,
    manageSchema.parse({
      kind: 'mindRing',
      ringMode: 'depart',
      characterId: other.id,
      itemId: ring.id,
      requestId: randomUUID(),
    }),
    () => 1,
  );
  expect(ring.mindState!.soul).toBeNull();
});
