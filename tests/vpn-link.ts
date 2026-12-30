import { createServer, createConnection, type Socket } from 'node:net';
import { once } from 'node:events';

// Loopback only. Model lost segments as a TCP retransmission stall, never corrupt
// the ordered byte stream by deleting arbitrary bytes from a WebSocket frame.
export async function vpnLink() {
  let seed = 873012;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const stats = { segments: 0, retransmits: 0, refused: 0 };
  let target = 0,
    offline = false;
  const peers = new Set<Socket>();
  const timers = new Set<NodeJS.Timeout>();
  function forward(source: Socket, destination: Socket) {
    const queue: { data: Buffer; due: number }[] = [];
    // Only the head owns a timer: callbacks with equal deadlines can otherwise
    // run out of order and corrupt WebSocket frames across TCP reads.
    function schedule() {
      const head = queue[0];
      if (!head || offline || destination.destroyed) return;
      const timer = setTimeout(
        () => {
          timers.delete(timer);
          if (offline || destination.destroyed) return;
          do {
            destination.write(queue.shift()!.data);
          } while (queue.length && queue[0].due <= performance.now());
          schedule();
        },
        Math.ceil(head.due - performance.now()),
      );
      timers.add(timer);
    }
    source.on('data', (data: Buffer) => {
      if (offline) return;
      const now = performance.now();
      let retry = false;
      for (let pos = 0; pos < data.length; pos += 1400) {
        stats.segments++;
        if (random() < 0.03) {
          stats.retransmits++;
          retry = true;
        }
      }
      // Subsequent bytes must wait behind a stalled segment, in both directions.
      queue.push({ data, due: now + 80 + random() * 80 + (retry ? 250 : 0) });
      if (queue.length === 1) schedule();
    });
  }
  const proxy = createServer((client) => {
    if (offline || !target) {
      stats.refused++;
      client.destroy();
      return;
    }
    const upstream = createConnection(target, '127.0.0.1');
    for (const sock of [client, upstream]) {
      peers.add(sock);
      sock.setNoDelay(true);
      sock.on('error', () => sock.destroy());
      sock.on('close', () => {
        peers.delete(sock);
        client.destroy();
        upstream.destroy();
      });
    }
    forward(client, upstream);
    forward(upstream, client);
  });
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  const addr = proxy.address();
  if (!addr || typeof addr === 'string') throw Error('Missing port');
  function clear() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const peer of peers) peer.destroy();
  }
  return {
    stats,
    route(host: string) {
      target = Number(new URL(host).port);
      return 'http://127.0.0.1:' + addr.port;
    },
    interrupt() {
      offline = true;
    },
    restore() {
      clear();
      offline = false;
    },
    async close() {
      clear();
      await new Promise<void>((resolve) => proxy.close(() => resolve()));
    },
  };
}
