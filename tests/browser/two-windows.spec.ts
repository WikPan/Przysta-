import { buildDemo } from '../../demo/scena';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { createApp } from '../../src/server/app';

async function panel(map: Page) {
  const popup = map.waitForEvent('popup');
  await map.getByRole('button', { name: 'Drugi ekran' }).click();
  return popup;
}
test('separate player and DM panels control only their own maps', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'pair-'));
  const data = await buildDemo(directory, true);
  data.characters.find((c) => c.id === 'borin')!.pinned = [];
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  try {
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    const join = async (p: Page, id: string) => {
      await p.goto(url + '/?join=' + data.identities.find((x) => x.id === id)!.credential);
      await expect(p.getByTestId('connection-status')).toContainText('Stół połączony');
    };
    await join(page, 'dm');
    const player = await page.context().newPage();
    await join(player, 'borin');
    const library = await panel(page);
    await library.getByRole('button', { name: /Rozmieść jednego/ }).click({ timeout: 15000 });
    await expect(page.locator('.placement-banner')).toBeVisible();
    await expect(player.locator('.placement-banner')).toHaveCount(0);
    const n = host.engine.state.scene.tokens.length;
    await page
      .locator('.map-canvas canvas')
      .first()
      .click({ position: { x: 650, y: 350 }, timeout: 6000 });
    await expect.poll(() => host.engine.state.scene.tokens.length).toBe(n + 1);
    const payload = await library
      .locator('.library-browser button[draggable=true]')
      .first()
      .evaluate((el) => {
        const dataTransfer = new DataTransfer();
        el.dispatchEvent(new DragEvent('dragstart', { dataTransfer, bubbles: true }));
        return dataTransfer.getData('application/x-przystan-creature');
      });
    const dataTransfer = await page.evaluateHandle((value) => {
      const dt = new DataTransfer();
      dt.setData('application/x-przystan-creature', value);
      return dt;
    }, payload);
    await page
      .locator('.map-canvas canvas')
      .first()
      .dispatchEvent('drop', { dataTransfer, clientX: 720, clientY: 440 });
    await expect.poll(() => host.engine.state.scene.tokens.length).toBe(n + 2);
    const book = await panel(player);
    await book
      .getByRole('button', { name: /Rzuć Fire Bolt/ })
      .first()
      .click({ timeout: 12000 });
    const target = { name: 'Wybór celów działania' };
    await expect(player.getByRole('region', target)).toContainText('Fire Bolt');
    await expect(page.getByRole('region', target)).toHaveCount(0);
    expect(book.url()).not.toContain('panel=');
    expect(book.isClosed()).toBe(false);
    const cast = player.getByRole('region', target);
    await book
      .getByRole('button', { name: 'Rzuć Haste', exact: true })
      .first()
      .click({ timeout: 6000 });
    await expect(cast).toContainText('Haste');
    await cast.getByRole('checkbox', { name: /^Mira / }).check({ timeout: 6000 });
    await cast.getByRole('button', { name: /Potwierdź zaklęcie/ }).click({ timeout: 6000 });
    await page
      .getByRole('button', { name: 'Akceptuj działanie', exact: true })
      .click({ timeout: 6000 });
    await expect
      .poll(() => host.engine.state.characters.find((c) => c.id === 'borin')!.slots[2].remaining)
      .toBe(data.characters.find((c) => c.id === 'borin')!.slots[2].remaining - 1);
  } finally {
    await Promise.all(
      page
        .context()
        .pages()
        .map((p) => p.close()),
    );
    await host.close();
  }
});
