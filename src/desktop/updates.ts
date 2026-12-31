import { createHash } from 'node:crypto';
import { mkdtemp, open, rename, rmdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { UpdateStatus } from '../shared/desktop';

const repo = 'WikPan/Przysta-';
const api = 'https://api.github.com/repos/' + repo + '/releases/latest';
const release = z.object({
  tag_name: z.string().regex(/^v\d{1,6}\.\d{1,6}\.\d{1,6}(?:-vpn)?$/),
  draft: z.literal(false),
  prerelease: z.literal(false),
  assets: z.array(
    z.object({
      name: z.string(),
      state: z.string(),
      browser_download_url: z.string(),
      size: z.number(),
      digest: z.string().nullable().optional(),
    }),
  ),
});
export function selectUpdate(data: unknown, current: string) {
  const { tag_name: tag, assets } = release.parse(data);
  const version = tag.slice(1).split('-')[0];
  const parts = version.split('.').map(Number),
    local = current.split('.').map(Number);
  const diff = parts.findIndex((v, i) => v !== local[i]);
  if (diff < 0 || parts[diff] < local[diff]) return;
  for (const suffix of ['Przenosna', 'VPN']) {
    const name = 'Przystan-' + version + '-' + suffix + '.exe';
    const asset = assets.find((a) => a.name === name);
    if (!asset) continue;
    const url = 'https://github.com/' + repo + '/releases/download/' + tag + '/' + name;
    if (
      asset.browser_download_url !== url ||
      asset.state !== 'uploaded' ||
      !Number.isSafeInteger(asset.size) ||
      asset.size <= 0 ||
      asset.size > 536870912 ||
      !asset.digest?.match(/^sha256:[a-f0-9]{64}$/)
    )
      throw Error('Invalid release');
    return { version, name, url, size: asset.size, digest: asset.digest };
  }
  throw Error('Missing portable executable');
}

type Asset = NonNullable<ReturnType<typeof selectUpdate>>;
export class Updater {
  state: UpdateStatus = { phase: 'checking' };
  private asset?: Asset;
  private file?: string;
  private pending?: Promise<void>;
  private stop = new AbortController();
  constructor(
    private current: string,
    private downloads: string,
    private request = fetch,
  ) {}
  verified() {
    if (!this.file || !this.asset) return;
    return { file: this.file, hash: this.asset.digest.slice(7) };
  }
  reveal() {
    return this.file;
  }
  async close() {
    this.stop.abort();
    await this.pending;
  }
  start(download = false) {
    if (this.pending || this.file || this.stop.signal.aborted) return this.state;
    const asset = download ? this.asset : undefined;
    if (download && !asset) return this.state;
    this.state = asset
      ? { phase: 'downloading', version: asset.version, percent: 0 }
      : { phase: 'checking' };
    this.pending = (asset ? this.save(asset) : this.check())
      .catch(() => {
        this.state = asset ? { phase: 'failed', version: asset.version } : { phase: 'offline' };
      })
      .finally(() => {
        this.pending = undefined;
      });
    return this.state;
  }
  async wait() {
    await this.pending;
    return this.state;
  }
  private async check() {
    this.asset = undefined;
    const res = await this.request(api, {
      redirect: 'error',
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Przystan-desktop' },
      signal: AbortSignal.any([this.stop.signal, AbortSignal.timeout(12000)]),
    });
    if (!res.ok) throw Error();
    this.asset = selectUpdate(await res.json(), this.current);
    this.state = this.asset
      ? { phase: 'available', version: this.asset.version }
      : { phase: 'current' };
  }
  private async save(asset: Asset) {
    const options = {
      redirect: 'manual' as const,
      signal: AbortSignal.any([this.stop.signal, AbortSignal.timeout(1800000)]),
    };
    let res = await this.request(asset.url, options);
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const target = new URL(res.headers.get('location') ?? '');
      await res.body?.cancel();
      if (
        target.origin !== 'https://release-assets.githubusercontent.com' ||
        target.username ||
        target.password
      )
        throw Error();
      res = await this.request(target, options);
    }
    if (res.status !== 200 || !res.body) throw Error();
    const folder = await mkdtemp(path.join(this.downloads, '.Przystan-' + asset.version + '-'));
    const partial = path.join(folder, 'pobieranie.part');
    const destination = path.join(folder, asset.name);
    try {
      const hash = createHash('sha256');
      let total = 0;
      const handle = await open(partial, 'wx');
      try {
        const reader = res.body.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.length;
            if (total > asset.size) throw Error();
            hash.update(value);
            await handle.writeFile(value);
            this.state = {
              phase: 'downloading',
              version: asset.version,
              percent: Math.min(99, Math.floor((total * 100) / asset.size)),
            };
          }
        } finally {
          await reader.cancel().catch(() => {});
        }
        if (total !== asset.size || 'sha256:' + hash.digest('hex') !== asset.digest) throw Error();
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(partial, destination);
      this.file = destination;
      this.state = { phase: 'ready', version: asset.version };
    } catch (e) {
      await unlink(partial).catch(() => {});
      await rmdir(folder).catch(() => {});
      throw e;
    }
  }
}
