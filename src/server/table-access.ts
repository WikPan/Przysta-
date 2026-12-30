import type { Server, Socket } from 'node:net';
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { HostAddress } from '../shared/diagnostics.js';
import { interfaces } from './diagnostics.js';

const ip = (value?: string) => value?.replace(/^::ffff:/, '');
const loopback = (value?: string) => ip(value) === '127.0.0.1' || value === '::1';
export const localHost = (s: Socket) => loopback(s.localAddress) && loopback(s.remoteAddress);
const tail = (value?: string) => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip(value) ?? '');
export function vpnPeer(s: Pick<Socket, 'localAddress' | 'remoteAddress'>, host?: HostAddress) {
  return (
    !!host &&
    ip(s.localAddress) === host.ip &&
    !!s.remoteAddress &&
    (host.kind === 'VPN' || (host.kind === 'Tailscale' && tail(host.ip) && tail(s.remoteAddress)))
  );
}

// Apply the same boundary to HTTP files, Engine.IO polling and upgraded sockets.
export function tableAccess(server: Server, directory: string, scan = interfaces) {
  const file = path.join(directory, 'vpn-only');
  let selected: string | null = null;
  try {
    selected = readFileSync(file, 'utf8').trim();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  const peers = new Set<Socket>();
  function status() {
    let hosts: HostAddress[] = [];
    try {
      hosts = scan();
    } catch {
      /* No adapter information means no remote VPN access. */
    }
    const choices = hosts.filter((h) => h.kind === 'VPN' || (h.kind === 'Tailscale' && tail(h.ip)));
    return { selected, hosts, choices };
  }
  function enforce() {
    if (selected === null) return;
    const host = status().choices.find((h) => h.ip === selected);
    for (const s of peers) if (!vpnPeer(s, host)) s.destroy();
  }
  server.prependListener('connection', (s: Socket) => {
    if (localHost(s)) return;
    if (
      selected !== null &&
      !vpnPeer(
        s,
        status().choices.find((h) => h.ip === selected),
      )
    ) {
      s.destroy();
      return;
    }
    peers.add(s);
    s.once('close', () => peers.delete(s));
  });
  const timer = setInterval(() => {
    if (peers.size) enforce();
  }, 1000);
  timer.unref();
  function change(next: string | null) {
    if (next === selected) return status();
    if (next === null) unlinkSync(file);
    else {
      if (next && !status().choices.some((h) => h.ip === next)) return null;
      const temp = file + '.' + randomUUID();
      writeFileSync(temp, next, { flag: 'wx', mode: 0o600 });
      renameSync(temp, file);
    }
    selected = next;
    enforce();
    return status();
  }
  return { status, change, close: () => clearInterval(timer) };
}
