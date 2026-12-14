import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { experienceProgress, xpThresholds } from '../src/shared/experience';
import { calibrateGrid, measurementPixels } from '../src/shared/map-measurement';
import { createCampaign } from '../src/server/campaign';
import { manageCharacter, manageSchema } from '../src/server/character-management';
import { saveCharacter, sheetActionSchema } from '../src/server/character-actions';
import { submitAction } from '../src/server/action-workflow';
import { spellLibrary, blankCharacter, attackBonus, armorClass } from '../src/shared/characters';
import { itemCatalog } from '../src/shared/item-catalog';
import { magicItemCatalog } from '../src/shared/magic-item-catalog';
import { syncEquipment } from '../src/shared/equipment';
import { spellMotif, sigilSeed } from '../src/shared/iconography';
import { syncPersistentZones } from '../src/server/effect-state';
import { flankingAlly } from '../src/shared/combat-awareness';
import { attackConditions } from '../src/shared/attack-conditions';

const award = (extra: object = {}) =>
  manageSchema.parse({
    requestId: randomUUID(),
    kind: 'experience',
    xpAmount: 301,
    xpRecipients: ['lira', 'borin'],
    ...extra,
  });
describe('experience authority and progression', () => {
  it('splits a pool once per distinct recipient, saves XP without silently levelling and audits the remainder', () => {
    const s = createCampaign(),
      dm = s.identities[0],
      before = s.characters.map((c) => c.experience);
    manageCharacter(s, dm, award({ xpRecipients: ['lira', 'borin', 'lira'] }), () => 10);
    expect(s.characters.map((c) => c.experience)).toEqual(before.map((n) => n + 150));
    expect(s.characters[0].level).toBe(3);
    expect(s.chat.at(-1)!.text).toContain('Reszta puli: 1');
  });
  it('rejects players, mixed invalid recipients, summons and corrections below zero atomically', () => {
    const s = createCampaign(),
      player = s.identities.find((p) => p.role === 'player')!;
    expect(() => manageCharacter(s, player, award(), () => 10)).toThrow('DM');
    expect(() =>
      manageCharacter(s, s.identities[0], award({ xpRecipients: ['lira', 'missing'] }), () => 10),
    ).toThrow('drużyny');
    expect(() =>
      manageCharacter(s, s.identities[0], award({ xpAmount: -300, xpReason: 'korekta' }), () => 10),
    ).toThrow('limit');
    expect(s.characters.every((c) => c.experience === 0)).toBe(true);
  });
  it('protects XP on ordinary player saves and initializes the current level when switching to XP', () => {
    const s = createCampaign(),
      c = s.characters[0],
      owner = s.identities.find((p) => p.id === c.ownerId)!;
    expect(() => saveCharacter(s, owner, { ...c, experience: 99999 })).toThrow('XP');
    manageCharacter(
      s,
      s.identities[0],
      manageSchema.parse({
        requestId: randomUUID(),
        kind: 'settings',
        settings: { ...s.settings, advancement: 'xp' },
      }),
      () => 10,
    );
    expect(s.characters[0].experience).toBe(900);
    expect(() =>
      manageCharacter(
        s,
        owner,
        manageSchema.parse({
          requestId: randomUUID(),
          kind: 'advance',
          characterId: c.id,
          plan: { raceId: 'human', classes: [{ classId: 'rogue', level: 4 }] },
        }),
        () => 10,
      ),
    ).toThrow('XP');
  });
  it('keeps thresholds cumulative and caps the display at level twenty', () => {
    expect(xpThresholds).toHaveLength(20);
    expect(experienceProgress(3, 2700).ready).toBe(true);
    expect(experienceProgress(3, 900).remaining).toBe(1800);
    expect(experienceProgress(20, 355000)).toMatchObject({ next: null, ready: false, progress: 1 });
  });
});
describe('map calibration, areas and flanking', () => {
  it('calibrates a known distance and origin independently of viewport zoom', () => {
    expect(calibrateGrid({ x: 101, y: 53 }, { x: 201, y: 53 }, 10)).toEqual({
      size: 50,
      offsetX: 1,
      offsetY: 3,
    });
    expect(measurementPixels(20, 50)).toBe(200);
    expect(() => calibrateGrid({ x: 0, y: 0 }, { x: 0, y: 0 }, 10)).toThrow();
    expect(() => calibrateGrid({ x: 0, y: 0 }, { x: 1000, y: 0 }, 1)).toThrow('24–200');
  });
  it('uses optional opposite-side flanking for melee; a blinded ally and ranged attacks do not grant it', () => {
    const s = createCampaign();
    s.settings.flanking = true;
    const [a, b, t] = s.scene.tokens;
    Object.assign(a, { x: 480, y: 480 });
    Object.assign(t, { x: 528, y: 480 });
    Object.assign(b, { x: 576, y: 480 });
    expect(flankingAlly(s, a.id, t.id)?.id).toBe(b.id);
    expect(attackConditions(s, a.id, t.id, 'normal', true).mode).toBe('advantage');
    expect(attackConditions(s, a.id, t.id, 'normal', false).mode).toBe('normal');
    s.combat.effects.push({
      id: 'blind',
      actorId: b.id,
      condition: 'blinded',
      label: 'Blind',
      sourceId: null,
      concentrationId: null,
      expiresRound: null,
      saveAbility: 'con',
      dc: 10,
      timing: 'end',
      tags: [],
    });
    expect(flankingAlly(s, a.id, t.id)).toBeUndefined();
  });
  it('places Tiny Hut around the caster, persists it without concentration and expires it with time', () => {
    const s = createCampaign(),
      c = s.characters.find((c) => c.id === 'borin')!,
      spell = structuredClone(spellLibrary.find((s) => s.id === 'tiny-hut')!);
    spell.prepared = true;
    c.spells.push(spell);
    c.slots[2] = { max: 1, remaining: 1 };
    const token = s.scene.tokens.find((t) => t.id === c.id)!;
    submitAction(
      s,
      s.identities[0],
      sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'spell',
        key: spell.id,
        slotLevel: 3,
        mode: 'normal',
        targeted: true,
        targetIds: [],
        area: { x: token.x, y: token.y, shape: 'circle', sizeFeet: 10, widthFeet: 5, angle: 0 },
      }),
      () => 10,
      () => 3,
    );
    expect(s.combat.zones[0]).toMatchObject({
      spellId: 'tiny-hut',
      actorId: c.id,
      area: { x: token.x, y: token.y, sizeFeet: 10 },
    });
    expect(c.concentration).toBeNull();
    manageCharacter(
      s,
      s.identities[0],
      manageSchema.parse({ requestId: randomUUID(), kind: 'time', minutes: 480 }),
      () => 10,
    );
    expect(s.combat.zones).toHaveLength(0);
  });
  it('removes a hut when its caster leaves, but never when merely previewing a drag', () => {
    const s = createCampaign(),
      c = s.scene.tokens[0];
    s.combat.zones = [
      {
        id: 'hut',
        spellId: 'tiny-hut',
        actorId: c.id,
        label: 'Tiny Hut',
        area: { x: c.x, y: c.y, shape: 'circle', sizeFeet: 10, widthFeet: 5, angle: 0 },
        expiresRound: 4800,
      },
    ];
    syncPersistentZones(s);
    expect(s.combat.zones).toHaveLength(1);
    c.x += 3 * s.scene.grid.size;
    syncPersistentZones(s);
    expect(s.combat.zones).toHaveLength(0);
  });
});
describe('expanded library and original iconography', () => {
  it('gives every SRD spell a stable distinct sigil identity and a semantic motif', async () => {
    const spells = JSON.parse(await readFile('public/compendium/srd-spells.json', 'utf8')) as {
      id: string;
    }[];
    expect(new Set(spells.map((s) => sigilSeed(s.id))).size).toBe(319);
    expect(spellMotif('tiny-hut', 'school-evocation')).toBe('dome');
    expect(spellMotif('magic-missile', 'force')).toBe('missiles');
  });
  it('scopes weapon enhancements to that weapon and adds armor profiles and all ten resistance rings', () => {
    expect(magicItemCatalog.filter((i) => i.id.startsWith('ring-resistance-'))).toHaveLength(10);
    const c = blankCharacter('test', 'dm'),
      magic = itemCatalog.find((e) => e.item.id === 'longsword-plus-2')!,
      normal = itemCatalog.find((e) => e.item.id === 'longsword')!;
    c.weapons = [structuredClone(magic.weapon!), structuredClone(normal.weapon!)];
    expect(attackBonus(c, c.weapons[0]) - attackBonus(c, c.weapons[1])).toBe(2);
    expect(c.weapons[0].damage.bonus - c.weapons[1].damage.bonus).toBe(2);
    expect(c.weapons[0].magical).toBe(true);
    const plate = itemCatalog.find((e) => e.item.id === 'plate-plus-3')!;
    c.inventory = [{ ...plate.item, equipped: true, location: 'equipment' }];
    syncEquipment(c);
    expect(armorClass(c)).toBe(21);
  });
});

describe('Magic Missile and its wand', () => {
  it.each([false, true])(
    'resolves four darts without AC or d20 and respects Shield=%s',
    (shield) => {
      const s = createCampaign(),
        dm = s.identities[0],
        c = s.characters.find((c) => c.id === 'borin')!,
        target = s.characters.find((c) => c.id === 'lira')!;
      s.settings.autoResolve = true;
      target.hp = { max: 100, current: 100, temp: 0 };
      target.armor.base = 100;
      const wand = structuredClone(magicItemCatalog.find((i) => i.id === 'wand-magic-missiles')!);
      Object.assign(wand, { equipped: true, location: 'equipment' });
      c.inventory = [wand];
      c.slots = c.slots.map(() => ({ max: 0, remaining: 0 }));
      if (shield)
        target.modifiers.push({
          id: 'reaction-shield',
          target: 'ac',
          value: 5,
          label: 'Shield',
          enabled: true,
          note: '',
        });
      let dice = 0;
      submitAction(
        s,
        dm,
        sheetActionSchema.parse({
          requestId: randomUUID(),
          characterId: c.id,
          kind: 'spell',
          key: 'magic-missile',
          slotLevel: 2,
          slotSource: 'item',
          itemId: wand.id,
          mode: 'normal',
          targeted: true,
          targetIds: [target.id],
        }),
        () => {
          throw Error('Magic Missile must not roll d20');
        },
        (sides) => {
          expect(sides).toBe(4);
          dice++;
          return 3;
        },
      );
      expect(dice).toBe(1);
      expect(wand.charges!.remaining).toBe(5);
      expect(target.hp.current).toBe(shield ? 100 : 84);
      expect(s.chat.filter((e) => e.action?.sourceId === 'magic-missile')).toHaveLength(4);
    },
  );
});
