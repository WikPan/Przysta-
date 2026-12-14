import { afterEach, it, expect } from 'vitest';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../src/server/app';
import { PersonalSession } from '../src/desktop/personal-session';
import { io } from 'socket.io-client';

let server: Awaited<ReturnType<typeof createApp>> | undefined;
let personal: PersonalSession | undefined;
let directory = '';
afterEach(async () => {
  personal?.close();
  await server?.close();
  server = undefined;
  if (directory) {
    expect(directory.startsWith(path.resolve('.test-data') + path.sep)).toBe(true);
    await rm(directory, { force: true, recursive: true });
  }
});
it('advertises its actual application protocol and refuses incompatible socket clients', async () => {
  await mkdir('.test-data', { recursive: true });
  directory = await mkdtemp(path.resolve('.test-data', 'protocol-connection-'));
  server = await createApp({ directory });
  const origin = await server.app.listen({ host: '127.0.0.1', port: 0 });
  const health = await (await fetch(`${origin}/api/health`)).json();
  expect(health.app).toBe('przystan');
  expect(health.protocol).toBe(1);
  expect(health.version).toMatch(/^\d+\.\d+\.\d+/);
  const socket = io(origin, {
    auth: { credential: server.engine.state.identities[0].credential, protocol: 999 },
    transports: ['websocket'],
    reconnection: false,
    autoConnect: false,
  });
  try {
    const error = new Promise<Error>((resolve) => socket.once('connect_error', resolve));
    socket.connect();
    expect((await error).message).toContain('Niezgodny protokół');
  } finally {
    socket.disconnect();
  }
});
it('retains the last accepted snapshot through an outage and reconnects after an initial retry failure', async () => {
  await mkdir('.test-data', { recursive: true });
  directory = await mkdtemp(path.resolve('.test-data', 'personal-connection-'));
  server = await createApp({ directory });
  const origin = await server.app.listen({ host: '127.0.0.1', port: 0 });
  const credential = server.engine.state.identities[1].credential;
  let changes = 0;
  personal = new PersonalSession(
    `${origin}/?join=${credential}`,
    null,
    () => {},
    () => {
      changes++;
    },
  );
  await personal.connect();
  const initial = personal.latest;
  expect(initial?.me.id).toBe('lira');
  expect(changes).toBeGreaterThan(0);
  const failedRetry = new Promise<void>((resolve) =>
    personal!.socket.once('connect_error', () => resolve()),
  );
  await server.close();
  server = undefined;
  await failedRetry;
  expect(personal.latest).toBe(initial);
  expect(personal.socket.active).toBe(true);
  server = await createApp({ directory });
  const reconnected = new Promise<void>((resolve) =>
    personal!.socket.once('session:snapshot', () => resolve()),
  );
  await server.app.listen({ host: '127.0.0.1', port: Number(new URL(origin).port) });
  await reconnected;
  expect(personal.latest?.me.id).toBe('lira');
  expect(changes).toBeGreaterThan(1);
}, 15000);
