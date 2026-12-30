import { vpnPeer } from '../src/server/table-access';
import { interfaces } from '../src/server/diagnostics';
import { receiveSnapshots } from '../src/shared/snapshot-stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import { createApp } from '../src/server/app';
import type { Ack, Snapshot } from '../src/shared/model';

let server: Awaited<ReturnType<typeof createApp>>;
let directory: string, address: string;
let clients: Socket[] = [];
beforeEach(async () => {
  const testRoot = path.join(process.cwd(), '.test-data');
  await mkdir(testRoot, { recursive: true });
  directory = await mkdtemp(path.join(testRoot, 'session-'));
  server = await createApp({ directory });
  address = await server.app.listen({ port: 0, host: '127.0.0.1' });
});
afterEach(async () => {
  clients.forEach((client) => client.disconnect());
  clients = [];
  await server?.close();
  await rm(directory, { recursive: true, force: true });
});
function connect(credential: string, extra: object = {}, observe?: (s: Snapshot) => void) {
  const client = io(address, {
    auth: { credential, ...extra },
    transports: ['websocket'],
    autoConnect: false,
    reconnection: false,
  });
  client.on('session:probe', (acknowledge: (...args: unknown[]) => void) => acknowledge(999999));
  if (observe) receiveSnapshots(client, observe);
  clients.push(client);
  return new Promise<{ client: Socket; state: Snapshot }>((resolve, reject) => {
    client.once('session:snapshot', (state) => resolve({ client, state }));
    client.once('connect_error', reject);
    client.connect();
  });
}
function request<T = unknown>(client: Socket, event: string, input: object): Promise<Ack<T>> {
  return new Promise((resolve, reject) =>
    client
      .timeout(3000)
      .emit(event, input, (timeout: Error | null, response: Ack<T>) =>
        timeout ? reject(timeout) : resolve(response),
      ),
  );
}

describe('real Socket.IO sessions', () => {
  it('measures latency on the server and counts multiple connections as one participant', async () => {
    const owner = server.engine.state.identities[1];
    const a = await connect(owner.credential);
    const b = await connect(owner.credential);
    const state = await request<Snapshot>(a.client, 'session:sync', {});
    if (!state.ok) throw Error(state.error);
    const participants = state.data.people.filter((p) => p.id === owner.id);
    expect(participants).toHaveLength(1);
    expect(participants[0].online).toBe(true);
    expect(participants[0].latencyMs).toBeGreaterThanOrEqual(0);
    expect(participants[0].latencyMs).toBeLessThan(3000);
    expect(JSON.stringify(participants)).not.toContain(owner.credential);
    a.client.disconnect();
    const next = await request<Snapshot>(b.client, 'session:sync', {});
    expect(next.ok && next.data.people.find((p) => p.id === owner.id)?.online).toBe(true);
  });

  it('creates real players, refreshes names, revokes all connections and persists renewed invitations', async () => {
    const { client: dm } = await connect(server.engine.state.identities[0].credential);
    const { client: outsider } = await connect(server.engine.state.identities[1].credential);
    const input = { kind: 'create', requestId: randomUUID(), name: '  Wiktor  ' };
    expect((await request(outsider, 'players:command', input)).ok).toBe(false);
    expect((await request(dm, 'players:command', input)).ok).toBe(true);
    expect((await request(dm, 'players:command', input)).ok).toBe(true);
    const players = server.engine.state.identities.filter((p) => p.name === 'Wiktor');
    expect(players).toHaveLength(1);
    const player = players[0];
    expect(player.id).not.toBe('borin');
    expect(
      (await request(dm, 'players:command', { ...input, requestId: randomUUID(), name: 'wiktor' }))
        .ok,
    ).toBe(false);
    const a = await connect(player.credential),
      b = await connect(player.credential);
    expect(a.state.invites).toBeUndefined();
    expect(JSON.stringify(a.state)).not.toContain(player.credential);
    expect(
      (
        await request(dm, 'players:command', {
          kind: 'rename',
          requestId: randomUUID(),
          playerId: player.id,
          name: 'Witek',
        })
      ).ok,
    ).toBe(true);
    const renamed = await request<Snapshot>(a.client, 'session:sync', {});
    expect(renamed.ok && renamed.data.me.name).toBe('Witek');
    expect(
      (await request(a.client, 'chat:message', { requestId: randomUUID(), text: 'Nowe imię' })).ok,
    ).toBe(true);
    expect(server.engine.state.chat.at(-1)?.author).toBe('Witek');
    const oldOwner = await connect(
      server.engine.state.identities.find((p) => p.id === 'borin')!.credential,
    );
    expect(
      (await request(oldOwner.client, 'token:begin', { tokenId: 'borin', dragId: randomUUID() }))
        .ok,
    ).toBe(true);
    expect(
      (
        await request(dm, 'players:command', {
          kind: 'assign',
          requestId: randomUUID(),
          characterId: 'borin',
          ownerId: player.id,
        })
      ).ok,
    ).toBe(true);
    const assigned = await request<Snapshot>(a.client, 'session:sync', {});
    expect(assigned.ok && assigned.data.characters.map((c) => c.id)).toEqual(['borin']);
    expect(
      (await request(a.client, 'token:begin', { tokenId: 'borin', dragId: randomUUID() })).ok,
    ).toBe(true);
    const revoked = new Promise<void>((resolve) => a.client.once('session:revoked', resolve));
    const disconnectedA = new Promise<void>((resolve) =>
      a.client.once('disconnect', () => resolve()),
    );
    const disconnectedB = new Promise<void>((resolve) =>
      b.client.once('disconnect', () => resolve()),
    );
    expect(
      (
        await request(dm, 'players:command', {
          kind: 'revoke',
          requestId: randomUUID(),
          playerId: player.id,
        })
      ).ok,
    ).toBe(true);
    await Promise.all([revoked, disconnectedA, disconnectedB]);
    await expect(connect(player.credential)).rejects.toThrow('Zaproszenie');
    expect(server.engine.state.characters.find((c) => c.id === 'borin')?.ownerId).toBe(player.id);
    let sync = await request<Snapshot>(dm, 'session:sync', {});
    expect(sync.ok && sync.data.invites?.find((p) => p.id === player.id)?.credential).toBe('');
    expect(
      (
        await request(dm, 'players:command', {
          kind: 'renew',
          requestId: randomUUID(),
          playerId: player.id,
        })
      ).ok,
    ).toBe(true);
    const renewed = server.engine.state.identities.find((p) => p.id === player.id)!;
    expect(renewed.credential).not.toBe(player.credential);
    const current = await connect(renewed.credential);
    expect(current.state.me.name).toBe('Witek');
    expect(current.state.characters[0].id).toBe('borin');
    expect(
      (await request(current.client, 'token:begin', { tokenId: 'borin', dragId: randomUUID() })).ok,
    ).toBe(true);
    clients.forEach((c) => c.disconnect());
    await server.close();
    server = await createApp({ directory });
    address = await server.app.listen({ port: 0, host: '127.0.0.1' });
    await expect(connect(player.credential)).rejects.toThrow('Zaproszenie');
    const restored = await connect(renewed.credential);
    expect(restored.state.characters[0].ownerId).toBe(player.id);
    expect(restored.state.me.name).toBe('Witek');
    sync = await request<Snapshot>(restored.client, 'session:sync', {});
    expect(sync.ok && sync.data.invites).toBeUndefined();
  });

  it('keeps submitted personal cards private and broadcasts the approved update once', async () => {
    const s = server.engine.state,
      { client: dm } = await connect(s.identities[0].credential),
      { client: owner } = await connect(s.identities[1].credential),
      { client: other } = await connect(s.identities[2].credential);
    const input = {
      requestId: randomUUID(),
      link: { profileId: randomUUID(), sourceId: 'private-source', sourceRevision: 7 },
      character: { ...s.characters[0], name: 'Lokalna karta', id: 'local-card', ownerId: 'dm' },
    };
    expect((await request(owner, 'personal:submit', input)).ok).toBe(true);
    const own = await request<Snapshot>(owner, 'session:sync', {}),
      foreign = await request<Snapshot>(other, 'session:sync', {});
    expect(own.ok && own.data.personalRequests).toHaveLength(1);
    expect(foreign.ok && foreign.data.personalRequests).toHaveLength(0);
    const decision = { requestId: randomUUID(), id: input.requestId, accept: true };
    expect((await request(other, 'personal:decision', decision)).ok).toBe(false);
    expect((await request(dm, 'personal:decision', decision)).ok).toBe(true);
    expect((await request(dm, 'personal:decision', decision)).ok).toBe(true);
    expect(
      server.engine.state.characters.filter((c) => c.personalLink?.sourceId === 'private-source'),
    ).toHaveLength(1);
    expect(server.engine.state.characters.at(-1)!.ownerId).toBe(s.identities[1].id);
  });

  it('keeps hidden drawings and pings private and persists a stroke only once', async () => {
    const state = server.engine.state;
    state.scene.fog = { enabled: true, revealed: ['0,0'] };
    const { client: dm } = await connect(state.identities[0].credential),
      { client: player } = await connect(state.identities[1].credential);
    const hidden = {
      requestId: randomUUID(),
      kind: 'draw',
      points: [
        { x: 500, y: 500 },
        { x: 550, y: 550 },
      ],
    };
    expect((await request(dm, 'scene:annotation', hidden)).ok).toBe(true);
    expect((await request(dm, 'scene:annotation', hidden)).ok).toBe(true);
    const dmState = await request<Snapshot>(dm, 'session:sync', {}),
      playerState = await request<Snapshot>(player, 'session:sync', {});
    expect(dmState.ok && dmState.data.scene.drawings?.length).toBe(1);
    expect(playerState.ok && playerState.data.scene.drawings?.length).toBe(0);
    let leaked = 0,
      received = 0;
    player.on('scene:ping', () => leaked++);
    dm.on('scene:ping', () => received++);
    expect(
      (
        await request(dm, 'scene:annotation', {
          requestId: randomUUID(),
          kind: 'ping',
          point: { x: 500, y: 500 },
        })
      ).ok,
    ).toBe(true);
    await request(player, 'session:sync', {});
    expect(leaked).toBe(0);
    expect(received).toBe(1);
    expect(
      (
        await request(player, 'scene:annotation', {
          requestId: randomUUID(),
          kind: 'ping',
          point: { x: 500, y: 500 },
        })
      ).ok,
    ).toBe(false);
  });
  it('isolates shop orders and makes retried purchase approval idempotent', async () => {
    const state = server.engine.state,
      person = state.identities[1],
      character = state.characters.find((c) => c.ownerId === person.id)!;
    character.money.gp = 100;
    const { client: dm } = await connect(state.identities[0].credential),
      { client: buyer } = await connect(person.credential),
      { client: other } = await connect(state.identities[2].credential);
    const id = randomUUID();
    expect(
      (
        await request(dm, 'shop:command', {
          requestId: randomUUID(),
          kind: 'offer',
          offer: {
            id,
            name: 'Potion',
            priceGP: 10,
            stock: 1,
            item: {
              id: 'pot',
              name: 'Potion',
              quantity: 1,
              location: 'backpack',
              category: 'potion',
            },
          },
        })
      ).ok,
    ).toBe(true);
    await request(dm, 'shop:command', { requestId: randomUUID(), kind: 'toggle', open: true });
    const orderId = randomUUID();
    await request(buyer, 'shop:command', {
      requestId: orderId,
      kind: 'buy',
      id,
      characterId: character.id,
    });
    const peer = await request<Snapshot>(other, 'session:sync', {});
    expect(peer.ok && peer.data.shop?.orders).toEqual([]);
    const approval = { requestId: randomUUID(), kind: 'approve', id: orderId };
    expect((await request(dm, 'shop:command', approval)).ok).toBe(true);
    expect((await request(dm, 'shop:command', approval)).ok).toBe(true);
    const saved = server.engine.state.characters.find((c) => c.id === character.id)!;
    expect(saved.money.gp).toBe(90);
    expect(server.engine.state.shop.offers[0].stock).toBe(0);
    expect(saved.inventory.filter((i) => i.name === 'Potion')).toHaveLength(1);
  });
  it('keeps other units reaction weapons and pending destinations private', async () => {
    const state = server.engine.state;
    state.combat.opportunities = [
      {
        id: 'secret-reaction',
        actorId: 'kobold-1',
        targetId: 'lira',
        weaponId: 'secret-weapon',
        from: { x: 1, y: 2 },
      },
    ];
    state.combat.pendingMovement = {
      actorId: 'kobold-1',
      from: { x: 1, y: 2 },
      to: { x: 999, y: 999 },
      cost: 5,
    };
    state.combat.help = [{ helperId: 'kobold-2', targetId: 'lira' }];
    state.scene.tokens.find((t) => t.id === 'kobold-2')!.visible = false;
    const { state: player } = await connect(state.identities[1].credential),
      { state: dm } = await connect(state.identities[0].credential);
    expect(player.combat.opportunities).toEqual([]);
    expect(player.combat.pendingMovement).toBeNull();
    expect(player.combat.help).toEqual([]);
    expect(JSON.stringify(player)).not.toContain('secret-weapon');
    expect(dm.combat.opportunities?.length).toBe(1);
  });
  it('filters fogged tokens and their turn logs, and keeps personal compendia private', async () => {
    const { client: dm } = await connect(server.engine.state.identities[0].credential),
      { client: player } = await connect(server.engine.state.identities[1].credential);
    expect(
      (
        await request(player, 'library:command', {
          requestId: randomUUID(),
          kind: 'save',
          entry: {
            id: 'my-gear',
            ownerId: 'dm',
            name: 'Prywatny drobiazg',
            kind: 'item',
            shared: false,
            tags: [],
            data: { id: 'gear', name: 'Prywatny drobiazg', quantity: 1, location: 'backpack' },
          },
        })
      ).ok,
    ).toBe(true);
    const dmState = await request<Snapshot>(dm, 'session:sync', {});
    if (!dmState.ok) throw Error('sync');
    expect(dmState.data.compendium).toEqual([]);
    expect((await request(dm, 'scene:fog', { requestId: randomUUID(), kind: 'cover' })).ok).toBe(
      true,
    );
    const start = await request(dm, 'combat:command', {
      requestId: randomUUID(),
      revision: server.engine.state.combat.revision,
      kind: 'start',
      tokenIds: ['lira', 'kobold-1'],
    });
    expect(start.ok).toBe(true);
    const response = await request<Snapshot>(player, 'session:sync', {});
    if (!response.ok) throw Error('sync');
    expect(response.data.scene.tokens.map((t) => t.id)).toEqual(['lira']);
    expect(response.data.combat.actors.map((t) => t.id)).toEqual(['lira']);
    expect(JSON.stringify(response.data.chat)).not.toContain('Kobold 1');
    expect(response.data.compendium?.[0].ownerId).toBe('lira');
    expect(
      (await request(player, 'scene:fog', { requestId: randomUUID(), kind: 'clear' })).ok,
    ).toBe(false);
    const target = server.engine.state.scene.tokens.find((t) => t.id === 'kobold-1')!;
    expect(
      (
        await request(dm, 'scene:fog', {
          requestId: randomUUID(),
          kind: 'paint',
          x: target.x,
          y: target.y,
          radius: 0,
        })
      ).ok,
    ).toBe(true);
    const revealed = await request<Snapshot>(player, 'session:sync', {});
    if (!revealed.ok) throw Error('sync');
    expect(revealed.data.scene.tokens.map((t) => t.id)).toContain('kobold-1');
  });
  it('starts combat only for DM, filters hidden initiative and combat logs, and preserves turns on reconnect', async () => {
    const { client: player } = await connect(server.engine.state.identities[1].credential);
    const { client: dm } = await connect(server.engine.state.identities[0].credential);
    const begin = {
      requestId: randomUUID(),
      kind: 'start',
      revision: 0,
      tokenIds: ['lira', 'borin', 'kobold-1'],
    };
    expect((await request(player, 'combat:command', begin)).ok).toBe(false);
    await request(dm, 'token:visibility', { tokenId: 'kobold-1', visible: false });
    expect((await request(dm, 'combat:command', begin)).ok).toBe(true);
    const response = await request<Snapshot>(player, 'session:sync', {});
    if (!response.ok) throw new Error('sync failed');
    expect(response.data.combat.active).toBe(true);
    expect(response.data.combat.actors.map((a) => a.id)).not.toContain('kobold-1');
    expect(JSON.stringify(response.data.chat)).not.toContain('Kobold 1');
    player.disconnect();
    const { state } = await connect(server.engine.state.identities[1].credential);
    expect(state.combat.round).toBe(1);
    const saved = JSON.parse(await readFile(path.join(directory, 'campaign.json'), 'utf8'));
    expect(saved.combat.actors).toHaveLength(3);
  });
  it('routes concentration checks only to the owner and DM, and rejects a foreign answer', async () => {
    const { client: dm } = await connect(server.engine.state.identities[0].credential);
    const { client: borin } = await connect(server.engine.state.identities[2].credential);
    const { client: lira } = await connect(server.engine.state.identities[1].credential);
    await request(borin, 'character:action', {
      requestId: randomUUID(),
      characterId: 'borin',
      kind: 'spell',
      key: 'invisibility',
      mode: 'normal',
      slotLevel: 2,
    });
    expect(server.engine.state.characters[1].concentration).toBeNull();
    expect(
      (
        await request(dm, 'action:decision', {
          requestId: randomUUID(),
          kind: 'approve',
          id: server.engine.state.proposals[0].id,
        })
      ).ok,
    ).toBe(true);
    const c = server.engine.state.characters[1];
    await request(dm, 'character:resource', {
      requestId: randomUUID(),
      characterId: 'borin',
      revision: c.revision,
      kind: 'hp',
      value: -1,
    });
    const response = await request<Snapshot>(borin, 'session:sync', {}),
      other = await request<Snapshot>(lira, 'session:sync', {});
    if (!response.ok || !other.ok) throw new Error('sync failed');
    const check = response.data.combat.checks.find((c) => c.success === null)!;
    expect(check.dc).toBe(10);
    expect(other.data.combat.checks).toHaveLength(0);
    expect(
      (
        await request(lira, 'combat:command', {
          requestId: randomUUID(),
          revision: response.data.combat.revision,
          kind: 'check',
          id: check.id,
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await request(borin, 'combat:command', {
          requestId: randomUUID(),
          revision: response.data.combat.revision,
          kind: 'check',
          id: check.id,
          choice: 'fail',
        })
      ).ok,
    ).toBe(true);
    expect(server.engine.state.characters[1].concentration).toBeNull();
  });
  it('filters private sheets and rejects editing or rolling another player character', async () => {
    const { client, state } = await connect(server.engine.state.identities[1].credential);
    expect(state.characters.map((c) => c.id)).toEqual(['lira']);
    expect(JSON.stringify(state.characters)).not.toContain('Wizard');
    const foreign = structuredClone(server.engine.state.characters[1]);
    foreign.notes = 'forged';
    expect(
      (await request(client, 'character:save', { requestId: randomUUID(), character: foreign })).ok,
    ).toBe(false);
    expect(
      (
        await request(client, 'character:action', {
          requestId: randomUUID(),
          characterId: 'borin',
          kind: 'spell',
          key: 'fire-bolt',
          mode: 'normal',
        })
      ).ok,
    ).toBe(false);
    const { state: dmState } = await connect(server.engine.state.identities[0].credential);
    expect(dmState.characters).toHaveLength(2);
  });
  it('broadcasts slot use, ignores forged roll bonuses and preserves sheets on reconnect', async () => {
    const { client: player } = await connect(server.engine.state.identities[2].credential);
    const { client: dm } = await connect(server.engine.state.identities[0].credential);
    const input = {
      requestId: randomUUID(),
      characterId: 'borin',
      kind: 'spell',
      key: 'sleep',
      mode: 'normal',
      slotLevel: 2,
      bonus: 999,
      dice: [20],
    };
    expect((await request(player, 'character:action', input)).ok).toBe(true);
    expect(server.engine.state.characters[1].slots[1].remaining).toBe(2);
    const update = new Promise<Snapshot>((resolve) => {
      const done = (snapshot: Snapshot) => {
        if (snapshot.characters.find((c) => c.id === 'borin')?.slots[1].remaining === 1) {
          dm.off('session:snapshot', done);
          resolve(snapshot);
        }
      };
      dm.on('session:snapshot', done);
    });
    expect(
      (
        await request(dm, 'action:decision', {
          requestId: randomUUID(),
          kind: 'approve',
          id: input.requestId,
        })
      ).ok,
    ).toBe(true);
    const snapshot = await update;
    expect(snapshot.characters[1].slots[1].remaining).toBe(1);
    expect(snapshot.chat.find((e) => e.id === input.requestId)?.roll?.dice).toHaveLength(7);
    expect(snapshot.chat.find((e) => e.id === input.requestId)?.roll?.bonus).toBe(0);
    expect((await request(player, 'character:action', input)).ok).toBe(true);
    player.disconnect();
    const { state } = await connect(server.engine.state.identities[2].credential);
    expect(state.characters[0].slots[1].remaining).toBe(1);
    expect(state.chat.filter((e) => e.roll)).toHaveLength(1);
    const saved = JSON.parse(await readFile(path.join(directory, 'campaign.json'), 'utf8'));
    expect(saved.characters[1].slots[1].remaining).toBe(1);
  });
  it('authenticates invitations and strips DM credentials from player snapshots', async () => {
    const { state } = await connect(server.engine.state.identities[1].credential, {
      role: 'dm',
      id: 'dm',
    });
    expect(state.me.role).toBe('player');
    expect(state.invites).toBeUndefined();
    expect(JSON.stringify(state)).not.toContain(server.engine.state.identities[0].credential);
    await expect(connect('invalid-invitation')).rejects.toThrow('Zaproszenie');
  });
  it('synchronizes a movement, rejects another owner and supplies the committed position after reconnect', async () => {
    const { client: a } = await connect(server.engine.state.identities[1].credential);
    const { client: b } = await connect(server.engine.state.identities[2].credential);
    const dragId = randomUUID();
    expect((await request(b, 'token:begin', { tokenId: 'lira', dragId })).ok).toBe(false);
    expect((await request(a, 'token:begin', { tokenId: 'lira', dragId })).ok).toBe(true);
    const data = {
      tokenId: 'lira',
      dragId,
      requestId: randomUUID(),
      revision: 0,
      seq: 1,
      x: 700,
      y: 600,
    };
    const update = new Promise<Snapshot>((resolve) => b.once('session:snapshot', resolve));
    expect((await request(a, 'token:commit', data)).ok).toBe(true);
    expect((await update).scene.tokens[0]).toMatchObject({ x: 696, y: 600, revision: 1 });
    expect((await request(a, 'token:commit', data)).ok).toBe(true);
    a.disconnect();
    const { state } = await connect(server.engine.state.identities[1].credential);
    expect(state.scene.tokens[0]).toMatchObject({ x: 696, y: 600, revision: 1 });
    const saved = JSON.parse(await readFile(path.join(directory, 'campaign.json'), 'utf8'));
    expect(saved.scene.tokens[0].x).toBe(696);
  });
  it('filters hidden units on the server and prevents players changing visibility', async () => {
    const { client: dm } = await connect(server.engine.state.identities[0].credential);
    const { client: player } = await connect(server.engine.state.identities[1].credential);
    expect(
      (await request(player, 'token:visibility', { tokenId: 'kobold-1', visible: false })).ok,
    ).toBe(false);
    await request(dm, 'token:visibility', { tokenId: 'kobold-1', visible: false });
    const response = await request<Snapshot>(player, 'session:sync', {});
    expect(response.ok && response.data.scene.tokens.some((token) => token.id === 'kobold-1')).toBe(
      false,
    );
  });
  it('releases dragging on disconnect and does not persist preview coordinates', async () => {
    const { client } = await connect(server.engine.state.identities[1].credential);
    const dragId = randomUUID();
    await request(client, 'token:begin', { tokenId: 'lira', dragId });
    await request(client, 'token:preview', { tokenId: 'lira', dragId, seq: 1, x: 900, y: 700 });
    client.disconnect();
    const { client: restored, state } = await connect(server.engine.state.identities[1].credential);
    expect(state.scene.tokens[0].x).toBe(408);
    expect(
      (await request(restored, 'token:begin', { tokenId: 'lira', dragId: randomUUID() })).ok,
    ).toBe(true);
  });
  it('does not expose a local host session to a hostile browser origin', async () => {
    const response = await fetch(`${address}/api/local-session`, {
      headers: { Origin: 'https://outside.example' },
    });
    expect(response.status).toBe(403);
  });
  it('validates message size and permits only DM map uploads', async () => {
    const { client } = await connect(server.engine.state.identities[1].credential);
    expect(
      (await request(client, 'chat:message', { requestId: randomUUID(), text: 'x'.repeat(501) }))
        .ok,
    ).toBe(false);
    const response = await fetch(`${address}/api/map`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${server.engine.state.identities[1].credential}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'map', data: 'invalid' }),
    });
    expect(response.status).toBe(403);
  });
  it('keeps 50 committed moves in sync and restores the final position after a host restart', async () => {
    const credential = server.engine.state.identities[1].credential;
    const { client: player } = await connect(credential);
    for (let index = 0; index < 50; index++) {
      const dragId = randomUUID();
      expect((await request(player, 'token:begin', { tokenId: 'lira', dragId })).ok).toBe(true);
      expect(
        (
          await request(player, 'token:commit', {
            tokenId: 'lira',
            dragId,
            requestId: randomUUID(),
            seq: 1,
            revision: index,
            x: 408 + (index % 10) * 48,
            y: 504,
          })
        ).ok,
      ).toBe(true);
    }
    const result = await request<Snapshot>(player, 'session:sync', {});
    expect(result.ok && result.data.scene.tokens[0]).toMatchObject({
      x: 840,
      y: 504,
      revision: 50,
    });
    clients.forEach((client) => client.disconnect());
    clients = [];
    await server.close();
    server = await createApp({ directory });
    address = await server.app.listen({ port: 0, host: '127.0.0.1' });
    const { state } = await connect(credential);
    expect(state.scene.tokens[0]).toMatchObject({ x: 840, y: 504, revision: 50 });
  });
});

it('keeps six seats synchronized across twelve windows during concurrent chat, movement and reconnect', async () => {
  const seats = server.engine.state.identities;
  for (let i = 3; i < 6; i++)
    seats.push({
      id: 'player-' + i,
      name: 'Gracz ' + i,
      role: 'player',
      credential: randomUUID().replaceAll('-', '') + randomUUID().slice(0, 8),
    });
  const windows = await Promise.all(
    seats.flatMap((p) => [connect(p.credential), connect(p.credential)]),
  );
  const sync = async (client: Socket) => {
    const result = await request<Snapshot>(client, 'session:sync', {});
    if (!result.ok) throw Error(result.error);
    expect(result.data.people.filter((p) => p.online)).toHaveLength(6);
    return result.data;
  };
  await Promise.all(windows.map((w) => sync(w.client)));
  const times: number[] = [];
  const move = async () => {
    const dragId = randomUUID(),
      tokenId = 'lira',
      client = windows[2].client;
    expect((await request(client, 'token:begin', { tokenId, dragId })).ok).toBe(true);
    expect(
      (
        await request(client, 'token:commit', {
          tokenId,
          dragId,
          requestId: randomUUID(),
          revision: 0,
          seq: 1,
          x: 700,
          y: 600,
        })
      ).ok,
    ).toBe(true);
  };
  for (let round = 0; round < 6; round++) {
    await Promise.all([
      round === 1 ? move() : Promise.resolve(),
      ...seats.map(async (p, i) => {
        const start = performance.now();
        const result = await request(windows[2 * i + (round % 2)].client, 'chat:message', {
          requestId: randomUUID(),
          text: p.name + ' ' + round,
        });
        expect(result.ok).toBe(true);
        times.push(performance.now() - start);
      }),
    ]);
  }
  windows[3].client.disconnect();
  await sync(windows[2].client);
  windows[3] = await connect(seats[1].credential);
  await Promise.all(
    windows.map(async (w) => {
      const snapshot = await sync(w.client);
      expect(snapshot.chat.filter((m) => m.kind === 'message')).toHaveLength(36);
      expect(snapshot.scene.tokens.find((t) => t.id === 'lira')).toMatchObject({
        revision: 1,
        x: 696,
        y: 600,
      });
    }),
  );
  times.sort((a, b) => a - b);
  console.log(
    '12 windows, chat ack ms median/p95/max',
    ...[times[18], times[34], times[35]].map(Math.round),
  );
}, 60000);

it('synchronizes five parallel drags with a DM and a second panel per seat in the arena', async () => {
  const { buildDemo } = await import('../demo/scena');
  const demo = await buildDemo(directory, true);
  server.engine.state = demo;
  const dm = await connect(demo.identities[0].credential);
  for (const tokenId of ['lin', 'sora', 'ivar']) {
    const added = await request(dm.client, 'players:command', {
      kind: 'create',
      name: 'Gracz ' + tokenId,
      requestId: randomUUID(),
    });
    if (!added.ok) throw Error(added.error);
    const state = server.engine.state;
    const owner = state.identities.find((p) => p.name === 'Gracz ' + tokenId)!.id;
    state.characters.find((c) => c.id === tokenId)!.ownerId = owner;
    state.scene.tokens.find((t) => t.id === tokenId)!.ownerId = owner;
  }
  const seats = server.engine.state.identities;
  const panels = await Promise.all(seats.map((p) => connect(p.credential)));
  const movers = await Promise.all(
    seats.slice(1).map(async (p) => {
      const { client } = await connect(p.credential);
      const tokenId = ['lira', 'borin'].includes(p.id) ? p.id : p.name.split(' ')[1];
      return { client, tokenId };
    }),
  );
  expect(clients).toHaveLength(12);
  const start = performance.now();
  for (let round = 0; round < 4; round++) {
    await Promise.all(
      movers.map(async ({ client, tokenId }, i) => {
        const move = { tokenId, dragId: randomUUID() };
        const begin = await request(client, 'token:begin', move);
        if (!begin.ok) throw Error(begin.error);
        const x = 456 + i * 48,
          y = 360 + 48 * round;
        for (let seq = 1; seq <= 5; seq++)
          client.emit('token:preview', { ...move, seq, x, y: y - 5 + seq });
        const result = await request(client, 'token:commit', {
          ...move,
          x,
          y,
          revision: round,
          seq: 6,
          requestId: randomUUID(),
        });
        if (!result.ok) throw Error(result.error);
      }),
    );
  }
  console.log(
    'Arena tokens, 20 parallel commits in 4 rounds ms',
    demo.scene.tokens.length,
    Math.round(performance.now() - start),
  );
  for (const { client } of [dm, ...panels, ...movers]) {
    const sync = await request<Snapshot>(client, 'session:sync', {});
    if (!sync.ok) throw Error(sync.error);
    expect(sync.data.people.filter((p) => p.online)).toHaveLength(6);
    for (const [i, { tokenId }] of movers.entries())
      expect(sync.data.scene.tokens.find((t) => t.id === tokenId)).toMatchObject({
        revision: 4,
        x: 456 + i * 48,
        y: 504,
      });
  }
}, 60000);

it('keeps new and legacy views equivalent, including reassignment, hidden tokens and missed updates', async () => {
  const [dm, lira, borin] = server.engine.state.identities;
  const host = await connect(dm.credential);
  const latest: Snapshot[] = [];
  const peers = await Promise.all(
    [borin, borin, lira].map((p, i) => connect(p.credential, { delta: 1 }, (s) => (latest[i] = s))),
  );
  const old = await connect(borin.credential);
  const verify = async () => {
    for (const [i, p] of peers.entries()) {
      const full = await request<Snapshot>(p.client, 'session:sync', {});
      if (!full.ok) throw Error(full.error);
      const stable = (s: Snapshot) => ({ ...s, people: s.people.map((p) => p.id) });
      await expect.poll(() => stable(latest[i])).toEqual(stable(full.data));
      expect(latest[i].invites).toBeUndefined();
      expect(JSON.stringify(latest[i])).not.toContain(dm.credential);
    }
  };
  const prior = latest[0].characters;
  const legacy = new Promise<Snapshot>((resolve) => old.client.once('session:snapshot', resolve));
  expect(
    (await request(host.client, 'chat:message', { requestId: randomUUID(), text: 'test' })).ok,
  ).toBe(true);
  expect((await legacy).chat.at(-1)?.text).toBe('test');
  await verify();
  expect(latest[0].characters).toBe(prior);
  // Lose the baseline on just one of the two windows. The next update must repair it.
  let repairs = 0;
  peers[0].client.on('session:snapshot', () => repairs++);
  peers[0].client.prependAny((event, value) => {
    if (event === 'session:delta' && !repairs) value.base = -1;
  });
  expect(
    (await request(host.client, 'token:visibility', { tokenId: 'kobold-1', visible: false })).ok,
  ).toBe(true);
  await verify();
  expect(repairs).toBe(1);
  expect(latest[0].scene.tokens.some((t) => t.id === 'kobold-1')).toBe(false);
  expect(
    (
      await request(host.client, 'players:command', {
        kind: 'assign',
        requestId: randomUUID(),
        characterId: 'borin',
        ownerId: lira.id,
      })
    ).ok,
  ).toBe(true);
  await verify();
  expect(latest[0].characters).toHaveLength(0);
  expect(latest[2].characters.some((c) => c.id === 'borin')).toBe(true);
});

it('recovers even when a missing delta is followed by a lost resync request', async () => {
  const [dm, owner] = server.engine.state.identities;
  const host = await connect(dm.credential);
  let latest: Snapshot | undefined;
  const peer = await connect(owner.credential, { delta: 1 }, (s) => (latest = s));
  let attempts = 0;
  const remote = server.io.sockets.sockets.get(peer.client.id!)!;
  remote.use(([event], next) => {
    if (event === 'session:resync' && ++attempts === 1) return;
    next();
  });
  // Suppress one application message without closing the transport.
  const drop = (event: string, ...args: unknown[]) => {
    if (event === 'session:delta') {
      peer.client.offAny(drop);
      (args[0] as { base: number }).base = -1;
    }
  };
  peer.client.prependAny(drop);
  for (const text of ['before', 'after'])
    expect((await request(host.client, 'chat:message', { text, requestId: randomUUID() })).ok).toBe(
      true,
    );
  await expect.poll(() => latest?.chat.at(-1)?.text, { timeout: 5500 }).toBe('after');
  expect(attempts).toBe(2);
  expect(latest?.revision).toBe(server.engine.state.revision);
});

it('recovers the last update on an idle table when only the heartbeat reveals a gap', async () => {
  const [dm, owner] = server.engine.state.identities;
  const host = await connect(dm.credential);
  let latest: Snapshot | undefined;
  const peer = await connect(owner.credential, { delta: 1 }, (s) => (latest = s));
  const remote = server.io.sockets.sockets.get(peer.client.id!)!;
  const handlers = peer.client.listeners('session:delta').slice();
  peer.client.off('session:delta');
  expect(
    (await request(host.client, 'chat:message', { text: 'idle', requestId: randomUUID() })).ok,
  ).toBe(true);
  remote.emit('probe:barrier');
  await new Promise<void>((resolve) => peer.client.once('probe:barrier', resolve));
  for (const handler of handlers) peer.client.on('session:delta', handler);
  expect(latest?.chat.at(-1)?.text).not.toBe('idle');
  await expect.poll(() => latest?.chat.at(-1)?.text, { timeout: 7500 }).toBe('idle');
});

it('offers the Tailscale interface ahead of LAN without relying on a public lookup', () => {
  const v4 = {
    family: 'IPv4' as const,
    internal: false,
    address: '192.168.10.2',
    netmask: '255.255.255.0',
    cidr: null,
    mac: '00:00:00:00:00:00',
  };
  expect(
    interfaces({
      Ethernet: [v4],
      Tailscale: [{ ...v4, address: '100.64.10.2' }],
      lo: [{ ...v4, internal: true }],
    }),
  ).toEqual([
    { ip: '100.64.10.2', kind: 'Tailscale' },
    { ip: v4.address, kind: 'LAN' },
  ]);
});
it('limits diagnostics and network addresses to the DM and aggregates both windows', async () => {
  const [dm, owner] = server.engine.state.identities;
  const host = await connect(dm.credential);
  const peer = await connect(owner.credential);
  const panel = await connect(owner.credential);
  for (const event of ['session:diagnostics', 'session:addresses'])
    expect((await request(peer.client, event, {})).ok).toBe(false);
  await request(peer.client, 'chat:message', { text: 'próba', requestId: randomUUID() });
  const read = async () => {
    const result = await request<import('../src/shared/diagnostics').Diagnostics>(
      host.client,
      'session:diagnostics',
      {},
    );
    if (!result.ok) throw Error(result.error);
    const data = result.data;
    for (const p of server.engine.state.identities)
      expect(JSON.stringify(data)).not.toContain(p.credential);
    expect(data.timings.compute.count).toBeGreaterThan(0);
    expect(data.timings.save.count).toBeGreaterThan(0);
    expect(data.timings.broadcast.count).toBeGreaterThan(0);
    const user = data.seats.find((p) => p.id === owner.id)!;
    expect(user.tx).toBeGreaterThan(0);
    expect(user.rx).toBeGreaterThan(0);
    return user;
  };
  expect(await read()).toMatchObject({ windows: 2, disconnects: 0 });
  panel.client.disconnect();
  await expect.poll(read).toMatchObject({ windows: 1, disconnects: 0 });
  peer.client.disconnect();
  await expect.poll(read).toMatchObject({ windows: 0, disconnects: 1 });
});
it('serves private PNGs only to authorized participants and revokes access', async () => {
  const [dm, owner, other] = server.engine.state.identities;
  const auth = (credential: string) => ({ authorization: 'Bearer ' + credential });
  const get = (url: string, key = '') =>
    server.app.inject({ method: 'GET', url, headers: auth(key) });
  const upload = await server.app.inject({
    method: 'POST',
    url: '/api/portrait',
    headers: auth(owner.credential),
    payload: {
      data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0c8AAAAASUVORK5CYII=',
    },
  });
  expect(upload.statusCode).toBe(200);
  const url = upload.json().url;
  expect((await get(url)).statusCode).toBe(403);
  expect((await get(url, owner.credential)).statusCode).toBe(200);
  expect((await get(url, other.credential)).statusCode).toBe(404);
  const allowed = await get(url, dm.credential);
  expect(allowed.statusCode).toBe(200);
  expect(allowed.headers['cache-control']).toContain('no-store');
  expect(allowed.headers['referrer-policy']).toBe('no-referrer');
  const player = await connect(other.credential);
  const character = server.engine.state.characters.find((c) => c.ownerId === other.id)!;
  expect(
    (
      await request(player.client, 'character:save', {
        requestId: randomUUID(),
        character: { ...character, portrait: url },
      })
    ).ok,
  ).toBe(false);
  const png = await readFile('demo/maps/Krypta.png');
  const map = await server.app.inject({
    method: 'POST',
    url: '/api/map',
    headers: auth(dm.credential),
    payload: { name: 'prywatna', data: png.toString('base64'), archive: true },
  });
  expect(map.statusCode).toBe(200);
  const path = server.engine.state.compendium.find((e) => e.name === 'prywatna')!.data
    .mapUrl as string;
  expect((await get(path, dm.credential)).statusCode).toBe(200);
  expect((await get(path, other.credential)).statusCode).toBe(404);
  server.engine.state.scene.mapUrl = path;
  expect((await get(path, other.credential)).statusCode).toBe(200);
  server.engine.state.identities.find((p) => p.id === other.id)!.disabled = true;
  expect((await get(path, other.credential)).statusCode).toBe(403);
  expect((await get('/assets/maps/campaign.json', dm.credential)).statusCode).toBe(404);
});

it('requires both the selected Tailscale address and a Tailscale peer', () => {
  const host = { kind: 'Tailscale' as const, ip: '100.90.10.2' };
  expect(vpnPeer({ localAddress: host.ip, remoteAddress: '100.100.1.1' }, host)).toBe(true);
  expect(vpnPeer({ localAddress: host.ip, remoteAddress: '192.168.1.5' }, host)).toBe(false);
  expect(vpnPeer({ localAddress: '192.168.1.2', remoteAddress: '100.100.1.1' }, host)).toBe(false);
});

it('enforces VPN on live sockets, HTTP and restart, including adapter loss', async () => {
  await server.close();
  const vpn = '127.0.0.2';
  let online = true;
  const start = async () => {
    server = await createApp({
      directory,
      networkScan: () => (online ? [{ kind: 'VPN', ip: vpn }] : []),
    });
    await server.app.listen({ host: '0.0.0.0', port: 0 });
    const endpoint = server.app.server.address();
    if (!endpoint || typeof endpoint === 'string') throw Error();
    address = 'http://127.0.0.1:' + endpoint.port;
    return address;
  };
  let base = await start();
  const [dm, owner] = server.engine.state.identities;
  const admin = (await connect(dm.credential)).client;
  const guest = (await connect(owner.credential)).client;
  const mode = (selected: string | null) => request(admin, 'session:access', { selected });
  expect((await request(guest, 'session:access', { selected: null })).ok).toBe(false);
  expect((await mode('192.168.0.1')).ok).toBe(false);
  const route = (ip: string) => base.replace('127.0.0.1', ip);
  address = route('127.0.0.3');
  const lan = (await connect(owner.credential)).client;
  address = route(vpn);
  const peer = (await connect(owner.credential)).client;
  expect((await mode(vpn)).ok).toBe(true);
  await expect.poll(() => lan.connected).toBe(false);
  expect(peer.connected).toBe(true);
  expect((await fetch(address + '/api/health')).ok).toBe(true);
  address = route('127.0.0.3');
  await expect(
    fetch(address + '/api/health', { headers: { 'X-Forwarded-For': vpn } }),
  ).rejects.toThrow();
  await expect(connect(owner.credential)).rejects.toThrow();
  online = false;
  await expect.poll(() => peer.connected, { timeout: 3500 }).toBe(false);
  await expect(fetch(route(vpn) + '/api/health')).rejects.toThrow();
  expect(admin.connected).toBe(true);
  await server.close();
  base = await start();
  await expect(fetch(route(vpn) + '/api/health')).rejects.toThrow();
  const again = (await connect(dm.credential)).client;
  online = true;
  expect((await fetch(route(vpn) + '/api/health')).ok).toBe(true);
  expect((await request(again, 'session:access', { selected: null })).ok).toBe(true);
  expect((await fetch(route('127.0.0.3') + '/api/health')).ok).toBe(true);
}, 20000);
