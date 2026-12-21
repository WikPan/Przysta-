import path from 'node:path';
import { writeFile, access } from 'node:fs/promises';
import { createApp } from '../src/server/app';
import { buildDemo } from './scena';
import { spawn } from 'node:child_process';

async function main() {
  const arena = process.argv.includes('--arena');
  const workshop = arena && process.argv.includes('--workshop');
  const practice = arena && process.argv.includes('--practice');
  const directory = path.resolve(
    'data',
    workshop
      ? 'warsztat-przystan'
      : practice
        ? 'trening-przystan'
        : arena
          ? 'arena-przystan'
          : 'demo-przystan',
  );
  const save = path.join(directory, 'campaign.json');
  try {
    await access(save);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    await writeFile(save, JSON.stringify(await buildDemo(directory, arena), null, 2), {
      flag: 'wx',
    });
  }
  const server = await createApp({
    directory,
    name: workshop
      ? 'Przystań · warsztat'
      : practice
        ? 'Przystań · trening'
        : arena
          ? 'Przystań · arena klas'
          : 'Przystań · stół demonstracyjny',
  });
  const url = await server.app.listen({
    host: '127.0.0.1',
    port: workshop ? 3223 : practice ? 3222 : arena ? 3221 : 3220,
  });
  console.log('Przystań · ' + url + ' · Ctrl+C kończy sesję');
  if (process.argv.includes('--open')) spawn('explorer.exe', [url], { windowsHide: true });
  process.once('SIGINT', async () => {
    await server.close();
    process.exit(0);
  });
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
