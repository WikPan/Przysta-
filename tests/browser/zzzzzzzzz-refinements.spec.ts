import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
test('creator preview and DM tools have semantic colors without a duplicate chat', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await expect(page.getByRole('button', { name: 'Czat i rzuty', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Biblioteka', exact: true }).click();
  await expect(page.getByLabel('Podręczne kompendium DM-a')).toBeVisible();
  await page.getByRole('button', { name: 'Mapy', exact: true }).click();
  await expect(page.getByLabel('Podręczne kompendium DM-a')).toContainText('Przeciągnij mapę');
  const image = (await readFile('build/icon.png')).toString('base64');
  const result = await page.evaluate(async (data) => {
    const local = await (await fetch('/api/local-session')).json();
    const response = await fetch('/api/map', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${local.credential}` },
      body: JSON.stringify({ name: 'Mapa z prawej biblioteki', data, archive: true }),
    });
    return response.ok;
  }, image);
  expect(result).toBe(true);
  const mapEntry = page
    .locator('.side-library .map-template')
    .filter({ hasText: 'Mapa z prawej biblioteki' });
  await expect(mapEntry).toBeVisible();
  await mapEntry.dragTo(page.getByTestId('map-canvas'), { targetPosition: { x: 80, y: 80 } });
  await expect(page.locator('.scene-title h1')).toHaveText('Mapa z prawej biblioteki');
  await page.getByRole('button', { name: 'Schowaj prawy panel', exact: true }).click();
  await expect(page.locator('.workspace')).toHaveClass(/sidebar-closed/);
  await page.getByRole('button', { name: 'Pokaż prawy panel', exact: true }).click();
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const b = page.getByRole('dialog', { name: 'Kreator postaci' });
  await b.getByLabel('Imię w kreatorze').fill('Elfia wizja');
  await b.getByLabel('Rasa w kreatorze', { exact: true }).selectOption('elf');
  await b.getByLabel('Podrasa w kreatorze').selectOption('high');
  const preview = b.getByLabel('Podgląd tworzonej postaci');
  await expect(preview).toContainText('Elfia wizja');
  await expect(preview).toContainText('High Elf');
  await expect(preview).toContainText('Fey Ancestry');
  await expect(preview).toContainText('Spellcasting');
  await expect(preview.locator('.preview-abilities>div')).toHaveCount(6);
  await page.screenshot({ path: 'artifacts/kreator-podglad-04.png' });
  await b.getByRole('button', { name: 'Zamknij kreator' }).click();
  await page.getByRole('button', { name: 'Spellbook', exact: true }).first().click();
  await page.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
  await expect(page.locator('.spell-sigil').first()).toBeVisible();
  await expect(page.locator('.spell-tag[data-tag=cantrip]').first()).toBeVisible();
  await page.screenshot({ path: 'artifacts/spellbook-kolory-04.png' });
});
