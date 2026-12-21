import { test, expect } from '@playwright/test';
import { buildDemo } from '../../demo/scena';
import { createApp } from '../../src/server/app';
import { writeFile, mkdtemp, mkdir } from 'node:fs/promises';
import path from 'node:path';

test('demo maps, player flight, floating controls and three undead at level four', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  await mkdir('.test-data', { recursive: true });
  await mkdir('artifacts', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'demo-'));
  const data = await buildDemo(directory);
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
  const player = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  const errors: string[] = [];
  for (const window of [page, player]) window.on('pageerror', (err) => errors.push(err.message));
  try {
    await page.goto(url);
    await expect(page.locator('.map-canvas canvas')).toBeVisible();
    await player.goto(url + '/?join=' + data.identities.find((i) => i.id === 'borin')!.credential);
    await player.getByTestId('token-lira').click();
    await expect(player.getByLabel('Lot naturalny')).toHaveCount(0);
    await player.getByTestId('token-borin').click();
    await player.getByLabel('Lot naturalny').click();
    await expect(page.getByTestId('token-borin')).toContainText('Lot');
    await player.getByLabel('Wysokość (stopy)').fill('30');
    await player.getByRole('button', { name: 'Ustaw', exact: true }).click();
    await expect(page.getByTestId('token-borin')).toContainText('30′');
    await player.getByLabel('Rozmiar na mapie').selectOption('tiny');
    await expect
      .poll(() => host.engine.state.scene.tokens.find((t) => t.id === 'borin')?.visualScale)
      .toBe(0.5);
    await player.getByLabel('Rozmiar na mapie').selectOption('');
    await player.getByLabel('Lot naturalny').click();
    await expect
      .poll(() => host.engine.state.scene.tokens.find((t) => t.id === 'borin')?.altitude ?? 0)
      .toBe(0);
    await player.getByRole('button', { name: 'Szybkie akcje', exact: true }).click();
    const grip = player.getByLabel('Przesuń okno').first();
    const box = (await grip.boundingBox())!;
    await player.mouse.move(box.x + 6, box.y + 6);
    await player.mouse.down();
    await player.mouse.move(box.x - 110, box.y + 94, { steps: 6 });
    await player.mouse.up();
    expect((await grip.boundingBox())!.x).toBeLessThan(box.x - 50);
    const dock = player.getByLabel('Okno szybkich akcji');
    const before = (await dock.boundingBox())!;
    await player.mouse.move(before.x + before.width - 4, before.y + before.height - 4);
    await player.mouse.down();
    await player.mouse.move(before.x + before.width + 38, before.y + before.height - 12, {
      steps: 5,
    });
    await player.mouse.up();
    expect((await dock.boundingBox())!.width).toBeGreaterThan(before.width);
    await player.getByLabel('Przywróć układ okna').first().click();
    await player.getByLabel('Zamknij szybkie akcje').click();
    await player.getByRole('button', { name: 'Spellbook', exact: true }).first().click();
    await player.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
    const spell = player.getByTestId('spell-animate-dead');
    await spell.getByLabel('Poziom rzucenia Animate Dead').selectOption('4');
    await spell.getByRole('button', { name: 'Rzuć Animate Dead', exact: true }).click();
    const cast = player.getByLabel('Wybór celów działania');
    for (let i = 1; i <= 3; i++)
      await cast.getByRole('checkbox', { name: new RegExp('Ciało ' + i) }).check();
    await expect(cast).toContainText('3 / 3');
    await cast.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await page.getByRole('button', { name: 'Akceptuj działanie', exact: true }).click();
    await expect(player.locator('.token-row').filter({ hasText: 'Szkielet' })).toHaveCount(4);
    expect(host.engine.state.characters.find((c) => c.id === 'borin')!.slots[3].remaining).toBe(0);
    await player.screenshot({ path: 'artifacts/demo-gracz.png' });
    await player.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await player.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
    await player
      .getByLabel('Sekcje postaci')
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await player.getByRole('button', { name: 'Component pouch', exact: true }).click();
    await expect(player.getByLabel('Zapas składników')).toContainText('Pozostało użyć · 3');
    await player.screenshot({ path: 'artifacts/demo-sakwa.png' });
    for (const name of ['Fly', 'Haste']) {
      await player.getByRole('button', { name: 'Spellbook', exact: true }).first().click();
      await player.getByLabel('Wybierz postać', { exact: true }).selectOption('orion');
      await player
        .getByTestId('spell-' + name.toLowerCase())
        .getByRole('button', { name: 'Rzuć ' + name, exact: true })
        .click();
      await cast.getByRole('checkbox', { name: /^Orion/ }).check();
      await cast.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
      await page.getByRole('button', { name: 'Akceptuj działanie', exact: true }).click();
      await expect
        .poll(() => host.engine.state.characters.find((c) => c.id === 'orion')?.concentration)
        .toBe(name);
      await expect(page.getByTestId('token-orion')).toContainText('Koncentracja');
      expect(host.engine.state.scene.tokens.find((t) => t.id === 'orion')?.flying).toBe(
        name === 'Fly',
      );
    }
    await page.getByRole('button', { name: 'Biblioteka', exact: true }).click();
    await page.getByRole('button', { name: 'Mapy', exact: true }).click();
    for (const [name, size] of [
      ['Szmaragdowy most', 64],
      ['Nabrzeże przemytników', 32],
      ['Krypta pod jesionami', 48],
    ] as const) {
      await page.locator('.map-template').filter({ hasText: name }).click();
      await expect(player.locator('.scene-title h1')).toHaveText(name);
      expect(host.engine.state.scene.grid.size).toBe(size);
    }
    await page.screenshot({ path: 'artifacts/demo-mapy.png' });
    await page.getByRole('button', { name: 'Mapa i siatka', exact: true }).click();
    await page.getByText('Skalibruj siatkę na obrazie', { exact: true }).click();
    await page.getByRole('button', { name: '24 kolumn' }).click();
    await page.getByRole('button', { name: 'Zapisz siatkę' }).click();
    await expect.poll(() => host.engine.state.scene.grid.size).toBe(64);
    await page.locator('.map-template').filter({ hasText: 'Nabrzeże przemytników' }).click();
    await expect(player.locator('.scene-title h1')).toHaveText('Nabrzeże przemytników');
    await page.locator('.map-template').filter({ hasText: 'Krypta pod jesionami' }).click();
    await expect(player.locator('.scene-title h1')).toHaveText('Krypta pod jesionami');
    expect(host.engine.state.scene.grid.size).toBe(64);
    expect(errors).toEqual([]);
  } finally {
    await player.close();
    await page.close();
    await host.close();
  }
});
