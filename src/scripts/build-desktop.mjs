import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
// Electron downloads its runtime on first import. The packager reads electronDist directly.
import 'electron';
await mkdir('out/desktop', { recursive: true });
if (process.platform === 'win32') {
  execFileSync(
    path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    [
      '/nologo',
      '/target:exe',
      '/codepage:65001',
      '/out:' + path.resolve('out/desktop/PortableSwap.exe'),
      path.resolve('src/desktop/PortableSwap.cs'),
    ],
    { windowsHide: true, stdio: 'inherit' },
  );
}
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
