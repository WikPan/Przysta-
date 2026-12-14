import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, copyFile, readdir, stat } from 'node:fs/promises';
import { z } from 'zod';
import { campaignSchema, type Campaign } from '../shared/model.js';
import { createCampaign } from '../server/campaign.js';

const recordSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  createdAt: z.string(),
  lastOpened: z.string().nullable(),
});
const tokenSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  name: z.string().min(1).max(80),
  url: z.string().regex(/^\/assets\/portraits\/[a-f0-9]{64}\.png$/),
});
const indexSchema = z.object({
  profileId: z.string().uuid().default(randomUUID),
  version: z.literal(1),
  campaigns: z.array(recordSchema).max(500),
  tokens: z.array(tokenSchema).max(2000),
});
export type CampaignRecord = z.infer<typeof recordSchema>;
export async function writeJson(filename: string, value: unknown) {
  await mkdir(path.dirname(filename), { recursive: true });
  await writeFile(`${filename}.tmp`, JSON.stringify(value, null, 2), 'utf8');
  await rename(`${filename}.tmp`, filename);
}
export function newDesktopCampaign(name: string): Campaign {
  const s = createCampaign();
  s.scene.name = name;
  s.scene.subtitle = 'Twoja kampania · D&D 2014';
  s.scene.tokens = [];
  s.characters = [];
  s.identities = s.identities.filter((p) => p.role === 'dm');
  return s;
}
export function mergeLibrary(destination: Campaign, source: Campaign) {
  const values = source.compendium.filter((e) => e.ownerId === 'dm');
  let count = 0;
  for (const e of values) {
    if (destination.compendium.some((v) => v.id === e.id)) continue;
    if (destination.compendium.length >= 1000) throw Error('Limit 1000 wpisów kompendium.');
    destination.compendium.push(structuredClone({ ...e, ownerId: 'dm' }));
    count++;
  }
  return count;
}
export function normalizeInvitation(text: string) {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    throw Error('Wklej cały link zaproszenia od DM-a, np. http://adres:port/?join=…');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    !url.hostname ||
    url.hash ||
    url.pathname !== '/' ||
    !url.searchParams.get('join') ||
    url.searchParams.get('join')!.length > 200
  )
    throw Error('Wklej prawidłowy link zaproszenia do stołu.');
  const join = url.searchParams.get('join')!;
  url.search = '';
  url.searchParams.set('join', join);
  return url.href;
}
export class DesktopStore {
  index: z.infer<typeof indexSchema> = {
    version: 1,
    profileId: randomUUID(),
    campaigns: [],
    tokens: [],
  };
  constructor(readonly root: string) {}
  get libraryDirectory() {
    return path.join(this.root, 'library');
  }
  directory(id: string) {
    return path.join(this.root, 'campaigns', z.string().uuid().parse(id));
  }
  async initialize() {
    let needsIndex = false;
    await mkdir(this.libraryDirectory, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(path.join(this.root, 'index.json'), 'utf8'));
      needsIndex = !raw.profileId;
      this.index = indexSchema.parse(raw);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
        throw Error('Nie można odczytać listy kampanii. Dane pozostają na dysku.');
      needsIndex = true;
    }
    try {
      await stat(path.join(this.libraryDirectory, 'campaign.json'));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      await writeJson(
        path.join(this.libraryDirectory, 'campaign.json'),
        newDesktopCampaign('Moja biblioteka'),
      );
    }
    if (needsIndex) await this.saveIndex();
  }
  async saveIndex() {
    await writeJson(path.join(this.root, 'index.json'), this.index);
  }
  async readCampaign(id: string) {
    return campaignSchema.parse(
      JSON.parse(await readFile(path.join(this.directory(id), 'campaign.json'), 'utf8')),
    );
  }
  async create(name: string, source?: Campaign, sourceAssets?: string) {
    const record = recordSchema.parse({
      id: randomUUID(),
      name,
      createdAt: new Date().toISOString(),
      lastOpened: null,
    });
    if (this.index.campaigns.length >= 500) throw Error('Limit 500 kampanii.');
    const state = source ? structuredClone(source) : newDesktopCampaign(record.name);
    if (!source) {
      const library = campaignSchema.parse(
        JSON.parse(await readFile(path.join(this.libraryDirectory, 'campaign.json'), 'utf8')),
      );
      mergeLibrary(state, library);
      await this.copyAssets(this.libraryDirectory, this.directory(record.id));
    }
    if (sourceAssets) await this.copyAssets(sourceAssets, this.directory(record.id));
    await writeJson(path.join(this.directory(record.id), 'campaign.json'), state);
    this.index.campaigns.push(record);
    await this.saveIndex();
    return record.id;
  }
  async opened(id: string) {
    const entry = this.index.campaigns.find((c) => c.id === id);
    if (!entry) throw Error('Nie ma takiej kampanii.');
    entry.lastOpened = new Date().toISOString();
    await this.saveIndex();
  }
  async importCampaign(sourceDirectory: string) {
    const source = campaignSchema.parse(
      JSON.parse(await readFile(path.join(sourceDirectory, 'campaign.json'), 'utf8')),
    );
    const name = `${source.scene.name} · import`.slice(0, 80),
      id = await this.create(name, source, sourceDirectory);
    return id;
  }
  async copyAssets(from: string, to: string) {
    for (const kind of ['maps', 'portraits']) {
      let entries;
      try {
        entries = await readdir(path.join(from, kind), { withFileTypes: true });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue;
        throw e;
      }
      await mkdir(path.join(to, kind), { recursive: true });
      for (const entry of entries) {
        if (!entry.isFile() || !/^([a-f0-9]{64})\.png$/.test(entry.name)) continue;
        await copyFile(path.join(from, kind, entry.name), path.join(to, kind, entry.name));
      }
    }
  }
  async addToken(name: string, png: Buffer) {
    if (
      png.length < 33 ||
      png.length > 2_000_000 ||
      png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      png.toString('ascii', 12, 16) !== 'IHDR' ||
      png.readUInt32BE(16) > 512 ||
      png.readUInt32BE(20) > 512 ||
      !png.readUInt32BE(16) ||
      !png.readUInt32BE(20)
    )
      throw Error('Wybierz prawidłowy token PNG do 512 px i 2 MB.');
    const id = createHash('sha256').update(png).digest('hex');
    if (!this.index.tokens.some((t) => t.id === id) && this.index.tokens.length >= 2000)
      throw Error('Limit 2000 tokenów.');
    await mkdir(path.join(this.libraryDirectory, 'portraits'), { recursive: true });
    await writeFile(path.join(this.libraryDirectory, 'portraits', `${id}.png`), png);
    if (!this.index.tokens.some((t) => t.id === id))
      this.index.tokens.push(
        tokenSchema.parse({ id, name: name.slice(0, 80), url: `/assets/portraits/${id}.png` }),
      );
    await this.saveIndex();
  }
  async portraitData(url: string) {
    if (!/^\/assets\/portraits\/[a-f0-9]{64}\.png$/.test(url))
      throw Error('Nieprawidłowy portret.');
    const png = await readFile(path.join(this.libraryDirectory, 'portraits', path.basename(url)));
    if (png.length > 262500) throw Error('Portret jest za duży.');
    return `data:image/png;base64,${png.toString('base64')}`;
  }
  async tokenData(id: string) {
    if (!this.index.tokens.some((t) => t.id === id)) throw Error('Brak tokena.');
    const png = await readFile(path.join(this.libraryDirectory, 'portraits', `${id}.png`));
    return `data:image/png;base64,${png.toString('base64')}`;
  }
}
