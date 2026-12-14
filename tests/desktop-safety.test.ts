import { afterEach, describe, it, expect, vi } from 'vitest';
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DesktopStore, writeJson } from '../src/desktop/store';
import {
  makeBackup,
  parseBackup,
  restoreBackup,
  checkpoint,
  listBackups,
  localBackup,
} from '../src/desktop/backups';
import { PersonalAutosave } from '../src/desktop/autosave';
import { blankCharacter } from '../src/shared/characters';
const dirs: string[] = [];
async function fixture() {
  const parent = path.resolve('.test-data');
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(path.join(parent, 'safety-'));
  dirs.push(dir);
  const store = new DesktopStore(dir);
  await store.initialize();
  const id = await store.create('Kampania bezpieczeństwa');
  return { store, id };
}
afterEach(async () => {
  vi.useRealTimers();
  for (const dir of dirs.splice(0)) {
    expect(dir.startsWith(path.resolve('.test-data') + path.sep)).toBe(true);
    await rm(dir, { recursive: true, force: true });
  }
});
describe('portable campaign backups', () => {
  it('round-trips the campaign with uploaded assets into a new table and rotates every invitation', async () => {
    const { store, id } = await fixture(),
      state = await store.readCampaign(id);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlWQAAAAASUVORK5CYII=',
      'base64',
    );
    const filename = createHash('sha256').update(png).digest('hex') + '.png';
    await mkdir(path.join(store.directory(id), 'maps'), { recursive: true });
    await writeFile(path.join(store.directory(id), 'maps', filename), png);
    state.scene.mapUrl = '/assets/maps/' + filename;
    state.characters = [blankCharacter('local', 'dm', 'Ada')];
    state.characters[0].hp.current = 4;
    await writeJson(path.join(store.directory(id), 'campaign.json'), state);
    const original = await readFile(path.join(store.directory(id), 'campaign.json'), 'utf8');
    const backup = parseBackup(
      JSON.stringify(await makeBackup(state, store.directory(id), 'Wieża')),
    );
    const restored = await restoreBackup(store, backup),
      reopened = await store.readCampaign(restored);
    expect(restored).not.toBe(id);
    expect(reopened.characters[0].hp.current).toBe(4);
    expect(reopened.scene.mapUrl).toBe(state.scene.mapUrl);
    expect(await readFile(path.join(store.directory(restored), 'maps', filename))).toEqual(png);
    expect(reopened.identities[0].credential).not.toBe(state.identities[0].credential);
    expect(await readFile(path.join(store.directory(id), 'campaign.json'), 'utf8')).toBe(original);
  });
  it('rejects broken, missing and traversing assets before importing anything', async () => {
    const { store, id } = await fixture(),
      backup = await makeBackup(await store.readCampaign(id), store.directory(id), 'Test');
    backup.assets = [{ kind: 'maps', name: '../campaign.json', data: 'AA==' }];
    await expect(restoreBackup(store, backup)).rejects.toThrow();
    expect(store.index.campaigns).toHaveLength(1);
    backup.assets = [];
    backup.campaign.scene.mapUrl = '/assets/maps/' + 'a'.repeat(64) + '.png';
    expect(() => parseBackup(JSON.stringify(backup))).toThrow('brakuje');
  });
  it('keeps ten checkpoints and can recover a table whose current file is unreadable', async () => {
    const { store, id } = await fixture(),
      state = await store.readCampaign(id);
    for (let n = 0; n < 11; n++) {
      state.revision = n;
      await checkpoint(store, id, state);
    }
    const records = await listBackups(store, id);
    expect(records).toHaveLength(10);
    await writeFile(path.join(store.directory(id), 'campaign.json'), 'broken');
    const restored = await restoreBackup(store, await localBackup(store, id, records[0].id));
    expect((await store.readCampaign(restored)).revision).toBe(10);
    expect(await readFile(path.join(store.directory(id), 'campaign.json'), 'utf8')).toBe('broken');
  });
});
describe('continuous personal save', () => {
  it('coalesces repeated snapshots and saves the latest change arriving during a disk write', async () => {
    vi.useFakeTimers();
    let card = blankCharacter('local', 'dm'),
      release: () => void = () => {};
    const gate = new Promise<void>((r) => {
        release = r;
      }),
      saved: number[] = [];
    const autosave = new PersonalAutosave(
      () => card,
      async (next) => {
        saved.push(next.hp.current);
        if (saved.length === 1) await gate;
      },
      () => {},
    );
    card.hp.current = 5;
    autosave.changed();
    autosave.changed();
    await vi.advanceTimersByTimeAsync(600);
    card = { ...card, hp: { ...card.hp, current: 3 } };
    autosave.changed();
    release();
    await autosave.flush();
    expect(saved).toEqual([5, 3]);
    autosave.changed();
    await autosave.flush();
    expect(saved).toHaveLength(2);
    autosave.stop();
  });
  it('retries a failed write and never saves an unapproved or foreign card', async () => {
    vi.useFakeTimers();
    let approved = false,
      attempt = 0;
    const card = blankCharacter('local', 'dm');
    const save = vi.fn(async () => {
      if (++attempt === 1) throw Error('disk full');
    });
    const autosave = new PersonalAutosave(
      () => (approved ? card : undefined),
      save,
      () => {},
    );
    autosave.changed();
    await autosave.flush();
    expect(save).not.toHaveBeenCalled();
    approved = true;
    autosave.changed();
    await expect(autosave.flush()).rejects.toThrow('disk full');
    await vi.advanceTimersByTimeAsync(3000);
    await autosave.flush();
    expect(save).toHaveBeenCalledTimes(2);
    autosave.stop();
  });
});
