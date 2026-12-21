import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import type { Snapshot } from '../../src/shared/model';
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
async function sheet(page: Page, id: string) {
  await page.getByRole('button', { name: 'Karta postaci', exact: true }).first().click();
  await page.getByLabel('Wybierz postać', { exact: true }).selectOption(id);
}
test('guided wizard creation, player view and offline advancement preserve chosen spells', async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  const end = page.getByRole('button', { name: 'Zakończ walkę', exact: true });
  if (await end.count()) await end.click();
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const b = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await b.getByLabel('Imię w kreatorze').fill('Iria');
  await b.getByLabel('Właściciel w kreatorze').selectOption('borin');
  await b.getByLabel('Podrasa w kreatorze').selectOption('standard');
  await b.getByRole('button', { name: /Wybory i cechy/ }).click();
  await expect(b.getByLabel('Prowadź przez zaklęcia, ASI i expertise')).toBeChecked();
  await expect(b.getByLabel('Brakujące wybory')).toContainText('cantripów');
  await b.getByLabel('Background w kreatorze').selectOption('soldier');
  await b.getByLabel('Draconic', { exact: true }).check();
  await b.getByLabel('Kości do gry', { exact: true }).check();
  await b.getByLabel('Krąg kreatora').selectOption('0');
  for (const name of ['Fire Bolt', 'Light', 'Mage Hand'])
    await b.getByLabel(`Cantrip · ${name}`, { exact: true }).check();
  await b.getByLabel('Krąg kreatora').selectOption('1');
  for (const name of [
    'Burning Hands',
    'Detect Magic',
    'Mage Armor',
    'Magic Missile',
    'Shield',
    'Sleep',
  ])
    await b.getByLabel(`Krąg 1 · ${name}`, { exact: true }).check();
  await b.getByRole('checkbox', { name: 'Mage Armor', exact: true }).check();
  await b.getByRole('checkbox', { name: 'Shield', exact: true }).check();
  await expect(b.getByLabel('Brakujące wybory').locator('li')).toHaveCount(0);
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/kreator-wybory-zaklec.png' });
  await b.getByRole('button', { name: /Podsumowanie/ }).click();
  await b.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(b).toBeHidden();
  const id = await page.getByLabel('Wybierz postać', { exact: true }).inputValue();
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Spellbook', exact: true })
    .click();
  await expect(page.locator('.spell-card')).toHaveCount(9);
  await expect(
    page.getByTestId('spell-shield').getByRole('button', { name: 'Rzuć Shield', exact: true }),
  ).toBeEnabled();
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
  const player = await popup;
  await ready(player);
  await sheet(player, id);
  await player
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Spellbook', exact: true })
    .click();
  await expect(player.getByTestId('spell-mage-armor')).toBeVisible();
  await page.screenshot({ path: 'artifacts/spellbook-po-kreatorze.png' });
  await player.screenshot({ path: 'artifacts/gracz-wybrane-zaklecia.png' });
  await player.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  const download = player.waitForEvent('download');
  await player.getByRole('button', { name: 'Pobierz pracownię offline', exact: true }).click();
  const file = path.resolve('artifacts/iria-pracownia.html');
  await (await download).saveAs(file);
  const context = await browser.newContext();
  await context.setOffline(true);
  const local = await context.newPage();
  local.on('pageerror', (e) => errors.push(e.message));
  await local.goto(pathToFileURL(file).href);
  await local
    .locator('.local-workshop>main>aside')
    .getByRole('button')
    .filter({ hasText: 'Iria' })
    .click();
  await local.getByRole('button', { name: 'Awans / multiclass', exact: true }).click();
  const advance = local.getByRole('dialog', { name: 'Awans postaci', exact: true });
  await advance.getByLabel('Podklasa 1', { exact: true }).selectOption('abjuration');
  await advance.getByRole('button', { name: /Wybory i cechy/ }).click();
  for (const name of ['Charm Person', 'Comprehend Languages'])
    await advance.getByLabel(`Krąg 1 · ${name}`, { exact: true }).check();
  await expect(advance.getByLabel('Brakujące wybory').locator('li')).toHaveCount(0);
  await advance.getByRole('button', { name: /Podsumowanie/ }).click();
  await advance.getByRole('button', { name: 'Zatwierdź awans', exact: true }).click();
  await expect(advance).toBeHidden();
  await local.reload();
  await expect(local.locator('.local-workshop>main>aside')).toContainText('Wizard 2');
  const exportFile = local.waitForEvent('download');
  await local.getByRole('button', { name: 'Eksportuj JSON', exact: true }).click();
  const cardPath = path.resolve('artifacts/iria-po-awansie.json');
  await (await exportFile).saveAs(cardPath);
  await context.close();
  await player.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  await player.getByLabel('Więcej opcji karty', { exact: true }).click();
  await player.locator('.sheet-more input[type=file]').setInputFiles(cardPath);
  await player.getByRole('button', { name: 'Wczytaj szkic do kampanii', exact: true }).click();
  await expect(player.getByLabel('Wybierz postać').locator('option:checked')).toContainText(
    'Wizard 2',
  );
  await expect(page.getByTestId(`token-${id}`)).toContainText('Wizard 2');
  expect(errors).toEqual([]);
  await player.close();
});
test('Wild Shape is visible and persists through reconnect in the character sheet', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const b = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await b.getByLabel('Imię w kreatorze').fill('Rowan');
  await b.getByLabel('Klasa kreatora 1').selectOption('druid');
  await b.getByLabel('Poziom klasy 1').fill('2');
  await b.getByLabel('Podklasa 1', { exact: true }).selectOption('moon');
  await b.getByRole('button', { name: /Wybory i cechy/ }).click();
  await b.getByLabel('Prowadź przez zaklęcia, ASI i expertise').uncheck();
  await b.getByRole('button', { name: /Podsumowanie/ }).click();
  await b.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(b).toBeHidden();
  const id = await page.getByLabel('Wybierz postać', { exact: true }).inputValue();
  await page.getByLabel('Forma Wild Shape').selectOption('wolf');
  await expect(
    page.getByRole('region', { name: 'Aktywne efekty: Rowan', exact: true }),
  ).toContainText('11/11 HP formy');
  await page.reload();
  await ready(page);
  await sheet(page, id);
  await expect(
    page.getByRole('region', { name: 'Aktywne efekty: Rowan', exact: true }),
  ).toContainText('11/11 HP formy');
  await page.screenshot({ path: 'artifacts/wild-shape-na-karcie.png' });
  await page.getByLabel('Forma Wild Shape').selectOption('revert');
  await expect(
    page.getByRole('region', { name: 'Aktywne efekty: Rowan', exact: true }),
  ).not.toContainText('HP formy');
});

test('opportunity reaction opens the attack composer and releases a waiting player movement', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const { credential } = await (await request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential },
    transports: ['websocket'],
    autoConnect: false,
  });
  const connected = new Promise<void>((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('connect_error', reject);
  });
  socket.connect();
  await connected;
  const call = async <T = unknown>(event: string, input: object = {}): Promise<T> => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data;
  };
  try {
    let state = await call<Snapshot>('session:sync');
    if (state.combat.active)
      await call('combat:command', { kind: 'end', revision: state.combat.revision });
    await call('character:manage', {
      kind: 'settings',
      settings: { ...state.settings, actionApproval: true, autoResolve: true, reviewRolls: false },
    });
    await call('scene:fog', { kind: 'clear' });
    state = await call<Snapshot>('session:sync');
    if (!state.characters.some((c) => c.id === 'kobold-1')) {
      await call('combat:command', {
        kind: 'start',
        revision: state.combat.revision,
        tokenIds: ['borin', 'kobold-1'],
      });
      state = await call<Snapshot>('session:sync');
      await call('combat:command', { kind: 'end', revision: state.combat.revision });
    }
    // Shield would add another reaction. Restore the original sheet for later scenarios.
    const borin = structuredClone(state.characters.find((c) => c.id === 'borin')!);
    for (const id of ['borin', 'kobold-1']) {
      state = await call<Snapshot>('session:sync');
      const c = structuredClone(state.characters.find((c) => c.id === id)!);
      c.hp = { max: 50, current: 50, temp: 0 };
      c.lifeState = 'alive';
      c.spells = [];
      c.resources = [];
      c.modifiers = [];
      c.wildShape = null;
      if (id === 'kobold-1')
        c.weapons = [
          {
            id: 'oa-blade',
            name: 'Ostrze reakcji',
            ability: 'dex',
            proficient: false,
            equipped: true,
            attackBonus: 20,
            damage: { count: 1, sides: '4', bonus: 0, type: 'piercing' },
            range: '5 stóp',
          },
        ];
      await call('character:save', { character: c });
      await call('token:visibility', { tokenId: id, visible: true });
    }
    state = await call<Snapshot>('session:sync');
    const g = state.scene.grid.size,
      ox = state.scene.grid.offsetX,
      oy = state.scene.grid.offsetY,
      startX = ox + g * 5.5,
      y = oy + g * 5.5,
      endX = ox + g * 3.5;
    const move = async (id: string, x: number) => {
      state = await call<Snapshot>('session:sync');
      const t = state.scene.tokens.find((t) => t.id === id)!,
        dragId = randomUUID();
      await call('token:begin', { tokenId: id, dragId });
      await call('token:commit', { tokenId: id, dragId, x, y, seq: 1, revision: t.revision });
    };
    await move('borin', startX);
    await move('kobold-1', startX + g);
    state = await call<Snapshot>('session:sync');
    await call('combat:command', {
      kind: 'start',
      revision: state.combat.revision,
      tokenIds: ['borin', 'kobold-1'],
    });
    state = await call<Snapshot>('session:sync');
    if (state.combat.currentId !== 'borin') {
      await call('combat:command', { kind: 'next', revision: state.combat.revision });
    }
    await page.goto('/');
    await ready(page);
    const popup = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
    const player = await popup;
    await ready(player);
    await move('borin', endX);
    await expect(
      page.getByRole('button', { name: 'Atak okazyjny · reakcja', exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId('token-borin')).toHaveAttribute('data-x', String(startX));
    await expect(
      player.getByRole('region', { name: 'Ruch wstrzymany', exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: 'artifacts/atak-okazyjny-oczekiwanie.png' });
    await page.getByRole('button', { name: 'Atak okazyjny · reakcja', exact: true }).click();
    const composer = page.getByRole('region', { name: 'Wybór celów działania' });
    await expect(composer).toContainText('Ostrze reakcji');
    await composer.getByRole('button', { name: /Potwierdź atak/ }).click();
    await expect(composer).toBeHidden();
    await expect(page.getByTestId('token-borin')).toHaveAttribute('data-x', String(endX));
    await expect(player.getByTestId('token-borin')).toHaveAttribute('data-x', String(endX));
    state = await call<Snapshot>('session:sync');
    expect(state.combat.actors.find((a) => a.id === 'kobold-1')?.reaction).toBe(false);
    expect(state.combat.actors.find((a) => a.id === 'kobold-1')?.action).toBe(true);
    await call('combat:command', { kind: 'end', revision: state.combat.revision });
    state = await call<Snapshot>('session:sync');
    borin.revision = state.characters.find((c) => c.id === 'borin')!.revision;
    await call('character:save', { character: borin });
    await player.close();
  } finally {
    socket.disconnect();
  }
});
