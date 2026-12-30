import { syncEffectState } from './effect-state.js';
import { generatedFeatures } from '../shared/character-build.js';
import { mkdir, readFile, rename, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { campaignSchema, type Campaign } from '../shared/model.js';
import { createCampaign } from './campaign.js';
import { spellLibrary, starterCharacters } from '../shared/characters.js';
import { featureLibrary } from '../shared/character-extras.js';
import { setTimeout as delay } from 'node:timers/promises';

// Windows can briefly deny replacement while another process has the file open.
// Retry only the filesystem operation, keeping the previous save intact.
export async function retryFileLock(
  operation: () => Promise<void>,
  windows = process.platform === 'win32',
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!windows || attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(code ?? ''))
        throw error;
      await delay(20 * 2 ** attempt);
    }
  }
}

export async function openStorage(directory: string) {
  await mkdir(directory, { recursive: true });
  const filename = path.join(directory, 'campaign.json');
  const persist = async (state: Campaign) => {
    const temporary = `${filename}.tmp`;
    await writeFile(temporary, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    try {
      await retryFileLock(() => copyFile(filename, `${filename}.bak`));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    await retryFileLock(() => rename(temporary, filename));
  };
  let state: Campaign;
  try {
    const raw = JSON.parse(await readFile(filename, 'utf8'));
    const legacy = raw.version === 1;
    const needsCombat = !raw.combat;
    const needsEncounter =
      !raw.proposals || !raw.compendium || raw.settings?.actionApproval === undefined;
    if (needsEncounter) {
      raw.settings ??= {};
      raw.settings.actionApproval ??= true;
      raw.settings.autoResolve ??= true;
    }
    const needsRules =
      !raw.settings ||
      (raw.characters ?? []).some((c: { resources?: unknown }) => c.resources === undefined);
    const needsExtras = (raw.characters ?? []).some(
      (c: { inventory?: unknown; spells?: { ritual?: boolean }[] }) =>
        !c.inventory || c.spells?.some((s) => s.ritual === undefined),
    );
    if (legacy) {
      raw.version = 2;
      raw.characters = starterCharacters().filter((c) =>
        raw.identities.some((p: { id: string }) => p.id === c.ownerId),
      );
      for (const c of raw.characters) {
        const token = raw.scene.tokens.find((t: { id: string }) => t.id === c.id);
        if (token) c.name = token.name;
      }
    }
    if (needsCombat)
      for (const c of raw.characters ?? [])
        for (const spell of c.spells ?? []) {
          const known = spellLibrary.find((s) => s.id === spell.id);
          spell.cost ??= /reakcja/i.test(spell.castingTime)
            ? 'reaction'
            : /bonus/i.test(spell.castingTime)
              ? 'bonus'
              : 'action';
          if (known)
            for (const key of [
              'targeting',
              'condition',
              'saveHalf',
              'durationRounds',
              'repeatSave',
            ] as const)
              spell[key] ??= structuredClone(known[key]);
        }
    if (needsExtras)
      for (const c of raw.characters ?? []) {
        if (c.features === undefined && c.id === 'lira' && /elf/i.test(c.ancestry))
          c.features = [structuredClone(featureLibrary[0])];
        if (c.ritualCasting === undefined && /wizard/i.test(c.className)) c.ritualCasting = 'book';
        for (const spell of c.spells ?? []) {
          const known = spellLibrary.find((s) => s.id === spell.id);
          if (known && spell.effectTags === undefined) spell.effectTags = known.effectTags;
        }
      }
    state = campaignSchema.parse(raw);
    for (const c of state.characters)
      if (c.progression && !c.features.some((f) => f.id.startsWith('build-class-')))
        generatedFeatures(c);
    syncEffectState(state);
    if (needsRules && state.combat.active) {
      const actor = state.combat.actors.find((a) => a.id === state.combat.currentId),
        token = state.scene.tokens.find((t) => t.id === actor?.id);
      if (actor && token && !actor.turnStart && actor.moved === 0)
        actor.turnStart = { x: token.x, y: token.y };
    }
    if (legacy || needsCombat || needsExtras || needsRules || needsEncounter) await persist(state);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw new Error('Nie można odczytać zapisu kampanii. Oryginał pozostaje bez zmian.', {
        cause: error,
      });
    state = createCampaign();
    await persist(state);
  }
  return { state, persist };
}
