import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { spellLibrary } from '../../src/shared/characters';
import type { Snapshot } from '../../src/shared/model';

test('DM awards XP, calibrates a map and places a persistent Tiny Hut with unique spell icons', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
    autoConnect: false,
  });
  const connected = new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  socket.connect();
  await connected;
  const call = async <T>(event: string, input: object = {}) => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data as T;
  };
  let original: Snapshot['characters'][number] | undefined;
  let initial: Snapshot | undefined;
  try {
    initial = await call<Snapshot>('session:sync');
    const c = structuredClone(initial.characters.find((c) => c.id === 'borin')!);
    original = structuredClone(c);
    c.spells = ['tiny-hut', 'fire-bolt', 'magic-missile'].map((id) =>
      structuredClone(spellLibrary.find((s) => s.id === id)!),
    );
    c.spells.forEach((s) => (s.prepared = true));
    c.slots[2] = { max: 1, remaining: 1 };
    await call('character:save', { character: c });
    await page.goto('/');
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
    await page.getByLabel('Tryb awansowania', { exact: true }).selectOption('xp');
    await page
      .locator('.campaign-options')
      .getByRole('button', { name: /Zapisz/ })
      .click();
    await page.locator('.xp-awards').locator('summary').click();
    await page.getByLabel('Pula XP', { exact: true }).fill('1800');
    await page.locator('.xp-awards').getByLabel(/Borin/).click();
    await page
      .locator('.xp-awards')
      .getByRole('button', { name: 'Przyznaj XP', exact: true })
      .click();
    await expect(page.locator('.xp-awards')).toContainText('Borin · 2700 XP');
    await page.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
    await page.getByRole('button', { name: 'Mapa i siatka', exact: true }).click();
    const modal = page.getByRole('dialog');
    await modal.getByText('Skalibruj siatkę na obrazie', { exact: true }).click();
    const preview = modal.getByRole('img', { name: 'Podgląd kalibracji mapy' }),
      box = (await preview.boundingBox())!;
    await preview.click({ position: { x: box.width * 0.2, y: box.height * 0.4 } });
    await preview.click({ position: { x: box.width * 0.3, y: box.height * 0.4 } });
    await modal.getByRole('button', { name: 'Dopasuj nakładkę', exact: true }).click();
    // Browser mouse events use physical pixels; thumbnail rounding may shift the inferred grid by one map pixel.
    const calibrated = Number(
      await modal.getByLabel('Rozmiar kratki', { exact: true }).inputValue(),
    );
    expect(Math.abs(calibrated - Math.round(initial.scene.width * 0.05))).toBeLessThanOrEqual(1);
    await modal.getByRole('button', { name: 'Zapisz siatkę', exact: true }).click();
    await page.getByLabel('Szablon pomiarowy', { exact: true }).selectOption('circle');
    await page.getByLabel('Rozmiar szablonu w stopach', { exact: true }).fill('20');
    const map = page.getByTestId('map-canvas');
    await expect(map).toHaveAttribute('data-measure-tool', 'circle');
    const canvas = map.locator('canvas');
    await canvas.click({ position: { x: 400, y: 300 } });
    await page.screenshot({ path: '.test-data/adventure-map-measurement.png' });
    await page.getByRole('button', { name: 'Wybieranie i przesuwanie', exact: true }).click();
    await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption(c.id);
    await expect(page.getByRole('region', { name: 'Doświadczenie postaci' })).toContainText(
      'Możesz awansować',
    );
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Spellbook', exact: true })
      .click();
    await expect(
      page.getByTestId('spell-tiny-hut').locator('[data-sigil="tiny-hut"]'),
    ).toBeVisible();
    await page.screenshot({ path: '.test-data/adventure-spell-sigils.png' });
    await page.getByRole('button', { name: 'Rzuć Tiny Hut', exact: true }).click();
    await page
      .locator('.cast-composer')
      .getByRole('button', { name: /Potwierdź zaklęcie/ })
      .click();
    await expect(page.getByTestId('map-canvas')).toHaveAttribute('data-area-count', '1');
    const after = await call<Snapshot>('session:sync');
    expect(after.combat.zones[0].spellId).toBe('tiny-hut');
    expect(after.characters.find((c) => c.id === 'borin')!.concentration).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    if (initial && original) {
      const state = await call<Snapshot>('session:sync');
      await call('character:manage', { kind: 'settings', settings: initial.settings });
      original.revision = state.characters.find((c) => c.id === original!.id)!.revision;
      await call('character:save', { character: original });
      await call('scene:grid', initial.scene.grid);
      for (const z of state.combat.zones.filter((z) => z.spellId === 'tiny-hut'))
        await call('combat:command', {
          kind: 'removeZone',
          id: z.id,
          revision: (await call<Snapshot>('session:sync')).combat.revision,
        }).catch(() => {});
    }
    socket.disconnect();
  }
});
