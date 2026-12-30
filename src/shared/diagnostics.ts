export interface Diagnostics {
  uptime: number;
  timings: Record<
    'compute' | 'save' | 'queue' | 'broadcast',
    { last: number; mean: number; p95: number; count: number }
  >;
  seats: {
    id: string;
    name: string;
    online: boolean;
    windows: number;
    ping: number | null;
    jitter: number | null;
    misses: number;
    probes: number;
    disconnects: number;
    rx: number;
    tx: number;
    rxRate: number;
    txRate: number;
  }[];
}
export type HostAddress = { ip: string; kind: 'Tailscale' | 'VPN' | 'LAN' | 'Inny' };

export type TableAccess = { selected: string | null; hosts: HostAddress[]; choices: HostAddress[] };
