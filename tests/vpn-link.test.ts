import { once } from 'node:events';
import { createServer, createConnection } from 'node:net';
import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { vpnLink } from './vpn-link';

it('keeps bytes ordered across delayed, fragmented reads in both directions', async () => {
  const echo = createServer((socket) => socket.pipe(socket));
  echo.listen(0, '127.0.0.1');
  await once(echo, 'listening');
  const address = echo.address();
  if (!address || typeof address === 'string') throw Error('Missing port');
  const vpn = await vpnLink();
  const endpoint = new URL(vpn.route('http://127.0.0.1:' + address.port));
  const client = createConnection(Number(endpoint.port), endpoint.hostname);
  try {
    await once(client, 'connect');
    const data = randomBytes(2 * 1024 * 1024);
    const received = await new Promise<Buffer>((resolve, reject) => {
      const blocks: Buffer[] = [];
      let size = 0;
      client.on('error', reject);
      client.on('data', (block: Buffer) => {
        blocks.push(block);
        size += block.length;
        if (size >= data.length) resolve(Buffer.concat(blocks));
      });
      for (let i = 0; i < data.length; i += 4096) client.write(data.subarray(i, i + 4096));
    });
    expect(vpn.stats.retransmits).toBeGreaterThan(0);
    expect(received.equals(data)).toBe(true);
  } finally {
    client.destroy();
    await vpn.close();
    echo.close();
  }
});
