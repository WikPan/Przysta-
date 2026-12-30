import { receiveSnapshots } from '../shared/snapshot-stream.js';
import {
  connectionProblem,
  formatConnectionProblem,
  inspectHost,
  SESSION_PROTOCOL,
} from '../shared/connection-diagnostics.js';
import { io, type Socket } from 'socket.io-client';
import { characterSchema } from '../shared/characters.js';
import { personalRequestSchema } from '../shared/personal-characters.js';
import type { Character } from '../shared/characters.js';
import { z } from 'zod';
import type { personalLinkSchema } from '../shared/personal-characters.js';
import { randomUUID } from 'node:crypto';
const receivedSchema = z.object({
  me: z.object({ id: z.string() }),
  characters: z.array(characterSchema).max(50),
  personalRequests: z.array(personalRequestSchema).max(40).default([]),
});
export class PersonalSession {
  socket: Socket;
  latest: z.infer<typeof receivedSchema> | null = null;
  requestId = '';
  private revoked = false;
  private intentionalClose = false;
  constructor(
    readonly url: string,
    readonly link: z.infer<typeof personalLinkSchema> | null,
    private status: (value: string) => void,
    private onChange?: () => void,
  ) {
    const u = new URL(url);
    this.socket = io(u.origin, {
      auth: { delta: 1, credential: u.searchParams.get('join'), protocol: SESSION_PROTOCOL },
      transports: ['websocket', 'polling'],
      autoConnect: false,
    });
    this.socket.on('session:probe', (acknowledge: () => void) => {
      if (typeof acknowledge === 'function') acknowledge();
    });
    this.socket.on('session:revoked', () => {
      this.revoked = true;
      this.status('DM cofnął zaproszenie · poproś o nowy link');
      this.socket.disconnect();
    });
    this.socket.on('disconnect', () => {
      if (this.revoked || this.intentionalClose) return;
      this.status('Połączenie przerwane · oczekiwanie na gospodarza');
    });
    receiveSnapshots(this.socket, (value: unknown) => {
      const parsed = receivedSchema.safeParse(value);
      if (!parsed.success) return;
      const snapshot = parsed.data;
      this.latest = snapshot;
      if (!this.link) {
        this.onChange?.();
        return;
      }
      const card = snapshot.characters.find((c) => this.matches(c));
      const pending = snapshot.personalRequests?.some((r) => r.id === this.requestId);
      this.status(
        pending
          ? 'Karta czeka na akceptację DM-a'
          : card
            ? 'Karta połączona'
            : this.requestId
              ? 'DM rozpatrzył zgłoszenie karty'
              : 'Połączono ze stołem',
      );
      if (this.requestId) this.onChange?.();
    });
  }
  private matches(c: Character) {
    return (
      c.personalLink?.profileId === this.link?.profileId &&
      c.personalLink?.sourceId === this.link?.sourceId
    );
  }
  async connect() {
    const problem = await inspectHost(new URL(this.url).origin);
    if (problem) throw Error(formatConnectionProblem(problem));
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.socket.off('session:snapshot', onSnapshot);
        this.socket.off('connect_error', onError);
        if (error) {
          this.socket.disconnect();
          reject(error);
        } else resolve();
      };
      const onSnapshot = (value: unknown) => {
        if (!receivedSchema.safeParse(value).success)
          return finish(
            Error(
              formatConnectionProblem(connectionProblem(Error('incompatible protocol'), this.url)),
            ),
          );
        finish();
      };
      const onError = (error: Error) =>
        finish(Error(formatConnectionProblem(connectionProblem(error, this.url))));
      const timeout = setTimeout(
        () => finish(Error(formatConnectionProblem(connectionProblem(Error('timeout'), this.url)))),
        10000,
      );
      this.socket.on('disconnect', () => {
        this.status('Połączenie przerwane · oczekiwanie na gospodarza');
      });
      this.socket.on('session:snapshot', onSnapshot);
      this.socket.on('connect_error', onError);
      this.socket.connect();
    });
  }

  async submit(character: Character) {
    if (!this.link) return;
    this.requestId = randomUUID();
    const ack = await this.socket
      .timeout(10000)
      .emitWithAck('personal:submit', { requestId: this.requestId, link: this.link, character });
    if (!ack.ok) throw Error(ack.error);
    this.requestId = ack.data ?? this.requestId;
    this.status('Karta czeka na akceptację DM-a');
    this.onChange?.();
  }
  async refresh() {
    if (!this.socket.connected) return;
    const ack = await this.socket.timeout(10000).emitWithAck('session:sync', {});
    if (!ack.ok) throw Error(ack.error);
    const parsed = receivedSchema.safeParse(ack.data);
    if (!parsed.success) throw Error('Nie można odczytać ostatniego stanu karty ze stołu.');
    this.latest = parsed.data;
  }
  character() {
    if (this.latest?.personalRequests?.some((r) => r.id === this.requestId)) return undefined;
    return this.latest?.characters.find(
      (c) =>
        c.ownerId === this.latest?.me.id &&
        this.matches(c) &&
        c.personalLink?.sourceRevision === this.link?.sourceRevision,
    );
  }
  close() {
    this.intentionalClose = true;
    this.socket.disconnect();
  }
}
