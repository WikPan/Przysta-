import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('creates reusable passive protection blocks in the forge and saves them', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });

  await page.goto('/?view=library&kind=item');
  await page.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
  const button = (name: string) => forge.getByRole('button', { name, exact: true });
  await button('Amulet').click();
  await button('Ochrona').click();
  for (const name of [
    'Swoboda ruchu',
    'Osłona umysłu',
    'Blokowanie Magic Missile',
    'Stabilizacja na początku tury',
    'Podwójne leczenie kością wytrzymałości',
  ])
    await button(name).click();
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Relikwia ochrony');
  await button('Dostrojenie').click();
  await page.setViewportSize({ width: 1366, height: 900 });
  await expect.poll(() => forge.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await mkdir('artifacts', { recursive: true });
  await forge.screenshot({ path: 'artifacts/passive-forge.png' });
  await button('Dodaj przedmiot do kompendium').click();
  await expect(forge).toHaveCount(0);
  await page.reload();
  await page.getByLabel('Szukaj w kompendium').fill('Relikwia ochrony');
  await expect(page.locator('.library-browser>aside')).toContainText('Relikwia ochrony');
});
