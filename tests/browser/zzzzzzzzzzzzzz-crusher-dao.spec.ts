import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { blankCharacter, spellLibrary } from '../../src/shared/characters';
import { progressionSchema } from '../../src/shared/progression-schema';
import { mkdir } from 'node:fs/promises';

test('player explicitly selects Dao wrath and Crusher, and DM approval applies the confirmed hit and movement', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const local = await (await page.request.get('/api/local-session')).json();
  const dm = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
  });
  const call = async (event: string, input: object = {}) => {
    const ack = await dm.timeout(5000).emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data;
  };
  await new Promise<void>((resolve, reject) => {
    dm.once('session:snapshot', () => resolve());
    dm.once('connect_error', reject);
  });
  let state = await call('session:sync');
  if (state.combat.active)
    await call('combat:command', { kind: 'end', revision: state.combat.revision });
  state = await call('session:sync');
  const original = state.characters.filter((c: any) => ['lira', 'borin'].includes(c.id)),
    settings = state.settings;
  const hero = blankCharacter('lira', 'lira', 'Dao Crusher test'),
    enemy = blankCharacter('borin', 'borin', 'Cel Crusher');
  hero.revision = original.find((c: any) => c.id === hero.id).revision;
  enemy.revision = original.find((c: any) => c.id === enemy.id).revision;
  hero.initiativeBonus = 30;
  enemy.initiativeBonus = -30;
  hero.hp = { current: 30, max: 30, temp: 0 };
  enemy.hp = { current: 100, max: 100, temp: 0 };
  hero.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'warlock', level: 1, subclassId: 'genie' }],
    feats: ['crusher'],
    choices: { genieKind: ['dao'], 'feat:crusher': ['con'] },
  });
  hero.spells = [structuredClone(spellLibrary.find((s) => s.id === 'eldritch-blast')!)];
  enemy.spells = [];
  enemy.portents = [20];
  enemy.level = 2;
  enemy.className = 'Wizard 2';
  enemy.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'wizard', level: 2, subclassId: 'divination' }],
  });
  await call('character:save', { character: hero });
  await call('character:save', { character: enemy });
  await call('character:manage', {
    kind: 'settings',
    settings: {
      ...settings,
      packs: [...new Set([...settings.packs, 'tasha-2020'])],
      actionApproval: true,
      autoResolve: true,
      reviewRolls: false,
    },
  });
  state = await call('session:sync');
  const targetBefore = state.scene.tokens.find((t: any) => t.id === 'borin');
  await call('combat:command', {
    kind: 'start',
    revision: state.combat.revision,
    tokenIds: ['lira', 'borin'],
  });
  await call('character:manage', {
    kind: 'portent',
    characterId: 'borin',
    index: 0,
    targetId: 'lira',
  });
  state = await call('session:sync');
  expect(state.combat.currentId).toBe('lira');
  const credential = state.invites.find((i: any) => i.id === 'lira').credential;
  const context = await browser.newContext();
  try {
    const guest = await context.newPage();
    await guest.goto(`http://127.0.0.1:3211/?join=${credential}`);
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await guest.getByRole('button', { name: 'Karta postaci', exact: true }).first().click();
    await guest
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Spellbook', exact: true })
      .click();
    await guest
      .getByTestId('spell-eldritch-blast')
      .getByRole('button', { name: 'Rzuć Eldritch Blast', exact: true })
      .click();
    const composer = guest.getByRole('region', { name: 'Wybór celów działania' });
    await expect(composer.getByRole('checkbox', { name: /Genie’s Wrath/ })).not.toBeChecked();
    await composer.getByRole('checkbox', { name: /Genie’s Wrath/ }).check();
    await composer.getByLabel('Kierunek Crusher', { exact: true }).selectOption('east');
    await composer.locator('.target-grid button').filter({ hasText: 'Cel Crusher' }).click();
    await mkdir('artifacts', { recursive: true });
    await guest.screenshot({ path: 'artifacts/09-crusher-dao.png', animations: 'disabled' });
    await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await expect
      .poll(async () => {
        state = await call('session:sync');
        return state.proposals.find((p: any) => p.actorId === 'lira')?.input.genieWrath;
      })
      .toBe(true);
    const proposal = state.proposals.find((p: any) => p.actorId === 'lira');
    expect(proposal.input.crusherDirection).toBe('east');
    expect(state.scene.tokens.find((t: any) => t.id === 'borin').x).toBe(targetBefore.x);
    await call('action:decision', { kind: 'approve', id: proposal.id });
    state = await call('session:sync');
    expect(state.scene.tokens.find((t: any) => t.id === 'borin').x).toBe(
      targetBefore.x + state.scene.grid.size,
    );
    expect(state.characters.find((c: any) => c.id === 'borin').hp.current).toBeLessThan(100);
    expect(
      state.combat.effects.some(
        (e: any) => e.actorId === 'borin' && e.condition === 'crusherExposed',
      ),
    ).toBe(true);
  } finally {
    await context.close();
    state = await call('session:sync');
    if (state.combat.active)
      await call('combat:command', { kind: 'end', revision: state.combat.revision });
    state = await call('session:sync');
    for (const c of original) {
      c.revision = state.characters.find((v: any) => v.id === c.id).revision;
      await call('character:save', { character: c });
    }
    await call('character:manage', { kind: 'settings', settings });
    dm.disconnect();
  }
});
