import type { Socket } from 'socket.io';
import { networkInterfaces } from 'node:os';
import type { Diagnostics, HostAddress } from '../shared/diagnostics.js';
import type { Identity } from '../shared/model.js';

export function interfaces(all = networkInterfaces()): HostAddress[] {
  const list: HostAddress[] = [];
  for (const [name, arr] of Object.entries(all)) {
    for (const item of arr ?? []) {
      if (item.internal || item.family !== 'IPv4' || item.address.startsWith('169.254.')) continue;
      const ip = item.address;
      const kind = /tailscale/i.test(name)
        ? 'Tailscale'
        : /wireguard|zerotier|radmin|hamachi|vpn/i.test(name)
          ? 'VPN'
          : /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
            ? 'LAN'
            : 'Inny';
      list.push({ ip, kind });
    }
  }
  const priority = ['Tailscale', 'VPN', 'LAN', 'Inny'];
  return list.sort((a, b) => priority.indexOf(a.kind) - priority.indexOf(b.kind));
}
type Timing = keyof Diagnostics['timings'];
function sample<T>(list: T[], value: T, max = 100) {
  list.push(value);
  if (list.length > max) list.shift();
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
function summary(a: number[]) {
  return {
    last: a.at(-1) ?? 0,
    mean: mean(a),
    count: a.length,
    p95: [...a].sort((x, y) => x - y)[Math.ceil(0.95 * a.length) - 1] ?? 0,
  };
}
function seat() {
  return {
    windows: 0,
    disconnects: 0,
    rx: 0,
    tx: 0,
    probes: [] as (number | null)[],
    jitter: [] as number[],
    rates: Array.from({ length: 6 }, () => ({ sec: -1, rx: 0, tx: 0 })),
  };
}
export class Monitor {
  private start = performance.now();
  private seats = new Map<string, ReturnType<typeof seat>>();
  private timings: Record<Timing, number[]> = { compute: [], save: [], queue: [], broadcast: [] };
  record(key: Timing, ms: number) {
    sample(this.timings[key], ms);
  }
  attach(socket: Socket, id: string) {
    const row = this.seats.get(id) ?? seat();
    this.seats.set(id, row);
    row.windows++;
    let last: number | undefined;
    const count = (direction: 'tx' | 'rx', data: unknown) => {
      const bytes =
        typeof data === 'string'
          ? Buffer.byteLength(data)
          : Buffer.isBuffer(data)
            ? data.length
            : 0;
      const sec = Math.floor(performance.now() / 1000);
      const b = row.rates[sec % 6];
      if (b.sec !== sec) Object.assign(b, { sec, rx: 0, tx: 0 });
      b[direction] += bytes;
      row[direction] += bytes;
    };
    socket.conn.on('packet', (p) => count('rx', p.data));
    socket.conn.on('packetCreate', (p) => count('tx', p.data));
    socket.once('disconnect', () => {
      if (--row.windows === 0) row.disconnects++;
    });
    return (ms: number | null) => {
      if (!socket.connected) return;
      sample(row.probes, ms, 30);
      if (last !== undefined && ms !== null) sample(row.jitter, Math.abs(ms - last), 30);
      last = ms ?? undefined;
    };
  }
  read(people: Identity[]): Diagnostics {
    const now = performance.now(),
      sec = Math.floor(now / 1000);
    const { compute, save, queue, broadcast } = this.timings;
    return {
      uptime: (now - this.start) / 1000,
      timings: {
        compute: summary(compute),
        save: summary(save),
        queue: summary(queue),
        broadcast: summary(broadcast),
      },
      seats: people
        .filter((p) => !p.disabled)
        .map(({ id, name }) => {
          const r = this.seats.get(id) ?? seat();
          const rate = (key: 'rx' | 'tx') =>
            r.rates.reduce((v, b) => v + (sec - b.sec <= 5 && sec > b.sec ? b[key] : 0), 0) / 5;
          const valid = r.probes.filter((p): p is number => p !== null);
          return {
            id,
            name,
            windows: r.windows,
            online: r.windows > 0,
            ping: r.windows ? (valid.at(-1) ?? null) : null,
            jitter: r.windows && r.jitter.length ? mean(r.jitter) : null,
            misses: r.probes.length - valid.length,
            probes: r.probes.length,
            disconnects: r.disconnects,
            rx: r.rx,
            tx: r.tx,
            rxRate: rate('rx'),
            txRate: rate('tx'),
          };
        }),
    };
  }
}
