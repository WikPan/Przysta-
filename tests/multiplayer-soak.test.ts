import type { Diagnostics } from '../src/shared/diagnostics';
import { vpnLink } from './vpn-link';
import { receiveSnapshots } from '../src/shared/snapshot-stream';
import { it, expect } from 'vitest';
import { randomUUID as uid } from 'node:crypto';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { buildDemo } from '../demo/scena';
import { createApp } from '../src/server/app';
import type { Snapshot, Ack } from '../src/shared/model';

const rounds = Number(process.env.PRZYSTAN_SOAK_ROUNDS || 0);
it.runIf(rounds > 0)(
  'plays a live multiplayer battle, reconnects, retries and recovers after restart',
  async () => {
    await mkdir('.test-data', { recursive: true });
    const directory = await mkdtemp(path.resolve('.test-data', 'soak-'));
    const demo = await buildDemo(directory, true);
    const heroes = ['lira', 'borin', 'lin', 'sora', 'ivar'];
    for (const id of heroes.slice(2)) {
      demo.identities.push({
        id,
        role: 'player',
        name: id,
        credential: uid().replaceAll('-', '') + uid().replaceAll('-', '').slice(0, 16),
      });
      demo.characters.find((c) => c.id === id)!.ownerId = id;
      demo.scene.tokens.find((t) => t.id === id)!.ownerId = id;
    }
    const foes = Array.from({ length: 15 }, (_, i) => 'zombie-' + i);
    for (const [i, id] of foes.entries()) {
      if (i >= 6) {
        demo.characters.push({
          ...structuredClone(demo.characters.find((c) => c.id === foes[0])!),
          id,
          name: 'Zombie ' + (i + 1),
        });
        demo.scene.tokens.push({
          ...demo.scene.tokens.find((t) => t.id === foes[0])!,
          id,
          name: 'Zombie ' + (i + 1),
          x: 1080 + 48 * (i % 3),
          y: 312 + 48 * Math.floor(i / 3),
        });
      }
    }
    // Durable sparring targets keep the number of turns stable across random dice rolls.
    for (const id of ['ivar', 'lin', foes[0]]) {
      Object.assign(demo.characters.find((c) => c.id === id)!.hp, { max: 2000, current: 2000 });
      Object.assign(
        demo.scene.tokens.find((t) => t.id === id)!,
        { x: 840, y: 504 + 48 * ['ivar', foes[0], 'lin'].indexOf(id) },
      );
    }
    await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(demo));
    let server = await createApp({ directory });
    const start = () => server.app.listen({ host: '127.0.0.1', port: 0 });
    let address = await start();
    const vpn = process.env.PRZYSTAN_VPN === '1' ? await vpnLink() : undefined;
    let vpnAddress = vpn?.route(address);
    const remoteTimes: number[] = [];
    const offline = new Set<string>();
    let recoveryMs = 0;
    const clients = new Map<string, Socket>(),
      last = new Map<string, Snapshot>(),
      times: number[] = [];
    const begun = performance.now();
    let wireBytes = 0,
      rejoins = 0,
      turns = 0,
      spells = 0,
      attacks = 0,
      frames = 0;
    const seats = ['dm', ...heroes],
      windows = seats.flatMap((id) => [id, id + '-panel']);
    const join = async (key: string) => {
      const credential = demo.identities.find((p) => p.id === key.split('-')[0])!.credential;
      const socket = io(vpnAddress && !key.startsWith('dm') ? vpnAddress : address, {
        auth: { credential, delta: 1 },
        autoConnect: false,
        reconnection: !!vpn,
        reconnectionDelay: 700,
        transports: ['websocket'],
      });
      clients.set(key, socket);
      socket.on('disconnect', () => offline.add(key));
      socket.on('session:probe', (ack: () => void) => ack());
      receiveSnapshots(socket, (s: Snapshot) => {
        offline.delete(key);
        last.set(key, s);
        frames++;
      });
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('join timeout ' + key)), 8000);
        socket.once('session:snapshot', () => {
          clearTimeout(timer);
          resolve();
        });
        socket.once('connect_error', (e) => {
          clearTimeout(timer);
          reject(e);
        });
        socket.connect();
        socket.io.engine.on('packet', (packet) => {
          if (
            packet.type === 'message' &&
            typeof packet.data === 'string' &&
            (packet.data.includes('"session:snapshot"') || packet.data.includes('"session:delta"'))
          )
            wireBytes += Buffer.byteLength(packet.data);
        });
      });
    };
    const disconnect = (key: string) => {
      clients.get(key)!.disconnect();
      last.delete(key);
    };
    const quit = async () => {
      windows.forEach((k) => clients.get(k)?.disconnect());
      await server.close();
    };
    const send = async (key: string, event: string, input: Record<string, unknown>) => {
      const at = performance.now();
      const ack: Ack<unknown> = await clients.get(key)!.timeout(3000).emitWithAck(event, input);
      const elapsed = performance.now() - at;
      times.push(elapsed);
      if (!key.startsWith('dm')) remoteTimes.push(elapsed);
      if (!ack.ok) throw Error([turns, key, event, input.kind, input.key, ack.error].join(' '));
    };
    const state = () => server.engine.state;
    const hero = (id: string) => state().characters.find((c) => c.id === id)!;
    const ready = async (key: string) => {
      const until = performance.now() + 4000;
      while (last.get(key)?.revision !== state().revision) {
        if (performance.now() > until) throw Error('Missing snapshot ' + key);
        await pause(5);
      }
    };
    const combat = async (kind: string, key = 'dm', extra = {}) => {
      await ready(key);
      return send(key, 'combat:command', {
        kind,
        revision: last.get(key)!.combat.revision,
        requestId: uid(),
        ...extra,
      });
    };
    const action = async (
      id: string,
      kind: string,
      key: string,
      targetIds: string[],
      slotLevel = 0,
      rejoin = false,
    ) => {
      const seat = hero(id).ownerId;
      await ready(seat);
      const input = {
        requestId: uid(),
        characterId: id,
        ammoId: hero(id).inventory.find((i) => i.ammo?.kind === 'arrows')?.id,
        kind,
        key,
        targetIds,
        mode: 'normal',
        targeted: true,
        slotLevel,
        undeadForm: 'skeleton',
        combatRevision: state().combat.active ? last.get(seat)!.combat.revision : undefined,
      };
      if (vpn && key === 'haste') {
        // Cut the downstream path after the server saves the command but before the ACK arrives.
        const pending = clients
          .get(seat)!
          .timeout(5000)
          .emitWithAck('character:action', input)
          .then(
            () => false,
            () => true,
          );
        await expect
          .poll(() => state().proposals.some((p) => p.id === input.requestId), {
            interval: 5,
            timeout: 3000,
          })
          .toBe(true);
        vpn.interrupt();
        const started = performance.now();
        await send('dm', 'action:decision', {
          requestId: uid(),
          kind: 'approve',
          id: input.requestId,
        });
        await send('dm', 'chat:message', { requestId: uid(), text: 'Podczas przerwy' });
        expect(await pending).toBe(true);
        await pause(Math.max(0, 13000 - (performance.now() - started)));
        expect(offline.size).toBe(10);
        const restored = performance.now();
        vpn.restore();
        await expect.poll(() => offline.size, { timeout: 16000 }).toBe(0);
        recoveryMs = Math.round(performance.now() - restored);
        await check();
        for (const k of windows)
          expect(last.get(k)!.chat.some((e) => e.text === 'Podczas przerwy')).toBe(true);
        const revision = state().revision;
        await send(seat, 'character:action', input);
        expect(state().revision).toBe(revision);
        expect(hero(id).slots[2].remaining).toBe(
          demo.characters.find((c) => c.id === id)!.slots[2].remaining - 1,
        );
        expect(state().proposals).toHaveLength(0);
        console.log('VPN recovered', recoveryMs, 'ms after 13 s outage, 10 windows, one lost ACK');
        spells++;
        return;
      }
      await send(seat, 'character:action', input);
      if (seat !== 'dm') {
        expect(state().proposals.map((p) => p.id)).toContain(input.requestId);
        if (rejoin) {
          disconnect(seat);
          disconnect(seat + '-panel');
        }
        await send('dm', 'action:decision', {
          requestId: uid(),
          kind: 'approve',
          id: input.requestId,
        });
        if (rejoin) {
          await Promise.all([join(seat), join(seat + '-panel')]);
          rejoins++;
          const revision = state().revision;
          await send(seat, 'character:action', input);
          expect(state().revision).toBe(revision);
          expect(state().proposals).toHaveLength(0);
        }
      }
      if (kind === 'spell') spells++;
      else attacks++;
    };
    const check = async () => {
      await expect
        .poll(() => windows.every((k) => last.get(k)?.revision === state().revision), {
          timeout: 4000,
        })
        .toBe(true);
      for (const key of windows) {
        const s = last.get(key)!;
        expect(s.combat.currentId, key).toBe(state().combat.currentId);
        expect(s.combat.round).toBe(state().combat.round);
        expect(s.combat.actors.map((x) => x.id)).toEqual(state().combat.actors.map((x) => x.id));
        for (const c of state().characters.filter(
          (c) => c.ownerId === s.me.id || s.me.role === 'dm',
        )) {
          const copy = s.characters.find((v) => v.id === c.id)!;
          expect(copy?.hp.current, c.name).toBe(c.hp.current);
          expect(copy.slots.map((x) => x.remaining)).toEqual(c.slots.map((x) => x.remaining));
          expect(copy.concentration).toEqual(c.concentration);
          expect(copy.summon?.controllerId).toBe(c.summon?.controllerId);
        }
      }
    };
    try {
      await Promise.all(windows.map(join));
      await action('borin', 'spell', 'animate-dead', ['body-0', 'body-1', 'body-2'], 4, true);
      expect(hero('borin').slots[3].remaining).toBe(0);
      const skeletons = state()
        .characters.filter((c) => c.summon?.parentId === 'borin')
        .map((c) => c.id);
      expect(skeletons).toHaveLength(4);
      const tokenIds = [...heroes, ...skeletons, ...foes];
      const acceptRolls = async () => {
        for (const e of state().chat)
          if (e.roll?.review?.status === 'pending')
            await send(hero(e.roll.review.actorId).ownerId, 'dice:review', {
              entryId: e.id,
              kind: 'accept',
              requestId: uid(),
            });
      };
      await combat('start', 'dm', { tokenIds });
      await acceptRolls();
      expect(state().combat.actors).toHaveLength(tokenIds.length);
      await check();
      while (state().combat.round <= rounds) {
        const { currentId: id, round } = state().combat;
        if (!id || turns >= rounds * tokenIds.length) throw Error('Stalled at turn ' + turns);
        const seat = hero(id).ownerId;
        if (id === 'lira' && round === 1) await action(id, 'spell', 'haste', ['lira'], 3, true);
        else if (id === 'lira' && round === 11) {
          expect(
            state().combat.effects.some((e) => e.actorId === id && e.condition === 'lethargy'),
          ).toBe(true);
          const rev = state().revision;
          await expect(action(id, 'spell', 'fire-bolt', [foes[0]])).rejects.toThrow(
            'niezdolna do działania',
          );
          expect(state().revision).toBe(rev);
        } else if (['borin', 'sora', 'lira'].includes(id))
          await action(id, 'spell', 'fire-bolt', [foes[0]], 0, id === 'sora' && round % 3 === 0);
        else if (skeletons.includes(id)) await action(id, 'weapon', 'skeleton-bow', [foes[0]]);
        else if (id === 'ivar' || id === 'lin')
          await action(id, 'weapon', hero(id).weapons[0].id, [foes[0]]);
        else if (id === foes[0]) await action(id, 'weapon', 'slam', ['lin']);
        if (id === foes[1]) {
          const away = heroes[round % 5];
          disconnect(away);
          disconnect(away + '-panel');
          await Promise.all(
            seats
              .filter((k) => k !== away)
              .map((k) =>
                send(k, 'chat:message', { text: 'Runda ' + round + ' ' + k, requestId: uid() }),
              ),
          );
          await Promise.all([join(away), join(away + '-panel')]);
          rejoins++;
          expect(last.get(away)!.chat.some((e) => e.text === 'Runda ' + round + ' dm')).toBe(true);
        }
        await acceptRolls();
        await pause(100);
        await combat('next', seat);
        turns++;
        if (round !== state().combat.round) {
          await check();
          if (vpn) {
            const stats: Ack<Diagnostics> = await clients
              .get('dm')!
              .timeout(3000)
              .emitWithAck('session:diagnostics', {});
            if (!stats.ok) throw Error(stats.error);
            const { seats, timings } = stats.data;
            expect(seats.filter((p) => p.online)).toHaveLength(6);
            expect(
              seats.every((p) => p.windows === 2 && p.rx > 0 && p.tx > 0 && p.ping !== null),
            ).toBe(true);
            expect(seats.filter((p) => p.id !== 'dm').every((p) => p.disconnects >= 1)).toBe(true);
            expect(timings.save.count).toBeGreaterThan(0);
            expect(timings.compute.count).toBeGreaterThan(0);
            expect(JSON.stringify(stats.data)).not.toContain(demo.identities[0].credential);
            const denied = await clients
              .get('lin')!
              .timeout(3000)
              .emitWithAck('session:diagnostics', {});
            expect(denied.ok).toBe(false);
            console.log(
              'DM metrics',
              round,
              seats.map((s) => s.ping),
              timings.compute.p95,
              timings.save.p95,
              timings.broadcast.p95,
            );
          }
          console.log(
            'Round',
            round,
            'turns',
            turns,
            'HP',
            hero(foes[0]).hp.current,
            'seconds',
            Math.round((performance.now() - begun) / 1000),
          );
        }
      }
      expect(turns).toBe(rounds * tokenIds.length);
      expect(hero(foes[0]).hp.current).toBeLessThan(2000);
      for (const id of skeletons)
        expect(hero(id).inventory.find((i) => i.ammo?.kind === 'arrows')?.quantity ?? 0).toBe(
          20 - rounds,
        );
      const before = structuredClone(state().combat),
        revision = state().revision;
      await quit();
      server = await createApp({ directory });
      address = await start();
      vpnAddress = vpn?.route(address);
      await Promise.all(windows.map(join));
      expect(state().revision).toBe(revision);
      expect(state().combat).toEqual(before);
      await check();
      await combat('end');
      await check();
      times.sort((a, b) => a - b);
      if (vpn) {
        remoteTimes.sort((a, b) => a - b);
        expect(vpn.stats.retransmits).toBeGreaterThan(0);
        console.log('VPN', {
          ...vpn.stats,
          recoveryMs,
          remoteCount: remoteTimes.length,
          remoteMedian: Math.round(remoteTimes[Math.floor(remoteTimes.length / 2)]),
          remoteP95: Math.round(remoteTimes[Math.floor(remoteTimes.length * 0.95)]),
          remoteMax: Math.round(remoteTimes.at(-1)!),
        });
      }
      console.log({
        rounds,
        turns,
        spells,
        attacks,
        rejoins,
        frames,
        requests: times.length,
        wireBytes,
        median: Math.round(times[Math.floor(times.length / 2)]),
        p95: Math.round(times[Math.floor(times.length * 0.95)]),
        max: Math.round(times[times.length - 1]),
        seconds: Math.round((performance.now() - begun) / 1000),
      });
    } finally {
      await quit();
      await vpn?.close();
      await rm(directory, { force: true, recursive: true });
    }
  },
  60000 + rounds * 45000,
);
