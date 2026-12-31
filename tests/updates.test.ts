import { it, expect, afterEach } from 'vitest';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { selectUpdate, Updater } from '../src/desktop/updates';

const body = 'sample';
const asset = {
  name: 'Przystan-0.12.10-Przenosna.exe',
  state: 'uploaded',
  size: body.length,
  digest: 'sha256:' + createHash('sha256').update(body).digest('hex'),
  browser_download_url:
    'https://github.com/WikPan/Przysta-/releases/download/v0.12.10/Przystan-0.12.10-Przenosna.exe',
};
const latest = { tag_name: 'v0.12.10', assets: [asset], draft: false, prerelease: false };
let dir: string;
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});
it('compares versions numerically and rejects drafts, installers and unexpected sources', () => {
  expect(selectUpdate(latest, '0.12.9')?.version).toBe('0.12.10');
  expect(selectUpdate(latest, '0.12.10')).toBeUndefined();
  expect(selectUpdate(latest, '0.13.0')).toBeUndefined();
  for (const patch of [
    { prerelease: true },
    { draft: true },
    { assets: [{ ...asset, name: 'setup.exe' }] },
    { assets: [{ ...asset, browser_download_url: 'https://example.org/file.exe' }] },
    { assets: [{ ...asset, digest: null }] },
  ])
    expect(() => selectUpdate({ ...latest, ...patch }, '0.12.9')).toThrow();
});
async function make(response: () => Response) {
  dir = await mkdtemp(path.join(tmpdir(), 'przystan-updater-'));
  const u = new Updater('0.12.9', dir, async (url) =>
    String(url).startsWith('https://api.github.com/') ? Response.json(latest) : response(),
  );
  u.start();
  expect((await u.wait()).phase).toBe('available');
  u.start(true);
  u.start(true);
  return u;
}
it('writes only one checked file and reports ready', async () => {
  const u = await make(() => new Response(body));
  expect((await u.wait()).phase).toBe('ready');
  expect(await readFile(u.reveal()!, 'utf8')).toBe(body);
  expect(u.verified()).toEqual({ file: u.reveal(), hash: asset.digest.slice(7) });
  expect(await readdir(dir)).toHaveLength(1);
});
it.each(['samplE', 'sam', 'sampleextra', 'redirect'])(
  'removes partial downloads and rejects %s',
  async (data) => {
    const u = await make(() =>
      data === 'redirect' ? Response.redirect('https://example.com/') : new Response(data),
    );
    expect((await u.wait()).phase).toBe('failed');
    expect(u.reveal()).toBeUndefined();
    expect(u.verified()).toBeUndefined();
    expect(await readdir(dir)).toEqual([]);
  },
);
it('can retry after an offline launch', async () => {
  let offline = true;
  const u = new Updater('0.12.10', '', async () => {
    if (offline) throw Error();
    return Response.json(latest);
  });
  u.start();
  expect((await u.wait()).phase).toBe('offline');
  offline = false;
  u.start();
  expect((await u.wait()).phase).toBe('current');
});
