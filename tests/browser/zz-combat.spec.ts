import { test, expect } from '@playwright/test';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createCampaign } from '../../src/server/campaign';
import { createApp } from '../../src/server/app';
import path from 'node:path';

test('DM combat mode shares turns, upcast targets, saves, linked conditions, concentration and map areas', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // This scenario exercises manual saves and DM adjudication.
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'manual-combat-'));
  const campaign = createCampaign();
  campaign.settings.autoResolve = false;
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(campaign));
  const host = await createApp({ directory });
  try {
    await page.goto(await host.app.listen({ host: '127.0.0.1', port: 0 }));
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Zaproś graczy' }).click();
    const link = new URL(await page.getByLabel('Zaproszenie Borin').inputValue());
    link.hostname = '127.0.0.1';
    await page.getByRole('button', { name: 'Zamknij okno' }).click();
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } }),
      player = await context.newPage();
    player.on('pageerror', (error) => errors.push(error.message));
    await player.goto(link.toString());
    await expect(player.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await page.getByLabel('Wybierz postać').selectOption('borin');
    await page.getByRole('button', { name: 'Edytuj kartę', exact: true }).click();
    await page.getByLabel('Maksymalne HP', { exact: true }).fill('100');
    await page.getByLabel('Aktualne HP', { exact: true }).fill('100');
    await page.getByLabel('Maksimum slotów 3', { exact: true }).fill('3');
    await page.getByLabel('Pozostałe sloty 3', { exact: true }).fill('3');
    await page.getByLabel('Pozostałe sloty 2', { exact: true }).fill('2');
    await page.getByRole('button', { name: 'Zapisz kartę', exact: true }).click();
    await page.getByRole('button', { name: 'Mapa', exact: true }).click();
    await page.getByRole('button', { name: 'Rozpocznij walkę', exact: true }).click();
    const dialog = page.getByRole('dialog');
    for (const checkbox of await dialog.getByRole('checkbox').all()) {
      const label = await checkbox.locator('..').innerText();
      if (label.includes('Neris')) await checkbox.uncheck();
    }
    await dialog.getByRole('button', { name: 'Rzuć inicjatywę i rozpocznij', exact: true }).click();
    const hud = page.getByRole('region', { name: 'Panel walki' }),
      phud = player.getByRole('region', { name: 'Panel walki' });
    await expect(hud).toBeVisible();
    await expect(phud).toBeVisible();
    await expect(player.getByRole('button', { name: 'Zakończ walkę', exact: true })).toHaveCount(0);
    for (let i = 0; i < 5; i++) {
      const before = await hud.locator('header small').textContent();
      if (before?.includes('Tura: Borin')) break;
      await hud.getByRole('button', { name: 'Następna tura', exact: true }).click();
      await expect(hud.locator('header small')).not.toHaveText(before!);
    }
    await expect(hud.locator('header')).toContainText('Tura: Borin');
    await hud.getByLabel('Jednostka w panelu walki').selectOption('borin');
    await hud.getByLabel('Wybierz zaklęcie w walce').selectOption('hold-person');
    const composer = page.getByRole('region', { name: 'Wybór celów działania' });
    await composer.getByLabel('Krąg rzucenia w walce').selectOption('2');
    await composer.getByRole('checkbox', { name: /Lira/ }).check();
    await expect(composer.getByRole('checkbox', { name: /Kobold 1/ })).toBeDisabled();
    await composer.getByLabel('Krąg rzucenia w walce').selectOption('3');
    await composer.getByRole('checkbox', { name: /Lira/ }).check();
    await composer.getByRole('checkbox', { name: /Kobold 1/ }).check();
    await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await expect(composer).toHaveCount(0);
    const slots = hud.locator('.combat-slots [aria-label="Krąg 3 · 2/3"]');
    await expect(slots.locator('em')).toHaveCount(3);
    await expect(slots.locator('.filled')).toHaveCount(2);
    const decisions = page.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' });
    await decisions
      .locator('article')
      .filter({ hasText: 'Lira · Hold Person' })
      .getByRole('button', { name: 'Porażka z wyboru', exact: true })
      .click();
    await decisions
      .locator('article')
      .filter({ hasText: 'Kobold 1 · Hold Person' })
      .getByRole('button', { name: 'Sukces DM', exact: true })
      .click();
    const resolution = decisions
      .locator('article')
      .filter({ has: page.getByText('Borin · Hold Person · slot 3', { exact: true }) });
    await resolution
      .locator('.combat-resolution')
      .filter({ hasText: 'Lira' })
      .getByRole('button', { name: 'Zastosuj', exact: true })
      .click();
    await resolution
      .locator('.combat-resolution')
      .filter({ hasText: 'Kobold 1' })
      .getByRole('button', { name: 'Zastosuj', exact: true })
      .click();
    await expect(page.getByTestId('token-lira').getByLabel('Hold Person · slot 3')).toBeVisible();
    await expect(hud.locator('.combat-concentration')).toContainText('Hold Person');
    await hud.getByRole('button', { name: 'Pokaż HP, stany i korekty', exact: true }).click();
    await hud.getByRole('button', { name: 'Obrażenia', exact: true }).click();
    const pchecks = player.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' });
    await expect(pchecks).toContainText('Koncentracja: Hold Person');
    await pchecks.getByRole('button', { name: 'Porażka z wyboru', exact: true }).click();
    await expect(hud.locator('.combat-concentration')).toHaveCount(0);
    await expect(page.getByTestId('token-lira').getByLabel('Hold Person · slot 3')).toHaveCount(0);
    await hud.getByRole('button', { name: 'Akcja', exact: true }).click();
    await hud.getByLabel('Wybierz zaklęcie w walce').selectOption('fog-cloud');
    await composer.getByLabel('Krąg rzucenia w walce').selectOption('2');
    const bounds = await page.getByTestId('map-canvas').boundingBox();
    if (!bounds) throw new Error('map bounds');
    await page
      .getByTestId('map-canvas')
      .click({ position: { x: bounds.width * 0.55, y: bounds.height * 0.83 } });
    await expect(composer).toContainText('40 stóp');
    await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await expect(hud.locator('.combat-concentration')).toContainText('Fog Cloud');
    await expect(page.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' })).toHaveCount(0);
    await expect(hud.getByTestId('combat-hp')).toBeInViewport();
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/tryb-walki.png' });
    await page.reload();
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await expect(page.getByRole('region', { name: 'Panel walki' })).toBeVisible();
    await page
      .getByRole('region', { name: 'Panel walki' })
      .getByLabel('Jednostka w panelu walki')
      .selectOption('borin');
    await expect(page.locator('.combat-concentration')).toContainText('Fog Cloud');
    await page.getByRole('button', { name: 'Zakończ walkę', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Panel walki' })).toHaveCount(0);
    await expect(phud).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  } finally {
    await page.close();
    await host.close();
  }
});
