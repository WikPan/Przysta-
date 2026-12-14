import { describe, expect, it, vi, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { CampaignEngine, createCampaign } from '../src/server/campaign';
import { commitSchema, snapPosition } from '../src/shared/model';

afterEach(() => vi.restoreAllMocks());
function fixture(persist = vi.fn(async () => {})) {
  const initial = createCampaign();
  const engine = new CampaignEngine(initial, persist);
  const dm = initial.identities[0],
    lira = initial.identities[1],
    borin = initial.identities[2];
  return { engine, persist, dm, lira, borin };
}
function move(tokenId = 'lira', revision = 0) {
  return {
    tokenId,
    dragId: randomUUID(),
    requestId: randomUUID(),
    seq: 1,
    revision,
    x: 713,
    y: 612,
  };
}

describe('authoritative token movement', () => {
  it('only permits the owner or DM to acquire a token', () => {
    const { engine, dm, lira, borin } = fixture();
    expect(() => engine.begin(borin, 'socket-b', 'lira', randomUUID())).toThrow('należy');
    expect(() => engine.begin(lira, 'socket-a', 'kobold-1', randomUUID())).toThrow('należy');
    expect(engine.begin(dm, 'socket-dm', 'kobold-1', randomUUID())).toEqual({ revision: 0 });
  });
  it('prevents two sockets including the same identity from moving one token concurrently', () => {
    const { engine, lira } = fixture();
    engine.begin(lira, 'one', 'lira', randomUUID());
    expect(() => engine.begin(lira, 'two', 'lira', randomUUID())).toThrow('właśnie');
  });
  it('previews do not change canonical positions or persist them and ignore stale samples', () => {
    const { engine, lira, persist } = fixture();
    const input = move();
    engine.begin(lira, 'one', input.tokenId, input.dragId);
    expect(engine.preview(lira, 'one', { ...input, seq: 4 })?.x).toBe(713);
    expect(engine.preview(lira, 'one', { ...input, seq: 2 })).toBeUndefined();
    expect(engine.state.scene.tokens[0].x).toBe(408);
    expect(persist).not.toHaveBeenCalled();
  });
  it('snaps final positions, persists before publishing and deduplicates a committed request', async () => {
    const { engine, lira, persist } = fixture();
    const input = move();
    engine.begin(lira, 'one', input.tokenId, input.dragId);
    expect(await engine.commit(lira, 'one', input)).toEqual({ duplicate: false });
    const token = engine.state.scene.tokens[0];
    expect(token).toMatchObject({ x: 696, y: 600, revision: 1 });
    expect(persist).toHaveBeenCalledOnce();
    expect(await engine.commit(lira, 'one', input)).toEqual({ duplicate: true });
    expect(engine.state.scene.tokens[0].revision).toBe(1);
  });
  it('does not publish a failed disk write and the queue recovers', async () => {
    const persist = vi
      .fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValue(undefined);
    const { engine, lira } = fixture(persist);
    const input = move();
    engine.begin(lira, 'one', input.tokenId, input.dragId);
    await expect(engine.commit(lira, 'one', input)).rejects.toThrow('disk full');
    expect(engine.state.scene.tokens[0]).toMatchObject({ x: 408, revision: 0 });
    await engine.commit(lira, 'one', input);
    expect(engine.state.scene.tokens[0].revision).toBe(1);
  });
  it('releases only the disconnecting socket and rejects previews after a commit', async () => {
    const { engine, lira, borin } = fixture();
    const a = move(),
      b = move('borin');
    engine.begin(lira, 'one', a.tokenId, a.dragId);
    engine.begin(borin, 'two', b.tokenId, b.dragId);
    expect(engine.releaseSocket('one')).toEqual(['lira']);
    expect(() => engine.preview(lira, 'one', a)).toThrow('wygasło');
    await engine.commit(borin, 'two', b);
    expect(() => engine.preview(borin, 'two', { ...b, seq: 99 })).toThrow('wygasło');
  });
  it('expires an abandoned lock without changing the token', () => {
    const { engine, lira } = fixture();
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    engine.begin(lira, 'one', 'lira', randomUUID());
    vi.spyOn(Date, 'now').mockReturnValue(10000);
    expect(engine.expireLocks()).toEqual(['lira']);
    expect(engine.state.scene.tokens[0].x).toBe(408);
  });
  it('rejects stale revisions and malformed coordinates', async () => {
    const { engine, lira } = fixture();
    const input = move('lira', 50);
    engine.begin(lira, 'one', input.tokenId, input.dragId);
    await expect(engine.commit(lira, 'one', input)).rejects.toThrow('zmieniła');
    expect(commitSchema.safeParse({ ...input, x: Infinity }).success).toBe(false);
    expect(commitSchema.safeParse({ ...input, y: NaN }).success).toBe(false);
  });
  it('keeps snapped coordinates inside map bounds', () => {
    const scene = createCampaign().scene;
    expect(snapPosition({ x: -300, y: 100000 }, scene)).toEqual({ x: 24, y: 936 });
  });
});

describe('shared history and scene access', () => {
  it('rolls once on the host and reuses results after retries', async () => {
    const state = createCampaign();
    const dice = vi.fn().mockReturnValueOnce(4).mockReturnValueOnce(17);
    const engine = new CampaignEngine(state, async () => {}, dice);
    const person = state.identities[1],
      requestId = randomUUID();
    await engine.roll(person, requestId, 'advantage');
    await engine.roll(person, requestId, 'advantage');
    expect(dice).toHaveBeenCalledTimes(2);
    expect(engine.state.chat).toHaveLength(1);
    expect(engine.state.chat[0].roll).toEqual({ mode: 'advantage', dice: [4, 17], result: 17 });
  });
  it('selects the lower die for disadvantage', async () => {
    const state = createCampaign();
    const dice = vi.fn().mockReturnValueOnce(18).mockReturnValueOnce(2);
    const engine = new CampaignEngine(state, async () => {}, dice);
    await engine.roll(state.identities[1], randomUUID(), 'disadvantage');
    expect(engine.state.chat[0].roll?.result).toBe(2);
  });
  it('remembers processed message IDs in the persisted campaign', async () => {
    const { engine, lira } = fixture();
    const id = randomUUID();
    await engine.message(lira, id, 'Pierwsza wiadomość');
    const restored = new CampaignEngine(structuredClone(engine.state), async () => {});
    await restored.message(lira, id, 'Powtórzenie');
    expect(restored.state.chat.map((item) => item.text)).toEqual(['Pierwsza wiadomość']);
  });
  it('players cannot replace a map or hide a token', async () => {
    const { engine, lira } = fixture();
    expect(() => engine.setScene(lira, { width: 1000 })).toThrow('prowadzący');
    expect(() => engine.setVisibility(lira, 'borin', false)).toThrow('prowadzący');
  });
});
