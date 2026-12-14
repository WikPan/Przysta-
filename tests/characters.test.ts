import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CampaignEngine, createCampaign } from '../src/server/campaign';
import {
  changeResource,
  createCharacter,
  performAction,
  performDamage,
  saveCharacter,
  sheetActionSchema,
} from '../src/server/character-actions';
import { armorClass, characterSchema, spellDice, spellLibrary } from '../src/shared/characters';
import { campaignSchema } from '../src/shared/model';
import { openStorage } from '../src/server/storage';

const action = (overrides: object = {}) =>
  sheetActionSchema.parse({
    requestId: randomUUID(),
    characterId: 'borin',
    kind: 'spell',
    key: 'fire-bolt',
    mode: 'normal',
    ...overrides,
  });
const fixture = () => {
  const state = createCampaign();
  return { state, dm: state.identities[0], lira: state.identities[1], borin: state.identities[2] };
};

describe('character rules and authoritative actions', () => {
  it('calculates a capped armor formula and accepts negative Dexterity modifiers', () => {
    const c = createCampaign().characters[0];
    c.armor = { base: 14, addDex: true, dexCap: 2, shield: 2, bonus: 1, label: 'Test' };
    expect(armorClass(c)).toBe(19);
    c.abilities.dex = 8;
    expect(armorClass(c)).toBe(16);
  });
  it('uses proficiency, expertise, saves and the selected advantage mode', () => {
    const { state, lira } = fixture();
    const dice = vi.fn().mockReturnValueOnce(4).mockReturnValueOnce(17);
    performAction(
      state,
      lira,
      action({ characterId: 'lira', kind: 'skill', key: 'stealth', mode: 'advantage' }),
      dice,
      () => 1,
    );
    expect(state.chat.at(-1)?.roll).toMatchObject({ dice: [4, 17], bonus: 7, result: 24 });
    performAction(
      state,
      lira,
      action({ characterId: 'lira', kind: 'save', key: 'dex', mode: 'disadvantage' }),
      vi.fn().mockReturnValueOnce(2).mockReturnValueOnce(20),
      () => 1,
    );
    expect(state.chat.at(-1)?.roll).toMatchObject({ bonus: 5, result: 7 });
  });
  it('freezes weapon damage at attack time and doubles dice, including extra damage, on a critical', () => {
    const { state, lira } = fixture();
    state.characters[0].weapons[0].extraDamage = { count: 1, sides: '6', bonus: 1, type: 'Ogień' };
    const input = action({ characterId: 'lira', kind: 'weapon', key: 'rapier' });
    performAction(
      state,
      lira,
      input,
      () => 20,
      () => 1,
    );
    expect(state.chat.at(-1)?.roll?.result).toBe(25);
    expect(state.chat.at(-1)?.action?.critical).toBe(true);
    state.characters[0].abilities.dex = 20;
    const die = vi.fn(() => 4);
    performDamage(
      state,
      lira,
      { requestId: randomUUID(), characterId: 'lira', entryId: input.requestId },
      die,
    );
    expect(die.mock.calls).toHaveLength(4);
    expect(state.chat.at(-1)?.roll).toMatchObject({ result: 20, bonus: 4 });
    expect(state.chat.at(-1)?.roll?.detail).toContain('2d8 +3');
    expect(() =>
      performDamage(
        state,
        lira,
        { requestId: randomUUID(), characterId: 'lira', entryId: input.requestId },
        die,
      ),
    ).toThrow('rozliczono');
  });
  it('upcasts Sleep as a HP pool, spends the chosen slot and leaves other levels intact', () => {
    const { state, borin } = fixture();
    performAction(
      state,
      borin,
      action({ key: 'sleep', slotLevel: 2 }),
      () => 1,
      () => 3,
    );
    expect(state.characters[1].slots.slice(0, 2)).toEqual([
      { max: 4, remaining: 4 },
      { max: 2, remaining: 1 },
    ]);
    expect(state.chat.at(-1)?.roll).toMatchObject({
      result: 21,
      label: 'Pula HP: Sleep · slot 2',
      dice: Array(7).fill(3),
    });
    expect(state.chat.at(-1)?.action).toBeUndefined();
  });
  it('scales cantrips at all thresholds without spending slots or adding the caster modifier', () => {
    const { state, borin } = fixture();
    const c = state.characters[1],
      spell = spellLibrary[0];
    for (const [level, count] of [
      [1, 1],
      [5, 2],
      [11, 3],
      [17, 4],
    ]) {
      c.level = level;
      expect(spellDice(c, spell, 0).count).toBe(count);
    }
    performAction(
      state,
      borin,
      action(),
      () => 10,
      () => 1,
    );
    expect(state.characters[1].slots[0].remaining).toBe(4);
    expect(state.chat.at(-1)?.action?.parts[0]).toMatchObject({ count: 4, bonus: 0 });
  });
  it('logs save DC separately, rolls healing with the ability modifier, and tracks concentration', () => {
    const { state, borin } = fixture();
    performAction(
      state,
      borin,
      action({ key: 'burning-hands', slotLevel: 1 }),
      () => 1,
      () => 1,
    );
    expect(state.chat.at(-1)?.text).toContain('DEX, DC 13');
    expect(state.chat.at(-1)?.roll).toBeUndefined();
    state.characters[1].spells.push(
      structuredClone(spellLibrary.find((s) => s.id === 'cure-wounds')!),
    );
    performAction(
      state,
      borin,
      action({ key: 'cure-wounds', slotLevel: 2 }),
      () => 1,
      () => 4,
    );
    expect(state.chat.at(-1)?.roll?.result).toBe(11);
    performAction(
      state,
      borin,
      action({ key: 'invisibility', slotLevel: 2 }),
      () => 1,
      () => 1,
    );
    expect(state.characters[1].concentration).toBe('Invisibility');
  });
  it('rejects foreign sheets and unavailable spells without changing resources', () => {
    const { state, lira, borin } = fixture();
    expect(() =>
      performAction(
        state,
        lira,
        action(),
        () => 10,
        () => 1,
      ),
    ).toThrow('dostępu');
    expect(() =>
      performAction(
        state,
        borin,
        action({ key: 'sleep', slotLevel: 0 }),
        () => 1,
        () => 1,
      ),
    ).toThrow('slotu');
    state.characters[1].spells.find((s) => s.id === 'sleep')!.prepared = false;
    expect(() =>
      performAction(
        state,
        borin,
        action({ key: 'sleep', slotLevel: 1 }),
        () => 1,
        () => 1,
      ),
    ).toThrow('przygotowane');
    expect(state.characters[1].slots[0].remaining).toBe(4);
  });
  it('absorbs damage with temporary HP and rejects stale resource and sheet writes', () => {
    const { state, lira } = fixture();
    state.characters[0].hp.temp = 5;
    const old = structuredClone(state.characters[0]);
    const resource = {
      requestId: randomUUID(),
      characterId: 'lira',
      revision: 0,
      kind: 'hp' as const,
      value: -8,
      index: 0,
    };
    changeResource(state, lira, resource);
    expect(state.characters[0].hp).toEqual({ current: 21, max: 24, temp: 0 });
    expect(() => changeResource(state, lira, resource)).toThrow('zmieniły');
    expect(() => saveCharacter(state, lira, old)).toThrow('zmieniła');
  });
  it('deduplicates a spell request across concurrent clients and rolls back failed disk writes', async () => {
    const { state, borin } = fixture();
    const persist = vi.fn(async () => {});
    const engine = new CampaignEngine(state, persist);
    const input = action({ key: 'sleep', slotLevel: 1 });
    const cast = () =>
      engine.characterCommand(borin, input.requestId, (candidate, d20, die) =>
        performAction(candidate, borin, input, d20, die),
      );
    await Promise.all([cast(), cast()]);
    expect(engine.state.characters[1].slots[0].remaining).toBe(3);
    expect(engine.state.chat).toHaveLength(1);
    persist.mockRejectedValueOnce(new Error('disk full'));
    const other = action({ key: 'sleep', slotLevel: 1 });
    await expect(
      engine.characterCommand(borin, other.requestId, (candidate, d20, die) =>
        performAction(candidate, borin, other, d20, die),
      ),
    ).rejects.toThrow('disk full');
    expect(engine.state.characters[1].slots[0].remaining).toBe(3);
    expect(engine.state.chat).toHaveLength(1);
  });
  it('keeps extreme configured bonuses serializable and rejects duplicate item identifiers', () => {
    const { state, lira } = fixture();
    state.characters[0].weapons[0].damage.bonus = 30;
    state.characters[0].abilities.dex = 30;
    performAction(
      state,
      lira,
      action({ characterId: 'lira', kind: 'weapon', key: 'rapier' }),
      () => 10,
      () => 1,
    );
    expect(campaignSchema.safeParse(state).success).toBe(true);
    state.characters[0].weapons.push(structuredClone(state.characters[0].weapons[0]));
    expect(characterSchema.safeParse(state.characters[0]).success).toBe(false);
  });
  it('creates a player-owned token even when the player supplies someone else as owner', () => {
    const { state, lira } = fixture();
    const id = createCharacter(state, lira, {
      requestId: randomUUID(),
      name: 'Nowa',
      ownerId: 'dm',
    });
    expect(state.characters.at(-1)).toMatchObject({ id, ownerId: 'lira' });
    expect(state.scene.tokens.at(-1)).toMatchObject({ id, ownerId: 'lira', visible: true });
  });
});

describe('save migration', () => {
  it('upgrades a pre-combat version 2 save without resetting sheets or invitations', async () => {
    const root = path.join(process.cwd(), '.test-data');
    await mkdir(root, { recursive: true });
    const directory = await mkdtemp(path.join(root, 'combat-migration-'));
    try {
      const legacy = JSON.parse(JSON.stringify(createCampaign()));
      delete legacy.combat;
      for (const c of legacy.characters) {
        delete c.attacksPerAction;
        for (const spell of c.spells)
          for (const key of [
            'cost',
            'targeting',
            'condition',
            'saveHalf',
            'durationRounds',
            'repeatSave',
          ])
            delete spell[key];
      }
      legacy.characters[1].hp.current = 7;
      legacy.characters[1].notes = 'Własne notatki';
      await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(legacy));
      const { state } = await openStorage(directory);
      expect(state.combat.active).toBe(false);
      expect(state.identities).toEqual(legacy.identities);
      expect(state.scene).toMatchObject(legacy.scene);
      expect(state.characters[1].hp.current).toBe(7);
      expect(state.characters[1].notes).toBe('Własne notatki');
      expect(state.characters[1].spells.find((s) => s.id === 'shield')?.cost).toBe('reaction');
      expect(
        state.characters[1].spells.find((s) => s.id === 'burning-hands')?.targeting.shape,
      ).toBe('cone');
      expect((await openStorage(directory)).state).toEqual(state);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
  it('upgrades the existing map without replacing invitations, positions or chat, and retains a backup', async () => {
    const root = path.join(process.cwd(), '.test-data');
    await mkdir(root, { recursive: true });
    const directory = await mkdtemp(path.join(root, 'migration-'));
    try {
      const { characters: _characters, ...legacy } = createCampaign();
      const data = { ...legacy, version: 1 };
      data.scene.tokens[0].x = 777;
      data.scene.mapUrl = '/assets/maps/custom.png';
      const original = JSON.stringify(data);
      await writeFile(path.join(directory, 'campaign.json'), original);
      const { state } = await openStorage(directory);
      expect(state.version).toBe(2);
      expect(state.characters).toHaveLength(2);
      expect(state.scene).toMatchObject(data.scene);
      expect(state.identities).toEqual(data.identities);
      expect(await readFile(path.join(directory, 'campaign.json.bak'), 'utf8')).toBe(original);
      const reopened = await openStorage(directory);
      expect(reopened.state).toEqual(state);
      await writeFile(path.join(directory, 'campaign.json'), '{broken');
      await expect(openStorage(directory)).rejects.toThrow('Oryginał');
      expect(await readFile(path.join(directory, 'campaign.json'), 'utf8')).toBe('{broken');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
