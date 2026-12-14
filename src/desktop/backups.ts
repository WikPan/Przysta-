import { z } from 'zod';
import { readFile, readdir, stat, mkdir, writeFile, rename, rm, realpath } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { campaignSchema, type Campaign } from '../shared/model.js';
import type { DesktopStore } from './store.js';

const MAX_BYTES = 100_000_000;
const assetSchema = z.object({
  kind: z.enum(['maps', 'portraits']),
  name: z.string().regex(/^[a-f0-9]{64}\.png$/),
  data: z.string().max(15_000_000),
});
export const backupSchema = z.object({
  format: z.literal('przystan-campaign'),
  version: z.literal(1),
  createdAt: z.string().datetime(),
  name: z.string().trim().min(1).max(80),
  campaign: campaignSchema,
  assets: z.array(assetSchema).max(1000),
});
export type CampaignBackup = z.infer<typeof backupSchema>;
const backupId = z.string().uuid();
export async function assertExportDestination(store:DesktopStore,filename:string) {
  if(['campaign.json','index.json','campaign.json.bak'].includes(path.basename(filename).toLowerCase())) throw Error('Ta nazwa jest zarezerwowana dla zapisu aplikacji. Wybierz nazwę kopii, np. Przystan-kopia.json.');
  const root=(await realpath(store.root)).toLowerCase();
  const target=(await realpath(filename).catch(async(e:NodeJS.ErrnoException)=>{if(e.code!=='ENOENT') throw e;return path.join(await realpath(path.dirname(filename)),path.basename(filename));})).toLowerCase();
  if(target===root || target.startsWith(root+path.sep)) throw Error('Eksport zapisz poza folderem danych aplikacji, np. w Dokumentach. Kopie lokalne tworzy przycisk „Utwórz kopię”.');
}
const png = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
export async function makeBackup(
  campaign: Campaign,
  directory: string,
  name: string,
): Promise<CampaignBackup> {
  const assets: CampaignBackup['assets'] = [];
  let bytes = 0;
  for (const kind of ['maps', 'portraits'] as const) {
    const entries = await readdir(path.join(directory, kind), { withFileTypes: true }).catch(
      (e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') return [];
        throw e;
      },
    );
    for (const entry of entries) {
      if (!entry.isFile() || !/^[a-f0-9]{64}\.png$/.test(entry.name)) continue;
      const file = path.join(directory, kind, entry.name),
        size = (await stat(file)).size;
      if (size > 10_000_000 || bytes + size > 70_000_000)
        throw Error('Materiały kampanii przekraczają limit kopii (70 MB).');
      const data = await readFile(file);
      bytes += data.length;
      if (!png(data) || createHash('sha256').update(data).digest('hex') + '.png' !== entry.name)
        throw Error('Nieprawidłowy plik mapy lub portretu. Kopia nie została utworzona.');
      assets.push({ kind, name: entry.name, data: data.toString('base64') });
    }
  }
  const archived=structuredClone(campaign);
  for(const identity of archived.identities) identity.credential=randomBytes(24).toString('hex');
  return parseBackup(
    JSON.stringify({
      format: 'przystan-campaign',
      version: 1,
      createdAt: new Date().toISOString(),
      name,
      campaign: archived,
      assets,
    }),
  );
}
export function parseBackup(text: string): CampaignBackup {
  if (Buffer.byteLength(text) > MAX_BYTES) throw Error('Kopia jest za duża (maks. 100 MB).');
  const backup = backupSchema.parse(JSON.parse(text));
  const seen = new Set<string>();
  for (const asset of backup.assets) {
    const key = asset.kind + '/' + asset.name;
    if (seen.has(key)) throw Error('Powtórzony plik w kopii.');
    seen.add(key);
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(asset.data))
      throw Error('Nieprawidłowy zapis pliku w kopii.');
    const bytes = Buffer.from(asset.data, 'base64');
    if (
      bytes.length > 10_000_000 ||
      !png(bytes) ||
      createHash('sha256').update(bytes).digest('hex') + '.png' !== asset.name
    )
      throw Error('Pliki kopii są uszkodzone.');
  }
  for (const reference of JSON.stringify(backup.campaign).matchAll(
    /\/assets\/(maps|portraits)\/([a-f0-9]{64}\.png)/g,
  ))
    if (!seen.has(reference[1] + '/' + reference[2]))
      throw Error('W kopii brakuje mapy lub portretu używanego przez kampanię.');
  return backup;
}
export async function writeBackup(filename: string, backup: CampaignBackup) {
  const text = JSON.stringify(backup);
  if (Buffer.byteLength(text) > MAX_BYTES) throw Error('Kopia jest za duża (maks. 100 MB).');
  await mkdir(path.dirname(filename), { recursive: true });
  const temporary = `${filename}.${randomUUID()}.tmp`;
  await writeFile(temporary, text, { encoding: 'utf8', mode: 0o600 });
  await rename(temporary, filename);
}
export async function listBackups(store: DesktopStore, campaignId: string) {
  store.directory(campaignId);
  const dir = path.join(store.root, 'backups', campaignId);
  const files = await readdir(dir, { withFileTypes: true }).catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return [];
    throw e;
  });
  const records = [];
  for (const file of files) {
    if (!file.isFile() || !/^[a-f0-9-]{36}\.json$/.test(file.name)) continue;
    const id = file.name.slice(0, -5);
    if (!backupId.safeParse(id).success) continue;
    const info = await stat(path.join(dir, file.name));
    records.push({ id, createdAt: info.mtime.toISOString(), bytes: info.size, time: info.mtimeMs });
  }
  return records.sort((a, b) => b.time - a.time).map(({ time, ...record }) => record);
}
export async function checkpoint(store: DesktopStore, campaignId: string, state: Campaign) {
  const record = store.index.campaigns.find((c) => c.id === campaignId);
  if (!record) throw Error('Nie ma takiej kampanii.');
  const backup = await makeBackup(state, store.directory(campaignId), record.name),
    id = randomUUID();
  await writeBackup(path.join(store.root, 'backups', campaignId, id + '.json'), backup);
  const records = await listBackups(store, campaignId);
  for (const old of records.slice(10))
    await rm(path.join(store.root, 'backups', campaignId, backupId.parse(old.id) + '.json'));
  return id;
}
export async function restoreBackup(store: DesktopStore, backup: CampaignBackup) {
  backup = parseBackup(JSON.stringify(backup));
  // Restore as an independent table: the original is never overwritten, and old links stay invalid.
  const state = structuredClone(backup.campaign);
  for (const identity of state.identities) identity.credential = randomBytes(24).toString('hex');
  state.personalRequests = [];
  state.proposals = [];
  const staging = path.join(store.root, 'backup-import', randomUUID());
  await mkdir(staging, { recursive: true });
  try {
    for (const asset of backup.assets) {
      await mkdir(path.join(staging, asset.kind), { recursive: true });
      await writeFile(
        path.join(staging, asset.kind, asset.name),
        Buffer.from(asset.data, 'base64'),
      );
    }
    return await store.create(
      (backup.name.slice(0, 60) + ' · przywrócona').slice(0, 80),
      state,
      staging,
    );
  } finally {
    const resolved = path.resolve(staging);
    if (!resolved.startsWith(path.resolve(store.root, 'backup-import') + path.sep))
      throw Error('Nieprawidłowa ścieżka robocza.');
    await rm(resolved, { recursive: true, force: true });
  }
}
export async function readBackupFile(filename: string) {
  if ((await stat(filename)).size > MAX_BYTES) throw Error('Kopia jest za duża (maks. 100 MB).');
  return parseBackup(await readFile(filename, 'utf8'));
}
export async function localBackup(store: DesktopStore, campaignId: string, id: string) {
  store.directory(campaignId);
  return readBackupFile(path.join(store.root, 'backups', campaignId, backupId.parse(id) + '.json'));
}
