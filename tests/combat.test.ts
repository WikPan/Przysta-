import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { CampaignEngine, createCampaign } from '../src/server/campaign';
import { combatCommand, combatCommandSchema } from '../src/server/combat-actions';
import { addCondition, receiveDamage, resolveCheck } from '../src/server/combat-rules';
import {
  performAction,
  performDamage,
  sheetActionSchema,
  saveCharacter,
} from '../src/server/character-actions';
import { areaContains, targetCount } from '../src/shared/combat';
import { spellLibrary } from '../src/shared/characters';
import { campaignSchema } from '../src/shared/model';

function fixture() {
  const state = createCampaign(),
    dm = state.identities[0],
    borin = state.identities[2],
    lira = state.identities[1];
  const cmd = (kind: string, extra: object = {}, person = dm) =>
    combatCommand(
      state,
      person,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: state.combat.revision,
        kind,
        ...extra,
      }),
      () => 10,
    );
  combatCommand(
    state,
    dm,
    combatCommandSchema.parse({
      requestId: randomUUID(),
      revision: 0,
      kind: 'start',
      tokenIds: ['borin', 'lira', 'kobold-1', 'kobold-2'],
    }),
    vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
  );
  state.scene.tokens.find((t) => t.id === 'lira')!.x = 552;
  state.scene.tokens.find((t) => t.id === 'lira')!.y = 552;
  state.scene.tokens.find((t) => t.id === 'kobold-1')!.x = 600;
  state.scene.tokens.find((t) => t.id === 'kobold-1')!.y = 552;
  state.scene.tokens.find((t) => t.id === 'kobold-2')!.x = 648;
  state.scene.tokens.find((t) => t.id === 'kobold-2')!.y = 552;
  const c = state.characters.find((c) => c.id === 'borin')!;
  c.slots[2] = { max: 3, remaining: 3 };
  const cast = (key: string, extra: object = {}, person = borin) => {
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: 'borin',
      kind: 'spell',
      key,
      mode: 'normal',
      slotLevel: 1,
      targetIds: ['lira'],
      combatRevision: state.combat.revision,
      ...extra,
    });
    performAction(
      state,
      person,
      input,
      () => 12,
      () => 4,
    );
    return input.requestId;
  };
  return { state, dm, borin, lira, c, cmd, cast };
}
describe('authoritative combat', () => {
  it('keeps a utility area without creating empty per-target confirmations', () => {
    const { state, cast } = fixture();
    cast('fog-cloud', { slotLevel: 1, targetIds: ['lira', 'borin'], point: { x: 552, y: 552 } });
    expect(state.combat.concentrations[0].area).not.toBeNull();
    expect(state.chat.at(-1)?.action?.targets).toEqual([]);
  });
  it('updates an unused attack budget when the sheet changes and preserves an already used attack pool', () => {
    const { state, dm, cast } = fixture();
    const c = structuredClone(state.characters.find((c) => c.id === 'borin')!);
    c.attacksPerAction = 3;
    saveCharacter(state, dm, c);
    expect(state.combat.actors.find((a) => a.id === 'borin')?.attacks).toBe(3);
    cast('staff', { kind: 'weapon' });
    const next = structuredClone(state.characters.find((c) => c.id === 'borin')!);
    next.attacksPerAction = 4;
    saveCharacter(state, dm, next);
    expect(state.combat.actors.find((a) => a.id === 'borin')?.attacks).toBe(2);
  });
  it('accounts for movement in feet and rejects long moves and movement outside a turn', async () => {
    const { state, borin, lira } = fixture(),
      engine = new CampaignEngine(state, async () => {});
    expect(() => engine.begin(lira, 'player', 'lira', randomUUID())).toThrow('turze');
    const dragId = randomUUID();
    engine.begin(borin, 'player', 'borin', dragId);
    await engine.commit(borin, 'player', {
      tokenId: 'borin',
      dragId,
      requestId: randomUUID(),
      revision: 0,
      seq: 1,
      x: 600,
      y: 552,
    });
    expect(engine.state.combat.actors.find((a) => a.id === 'borin')?.moved).toBe(10);
    const next = randomUUID();
    engine.begin(borin, 'player', 'borin', next);
    await expect(
      engine.commit(borin, 'player', {
        tokenId: 'borin',
        dragId: next,
        requestId: randomUUID(),
        revision: 1,
        seq: 1,
        x: 1400,
        y: 900,
      }),
    ).rejects.toThrow('ruchu');
    expect(engine.state.scene.tokens.find((t) => t.id === 'borin')?.x).toBe(600);
  });
  it('rejects a hidden target supplied by a player even when its id is known', () => {
    const { state, cast } = fixture();
    state.scene.tokens.find((t) => t.id === 'kobold-1')!.visible = false;
    expect(() => cast('fire-bolt', { slotLevel: 0, targetIds: ['kobold-1'] })).toThrow('widoczny');
  });
  it('only lets DM start and creates separate NPC sheets without giving players ownership', () => {
    const { state, cmd, lira } = fixture();
    expect(state.combat.currentId).toBe('borin');
    expect(state.characters.find((c) => c.id === 'kobold-1')?.ownerId).toBe('dm');
    expect(() => cmd('end', {}, lira)).toThrow('DM');
  });
  it('advances the initiative order and rounds and refreshes reactions only at the owner turn', () => {
    const { state, cmd, cast } = fixture();
    cast('shield', { targetIds: ['borin'] });
    expect(state.combat.actors[0].reaction).toBe(false);
    cmd('next');
    expect(state.combat.currentId).toBe('lira');
    expect(state.combat.actors[0].reaction).toBe(false);
    cmd('next');
    cmd('next');
    cmd('next');
    expect(state.combat.round).toBe(2);
    expect(state.combat.currentId).toBe('borin');
    expect(state.combat.actors[0].reaction).toBe(true);
  });
  it('preserves the active actor when DM corrects an initiative and rejects stale turn commands', () => {
    const { state, cmd, dm } = fixture();
    cmd('initiative', { actorId: 'lira', value: 50 });
    expect(state.combat.currentId).toBe('borin');
    expect(() =>
      combatCommand(
        state,
        dm,
        combatCommandSchema.parse({ kind: 'next', requestId: randomUUID(), revision: 0 }),
        () => 1,
      ),
    ).toThrow('zmienił');
  });
  it('consumes one Attack action for multiple weapon attacks and rejects excess or out-of-turn attacks', () => {
    const { state, cast, cmd, c, lira } = fixture();
    c.attacksPerAction = 2;
    state.combat.actors[0].attacks = 2;
    cast('staff', { kind: 'weapon' });
    cast('staff', { kind: 'weapon' });
    expect(state.combat.actors[0]).toMatchObject({
      action: false,
      attacks: 0,
      attackAction: true,
      bonus: true,
      reaction: true,
    });
    expect(() => cast('staff', { kind: 'weapon' })).toThrow('ataki');
    expect(() =>
      cast('rapier', { characterId: 'lira', kind: 'weapon', targetIds: ['borin'] }, lira),
    ).toThrow('turę');
    cmd('next');
    expect(state.combat.currentId).toBe('lira');
  });
  it('limits action, bonus action and reaction independently', () => {
    const { state, cast, c } = fixture();
    c.spells.push(structuredClone(spellLibrary.find((s) => s.id === 'healing-word')!));
    cast('healing-word');
    cast('fire-bolt', { slotLevel: 0 });
    expect(state.combat.actors[0]).toMatchObject({ action: false, bonus: false, reaction: true });
    expect(() => cast('shield', { targetIds: ['borin'] })).toThrow('bonusowym');
  });
  it('enforces the 2014 bonus spell restriction in either casting order', () => {
    const { cast, c } = fixture();
    c.spells.push(structuredClone(spellLibrary.find((s) => s.id === 'healing-word')!));
    cast('sleep', { point: { x: 552, y: 552 } });
    expect(() => cast('healing-word')).toThrow('niezgodne');
  });
  it('allows a reaction outside own turn and does not refresh it when somebody else starts', () => {
    const { state, cast, cmd } = fixture();
    cmd('next');
    cast('shield', { targetIds: ['borin'] });
    expect(state.combat.actors.find((a) => a.id === 'borin')?.reaction).toBe(false);
    expect(() => cast('shield', { targetIds: ['borin'] })).toThrow('Reakcja');
  });
  it('checks targeting count at the chosen slot and creates separate saves for each target', () => {
    const { state, cast } = fixture();
    expect(() => cast('hold-person', { slotLevel: 2, targetIds: ['lira', 'kobold-1'] })).toThrow(
      'liczba celów',
    );
    cast('hold-person', { slotLevel: 3, targetIds: ['lira', 'kobold-1'] });
    expect(state.combat.checks.filter((c) => c.kind === 'save')).toHaveLength(2);
    expect(state.chat.at(-1)?.action).toMatchObject({ resolved: true, damageTotal: 0 });
  });
  it('rejects invalid range, forged hidden targets and cantrip slots', () => {
    const { state, cast } = fixture();
    state.scene.tokens.find((t) => t.id === 'lira')!.x = 1400;
    state.scene.tokens.find((t) => t.id === 'borin')!.x = 24;
    expect(() => cast('fire-bolt', { slotLevel: 0 })).toThrow('zasięgiem');
    expect(() => cast('shield', { targetIds: ['lira'] })).toThrow('rzucającego');
    expect(() => cast('fire-bolt', { slotLevel: 2, targetIds: ['kobold-1'] })).toThrow('Cantrip');
  });
  it('calculates circles, cones, lines and rotated cubes in world coordinates', () => {
    const base = { x: 0, y: 0, angle: 0, sizeFeet: 10, widthFeet: 5, shape: 'circle' as const };
    expect(areaContains(base, { x: 96, y: 0 }, 48)).toBe(true);
    expect(areaContains(base, { x: 97, y: 0 }, 48)).toBe(false);
    expect(areaContains({ ...base, shape: 'cone' }, { x: 96, y: 40 }, 48)).toBe(true);
    expect(areaContains({ ...base, shape: 'cone' }, { x: -1, y: 0 }, 48)).toBe(false);
    expect(areaContains({ ...base, shape: 'line', angle: Math.PI / 2 }, { x: 0, y: 80 }, 48)).toBe(
      true,
    );
    expect(areaContains({ ...base, shape: 'cube' }, { x: 40, y: 40 }, 48)).toBe(true);
  });
  it('validates area origin and each target, and upcasts persistent concentration areas', () => {
    const { state, cast } = fixture();
    expect(() => cast('burning-hands', { targetIds: ['borin'], point: { x: 0, y: 0 } })).toThrow(
      'obszarem',
    );
    cast('fog-cloud', { slotLevel: 3, targetIds: ['lira'], point: { x: 552, y: 552 } });
    expect(state.combat.concentrations[0].area?.sizeFeet).toBe(60);
  });
  it('applies half damage on a successful save only once and keeps a separate HP pool for Sleep', () => {
    const { state, cast, cmd, dm } = fixture();
    const id = cast('burning-hands', { targetIds: ['lira'], angle: 0 });
    const action = state.chat.find((e) => e.id === id)!.action!;
    resolveCheck(state, dm, action.targets![0].checkId!, 'normal', 'pass', () => 20);
    performDamage(
      state,
      dm,
      { requestId: randomUUID(), characterId: 'borin', entryId: id },
      () => 4,
    );
    cmd('apply', { id, targetId: 'lira' });
    expect(state.characters.find((c) => c.id === 'lira')!.hp.current).toBe(18);
    expect(() => cmd('apply', { id, targetId: 'lira' })).toThrow('rozliczono');
  });
  it('queues concentration per damage source even when temporary HP absorbs all damage', () => {
    const { state, cast, c } = fixture();
    cast('invisibility', { slotLevel: 2, targetIds: ['borin'] });
    c.hp.temp = 20;
    receiveDamage(state, c, 2);
    receiveDamage(state, c, 5);
    expect(
      state.combat.checks.filter((c) => c.kind === 'concentration' && c.success === null),
    ).toHaveLength(2);
    expect(c.hp.current).toBe(20);
  });
  it('uses max(10, floor(damage/2)) for concentration and supports configurable minimum and auto rolls', () => {
    const { state, cast, c, cmd } = fixture();
    cast('invisibility', { slotLevel: 2, targetIds: ['borin'] });
    c.hp.current = c.hp.max = 100;
    receiveDamage(state, c, 25);
    expect(state.combat.checks.at(-1)?.dc).toBe(12);
    cmd('settings', { auto: true, dc: 15 });
    receiveDamage(state, c, 2, () => 20);
    expect(state.combat.checks.at(-1)).toMatchObject({ dc: 15, success: true });
  });
  it('losing concentration removes its linked effects and area and leaves unrelated conditions', () => {
    const { state, cast, c, cmd, dm } = fixture();
    const id = cast('invisibility', { slotLevel: 2, targetIds: ['lira'] });
    cmd('apply', { id, targetId: 'lira' });
    addCondition(state, 'lira', 'prone', 'Własny stan');
    receiveDamage(state, c, 1);
    const check = state.combat.checks.find((c) => c.kind === 'concentration')!;
    resolveCheck(state, dm, check.id, 'normal', 'fail', () => 1);
    expect(c.concentration).toBe(null);
    expect(state.combat.effects.map((e) => e.condition)).toEqual(['prone']);
    expect(state.combat.concentrations).toHaveLength(0);
  });
  it('breaks concentration on incapacitation and zero HP without offering a needless save', () => {
    const { state, cast, c } = fixture();
    cast('invisibility', { slotLevel: 2, targetIds: ['borin'] });
    addCondition(state, 'borin', 'stunned', 'Test');
    expect(c.concentration).toBe(null);
    state.combat.effects = [];
    c.concentration = 'Próba';
    receiveDamage(state, c, 999);
    expect(c.concentration).toBe(null);
    expect(state.combat.checks).toHaveLength(0);
  });
  it('queues end-turn condition saves once and lets a successful save remove that exact effect', () => {
    const { state, cmd, dm } = fixture();
    addCondition(state, 'borin', 'poisoned', 'Trucizna', null, null, 0, 'con', 12, 'end');
    cmd('next');
    expect(state.combat.currentId).toBe('borin');
    expect(state.combat.checks).toHaveLength(1);
    cmd('next');
    expect(state.combat.checks).toHaveLength(1);
    resolveCheck(state, dm, state.combat.checks[0].id, 'normal', 'pass', () => 20);
    cmd('next');
    expect(state.combat.currentId).toBe('lira');
    expect(state.combat.effects).toHaveLength(0);
  });
  it('does not let players force successful saves or alter another character budget', () => {
    const { state, cmd, lira } = fixture();
    addCondition(state, 'lira', 'poisoned', 'Trucizna', null, null, 0, 'con', 10);
    cmd('next');
    cmd('next');
    const check = state.combat.checks[0];
    expect(() => resolveCheck(state, lira, check.id, 'normal', 'pass', () => 20)).toThrow('DM');
    expect(() => cmd('budget', { actorId: 'borin', resource: 'attacks', value: 9 }, lira)).toThrow(
      'dostępu',
    );
  });
  it('deduplicates casts, persists all combat state and rolls back costs if the disk write fails', async () => {
    const { state, borin } = fixture(),
      persist = vi.fn(async () => {}),
      engine = new CampaignEngine(state, persist, () => 10);
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: 'borin',
      kind: 'spell',
      key: 'fire-bolt',
      mode: 'normal',
      slotLevel: 0,
      targetIds: ['lira'],
      combatRevision: state.combat.revision,
    });
    const run = () =>
      engine.characterCommand(borin, input.requestId, (candidate, d20, die) =>
        performAction(candidate, borin, input, d20, die),
      );
    await Promise.all([run(), run()]);
    expect(engine.state.chat.filter((e) => e.id === input.requestId)).toHaveLength(1);
    expect(campaignSchema.safeParse(engine.state).success).toBe(true);
    persist.mockRejectedValueOnce(new Error('disk'));
    const before = structuredClone(engine.state);
    await expect(
      engine.characterCommand(borin, randomUUID(), (candidate) => {
        candidate.combat.actors[0].reaction = false;
      }),
    ).rejects.toThrow('disk');
    expect(engine.state).toEqual(before);
  });
  it('scales target counts independently from damage dice', () => {
    const t = spellLibrary.find((s) => s.id === 'hold-person')!.targeting;
    expect(targetCount(t, 2, 5, 9)).toBe(4);
    expect(targetCount({ ...t, scaleCantripTargets: true }, 0, 0, 17)).toBe(4);
  });
});
