import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

async function mapReady(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await expect(page.locator('.map-canvas canvas')).toBeVisible();
  await expect(page.locator('.map-message')).toHaveCount(0);
  await expect(page.locator('.map-canvas canvas')).toBeVisible();
}
async function dragToken(
  page: Page,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  scaleFactor = 1,
) {
  const bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw new Error('No map bounds');
  const scale = Math.min(bounds.width / 1440, bounds.height / 960) * 0.94 * scaleFactor;
  const point = (wx: number, wy: number) => ({
    x: bounds.x + bounds.width / 2 + (wx - 720) * scale,
    y: bounds.y + bounds.height / 2 + (wy - 480) * scale,
  });
  const start = point(x, y),
    end = point(targetX, targetY);
  if (x === targetX && y === targetY) {
    await page.mouse.click(start.x, start.y);
    return;
  }
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.up();
}

test('two browser sessions share map movement, ownership, rolls, reconnection and PNG import', async ({
  page,
  browser,
}) => {
  // This includes an intentional disconnect wait and two software-rendered maps.
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await mapReady(page);
  // Keep the legacy manual-resolution scenarios explicit; the encounter suite tests automation.
  await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  await page
    .getByRole('radio', {
      name: 'Uzgodnienie słowne · wykonuj bez pytania w aplikacji',
      exact: true,
    })
    .check();
  await page.getByLabel('Automatyczne trafienie, save i obrażenia', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Zapisz zasady kampanii', exact: true }).click();
  await page.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ruiny Starej Przystani' })).toBeVisible();
  await page.getByRole('button', { name: 'Zaproś graczy' }).click();
  const link = new URL(await page.getByLabel('Zaproszenie Lira').inputValue());
  link.hostname = '127.0.0.1';
  const playerContext = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  // Exercise UUID generation on an origin without crypto.randomUUID, as on HTTP LAN.
  await playerContext.addInitScript(() =>
    Object.defineProperty(window.crypto, 'randomUUID', { value: undefined, configurable: true }),
  );
  const player = await playerContext.newPage();
  player.on('pageerror', (error) => errors.push(error.message));
  await player.goto(link.toString());
  await mapReady(player);
  await expect(player.getByRole('button', { name: 'Zaproś graczy' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Zamknij okno' }).click();

  await player.getByRole('button', { name: 'Dopasuj mapę do okna' }).click();
  await dragToken(player, 504, 552, 504, 552);
  await expect(player.getByRole('status')).toContainText('wyłącznie swoją postać');
  await expect(page.getByTestId('token-borin')).toHaveAttribute('data-x', '504');
  await player.getByRole('button', { name: 'Zamknij powiadomienie' }).click();

  await player.getByRole('button', { name: 'Przybliż mapę', exact: true }).click();
  await dragToken(player, 408, 504, 504, 600, 1.25);
  await expect(page.getByTestId('token-lira')).toHaveAttribute('data-x', '504');
  await expect(page.getByTestId('token-lira')).toHaveAttribute('data-y', '600');
  await expect(player.getByTestId('token-lira')).toHaveAttribute('data-x', '504');

  await player.getByRole('button', { name: 'Czat', exact: true }).click();
  await page.getByRole('button', { name: 'Czat', exact: true }).click();
  await player.getByLabel('Wiadomość do drużyny').fill('Jestem przy stole!');
  await player.getByLabel('Wyślij wiadomość').click();
  await expect(page.getByText('Jestem przy stole!', { exact: true })).toBeVisible();
  await player.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await player.getByRole('button', { name: 'Kości i rzuty', exact: true }).click();
  await player.getByRole('button', { name: 'Advantage', exact: true }).click();
  await player.getByRole('button', { name: /Rzuć k20/ }).click();
  await expect(page.locator('.roll-card')).toHaveCount(1);
  const hostRoll = await page.locator('.roll-value').innerText();
  await expect(player.locator('.roll-value')).toHaveText(hostRoll);

  await playerContext.setOffline(true);
  await expect(player.getByTestId('connection-status')).toContainText('Łączę ponownie', {
    timeout: 25000,
  });
  await playerContext.setOffline(false);
  await mapReady(player);
  await player.reload();
  await mapReady(player);
  await expect(player.getByTestId('token-lira')).toHaveAttribute('data-x', '504');
  await player.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await expect(player.locator('.roll-card')).toHaveCount(1);
  await expect(player.locator('.roll-value')).toHaveText(hostRoll);

  // The DM can conceal a unit; the player receives a filtered world.
  await player.getByRole('button', { name: /^Jednostki/ }).click();
  await page.getByRole('button', { name: /^Jednostki/ }).click();
  await page.getByTestId('token-kobold-1').click();
  await page.getByRole('button', { name: 'Ukryj przed graczami' }).click();
  await expect(player.getByTestId('token-kobold-1')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pokaż graczom' }).click();
  await expect(player.getByTestId('token-kobold-1')).toBeVisible();
  await page.getByRole('button', { name: 'Dopasuj mapę do okna' }).click();

  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/prototyp.png', fullPage: true });

  await page.getByRole('button', { name: 'Mapa i siatka', exact: true }).click();
  await page.getByLabel('Rozmiar kratki', { exact: true }).fill('60');
  await page.getByRole('button', { name: 'Zapisz siatkę' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(player.locator('.map-caption')).toContainText('24 × 16');

  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 512;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#7e8b69';
    context.fillRect(0, 0, 768, 512);
    context.fillStyle = '#b6b18b';
    context.fillRect(80, 60, 600, 360);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Mapa i siatka', exact: true }).click();
  await page.getByLabel('Plik mapy PNG').setInputFiles({
    name: 'Testowa polana.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await expect(page.getByRole('status')).toContainText('Nowa mapa');
  await page.getByRole('button', { name: 'Zamknij okno' }).click();
  await expect(player.locator('.map-caption')).toContainText('12 × 8');
  await expect(player.locator('.map-message')).toHaveCount(0);
  expect(errors).toEqual([]);
  await playerContext.close();
});

test('layout remains usable on a narrow screen and incorrect invitations are rejected', async ({
  page,
}) => {
  await page.goto('/?join=not-a-valid-invitation');
  await expect(page.getByRole('alert')).toHaveText(
    'Zaproszenie jest nieprawidłowe lub zostało zastąpione. Poproś DM-a o aktualny link.',
  );
  await page.evaluate(() => sessionStorage.clear());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await mapReady(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'artifacts/prototyp-mobile.png', fullPage: true });
});
