import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
// Electron downloads its runtime on first import. The packager reads electronDist directly.
import 'electron';
await mkdir('out/desktop', { recursive: true });
await build({
  entryPoints: ['src/desktop/backend.ts'],
  outfile: 'out/server/backend.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  sourcemap: true,
});
await build({
  entryPoints: ['src/desktop/main.ts'],
  outfile: 'out/desktop/main.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
});
await build({
  entryPoints: ['src/desktop/preload.ts'],
  outfile: 'out/desktop/preload.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
});
console.log('Aplikacja desktopowa gotowa do uruchomienia i pakowania.');
