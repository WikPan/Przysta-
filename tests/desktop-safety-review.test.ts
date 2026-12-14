import { afterEach, it, expect } from 'vitest';
import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DesktopStore } from '../src/desktop/store';
import {
  assertExportDestination,
  checkpoint,
  listBackups,
  makeBackup,
} from '../src/desktop/backups';
import { PersonalAutosave } from '../src/desktop/autosave';
import { CampaignEngine, createCampaign } from '../src/server/campaign';
import { saveCharacter } from '../src/server/character-actions';
import { storeReturnedCharacter } from '../src/server/personal-characters';
import { blankCharacter } from '../src/shared/characters';

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) {
    expect(directory.startsWith(path.resolve('.test-data') + path.sep)).toBe(true);
    await rm(directory, { force: true, recursive: true });
  }
});
it('refuses an unrestorable checkpoint before rotating the last valid recovery point', async () => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'backup-review-'));
  directories.push(directory);
  const store = new DesktopStore(directory);
  await store.initialize();
  const id = await store.create('Test brakującej mapy'),
    state = await store.readCampaign(id);
  const valid = await checkpoint(store, id, state);
  state.scene.mapUrl = '/assets/maps/' + 'd'.repeat(64) + '.png';
  await expect(makeBackup(state, store.directory(id), 'Niekompletna')).rejects.toThrow('brakuje');
  await expect(checkpoint(store, id, state)).rejects.toThrow('brakuje');
  expect((await listBackups(store, id)).map((r) => r.id)).toEqual([valid]);
});

it('preserves a queued local edit, forks one recovery card, and keeps subsequent autosaves on that branch', async () => {
  const state = createCampaign(),
    dm = state.identities[0];
  const local = blankCharacter('local-original', dm.id, 'Nora');
  state.characters = [local];
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let first = true;
  const engine = new CampaignEngine(state, async () => {
    if (first) {
      first = false;
      await gate;
    }
  });
  let remote = {
    ...structuredClone(local),
    id: 'remote-table',
    ownerId: 'player',
    notes: 'Postęp z sesji',
    revision: 7,
  };
  let target = local.id,
    revision = local.revision;
  const localEdit = engine.characterCommand(dm, randomUUID(), (candidate) =>
    saveCharacter(candidate, dm, { ...candidate.characters[0], notes: 'Własna lokalna edycja' }),
  );
  const autosave = new PersonalAutosave(
    () => remote,
    async (card) => {
      const saved = await engine.characterCommand(dm, randomUUID(), (candidate) =>
        storeReturnedCharacter(candidate, dm, card, target, revision, () => 4),
      );
      target = saved!;
      revision = engine.state.characters.find((c) => c.id === target)!.revision;
    },
    () => {},
  );
  try {
    autosave.changed();
    const saving = autosave.flush();
    release();
    await Promise.all([localEdit, saving]);
    expect(target).not.toBe(local.id);
    expect(engine.state.characters.find((c) => c.id === local.id)?.notes).toBe(
      'Własna lokalna edycja',
    );
    expect(engine.state.characters.find((c) => c.id === target)?.notes).toBe('Postęp z sesji');
    remote = { ...remote, revision: 8, notes: 'Następny zapis sesji' };
    autosave.changed();
    await autosave.flush();
    expect(engine.state.characters).toHaveLength(2);
    expect(engine.state.characters.find((c) => c.id === target)?.notes).toBe(
      'Następny zapis sesji',
    );
    expect(engine.state.characters.find((c) => c.id === local.id)?.notes).toBe(
      'Własna lokalna edycja',
    );
  } finally {
    autosave.stop();
  }
});

it('does not export active invitation secrets or mutate the live campaign', async () => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'backup-secrets-'));
  directories.push(directory);
  const state = createCampaign(),
    original = state.identities.map((person) => ({ ...person }));
  const archive = await makeBackup(state, directory, 'Prywatna kopia');
  expect(archive.campaign.identities).toHaveLength(original.length);
  for (const person of original) expect(JSON.stringify(archive)).not.toContain(person.credential);
  expect(state.identities).toEqual(original);
});
it('refuses internal saves and junctions into the profile while allowing a separate backup file', async () => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'backup-export-'));
  directories.push(directory);
  const store = new DesktopStore(path.join(directory, 'data'));
  await store.initialize();
  await expect(
    assertExportDestination(store, path.join(directory, 'my-campaign.przystan.json')),
  ).resolves.toBeUndefined();
  await expect(
    assertExportDestination(store, path.join(directory, 'CAMPAIGN.JSON')),
  ).rejects.toThrow('zarezerwowana');
  await expect(
    assertExportDestination(store, path.join(store.root, 'backup.json')),
  ).rejects.toThrow('poza folderem');
  const alias = path.join(directory, 'alias');
  await symlink(store.root, alias, process.platform === 'win32' ? 'junction' : 'dir');
  await expect(assertExportDestination(store, path.join(alias, 'backup.json'))).rejects.toThrow(
    'poza folderem',
  );
});
