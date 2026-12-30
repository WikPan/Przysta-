import type { Snapshot } from './model.js';
import type { Socket } from 'socket.io-client';

export const indexed = ['chat', 'characters', 'compendium'] as const;
type List = (typeof indexed)[number];
export type SnapshotDelta = {
  base: number;
  seq: number;
  fields: Partial<Snapshot>;
  removed: (keyof Snapshot)[];
  lists: { [K in List]?: Array<number | NonNullable<Snapshot[K]>[number]> };
};

// Indices refer only to the immediately preceding, already filtered view for this socket.
export function mergeDelta(previous: Snapshot, d: SnapshotDelta): Snapshot | undefined {
  const next = { ...previous, ...d.fields };
  for (const key of d.removed) delete next[key];
  for (const key of indexed) {
    const patch = d.lists[key];
    if (!patch) continue;
    const old = previous[key] ?? [];
    const rows = patch.map((v) => (typeof v === 'number' ? old[v] : v));
    if (rows.some((row) => !row)) return;
    Object.assign(next, { [key]: rows });
  }
  return next;
}

export function receiveSnapshots(socket: Socket, accept: (value: Snapshot) => void) {
  let previous: Snapshot | undefined,
    seq = 0,
    waiting = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reset = () => {
    clearTimeout(timer);
    waiting = false;
  };
  function recover(delay = 1500) {
    if (!socket.connected) return;
    waiting = true;
    timer = setTimeout(() => recover(Math.min(delay * 2, 6000)), delay);
    socket.emit('session:resync', {});
  }
  socket.on('session:cursor', (current: number) => {
    if (!waiting && current !== seq) recover();
  });
  socket.on('disconnect', () => {
    previous = undefined;
    reset();
  });
  socket.on('session:snapshot', (s: Snapshot, n = 0) => {
    previous = s;
    seq = n;
    reset();
    accept(s);
  });
  socket.on('session:delta', (d: SnapshotDelta) => {
    if (waiting) return;
    const next = previous && seq === d.base ? mergeDelta(previous, d) : undefined;
    if (!next) {
      recover();
      return;
    }
    previous = next;
    seq = d.seq;
    accept(next);
  });
}
