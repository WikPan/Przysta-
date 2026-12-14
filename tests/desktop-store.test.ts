import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { DesktopStore, mergeLibrary, normalizeInvitation, writeJson } from '../src/desktop/store';
import { createCampaign } from '../src/server/campaign';
const dirs: string[] = [];
async function fixture() {
  const parent = path.resolve('.test-data');
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(path.join(parent, 'desktop-store-'));
  dirs.push(dir);
  const store = new DesktopStore(dir);
  await store.initialize();
  return store;
}
afterEach(async () => {
  for (const dir of dirs.splice(0)) {
    expect(dir.startsWith(path.resolve('.test-data') + path.sep)).toBe(true);
    await rm(dir, { recursive: true, force: true });
  }
});
describe('desktop campaign storage', () => {
  it('creates independent empty tables, keeps their names, and reopens the catalog', async () => {
    const store = await fixture(),
      a = await store.create('Pierwsza kampania'),
      b = await store.create('Druga kampania');
    expect(a).not.toBe(b);
    expect((await store.readCampaign(a)).characters).toEqual([]);
    expect((await store.readCampaign(a)).identities.map((p) => p.role)).toEqual(['dm']);
    expect((await store.readCampaign(a)).scene.name).toBe('Pierwsza kampania');
    await store.opened(a);
    const next = new DesktopStore(store.root);
    await next.initialize();
    expect(next.index.profileId).toBe(store.index.profileId);
    expect(next.index.campaigns).toHaveLength(2);
    expect(next.index.campaigns[0].lastOpened).not.toBeNull();
  });
  it('rejects invalid names and paths without creating catalog entries', async () => {
    const store = await fixture();
    await expect(store.create('   ')).rejects.toThrow();
    expect(() => store.directory('../data')).toThrow();
    expect(store.index.campaigns).toEqual([]);
  });
  it('imports a copy of the old save and only known PNG assets without touching originals', async () => {
    const store = await fixture(),
      source = path.join(store.root, 'old');
    const s = createCampaign();
    s.scene.name = 'Stary stół';
    await writeJson(path.join(source, 'campaign.json'), s);
    await mkdir(path.join(source, 'maps'), { recursive: true });
    const filename = 'a'.repeat(64) + '.png';
    await writeFile(path.join(source, 'maps', filename), 'image');
    await writeFile(path.join(source, 'maps', 'private.txt'), 'must not copy');
    const before = await readFile(path.join(source, 'campaign.json'), 'utf8'),
      id = await store.importCampaign(source);
    expect((await store.readCampaign(id)).identities).toEqual(s.identities);
    expect(await readFile(path.join(source, 'campaign.json'), 'utf8')).toBe(before);
    expect(await readFile(path.join(store.directory(id), 'maps', filename), 'utf8')).toBe('image');
    await expect(readFile(path.join(store.directory(id), 'maps', 'private.txt'))).rejects.toThrow();
  });
  it('seeds private library templates and makes changes independent in each campaign', async () => {
    const store = await fixture(),
      library = createCampaign();
    library.compendium = [
      {
        id: 'my-monster',
        ownerId: 'dm',
        kind: 'creature',
        shared: false,
        name: 'Mój potwór',
        tags: [],
        data: { hp: 10 },
      },
      {
        id: 'player-secret',
        ownerId: 'borin',
        kind: 'item',
        shared: false,
        name: 'Sekret gracza',
        tags: [],
        data: {},
      },
    ];
    await writeJson(path.join(store.libraryDirectory, 'campaign.json'), library);
    const id = await store.create('Kampania');
    const state = await store.readCampaign(id);
    expect(state.compendium.map((e) => e.id)).toEqual(['my-monster']);
    state.compendium[0].data.hp = 99;
    expect(library.compendium[0].data.hp).toBe(10);
    expect(mergeLibrary(state, library)).toBe(0);
  });
  it('refuses a corrupt catalog instead of resetting saved tables', async () => {
    const store = await fixture();
    await store.create('Zachowaj');
    await writeFile(path.join(store.root, 'index.json'), '{bad');
    await expect(new DesktopStore(store.root).initialize()).rejects.toThrow('pozostają');
  });
  it('accepts and deduplicates tokens but never reads a user-supplied path as a token', async () => {
    const store = await fixture(),
      png = await readFile('build/icon.png');
    await store.addToken('Kostka', png);
    await store.addToken('Duplikat', png);
    expect(store.index.tokens).toHaveLength(1);
    expect(await store.tokenData(store.index.tokens[0].id)).toMatch(/^data:image\/png;base64,/);
    await expect(store.tokenData('../campaign.json')).rejects.toThrow();
    await expect(store.addToken('Bad', Buffer.from('bad'))).rejects.toThrow();
  });
});
describe('desktop invitation input', () => {
  it('keeps only the invitation, accepts LAN and VPN hosts', () => {
    expect(normalizeInvitation(' http://192.168.1.20:3210/?join=hello&desktop=home ')).toBe(
      'http://192.168.1.20:3210/?join=hello',
    );
    expect(normalizeInvitation('https://table.example/?join=abc')).toBe(
      'https://table.example/?join=abc',
    );
  });
  it.each([
    'javascript:alert(1)',
    'file:///C:/test',
    'http://name:password@localhost/?join=abc',
    'http://localhost/',
    'http://localhost/other?join=abc',
    'not a link',
  ])('rejects a malformed or privileged address: %s', (url) =>
    expect(() => normalizeInvitation(url)).toThrow(),
  );
});
