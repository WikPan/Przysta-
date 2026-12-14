import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
test('spell school and level filters, folding the sidebar, portrait builder and starting gear', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Spellbook', exact: true }).click();
  await page.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
  await page.getByLabel('Krąg w spellbooku').selectOption('1');
  await page.getByLabel('Szkoła w spellbooku').selectOption('abjuration');
  await expect(page.getByTestId('spell-mage-armor')).toBeVisible();
  await expect(page.getByTestId('spell-fire-bolt')).toHaveCount(0);
  await page.getByRole('button', { name: 'Schowaj prawy panel', exact: true }).click();
  await expect(page.locator('.sidebar')).toBeHidden();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/spellbook-nowy-uklad.png' });
  await page.getByRole('button', { name: 'Pokaż prawy panel', exact: true }).click();
  await expect(page.locator('.sidebar')).toBeVisible();
  await page.getByRole('button', { name: 'Kompendium', exact: true }).click();
  await page.getByLabel('Szkoła w kompendium').selectOption('necromancy');
  await page.getByLabel('Krąg w kompendium').selectOption('3');
  await page.getByLabel('Szukaj w kompendium').fill('Animate Dead');
  await expect(page.locator('.library-browser>aside')).toContainText('Animate Dead');
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const builder = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await builder.getByLabel('Imię w kreatorze').fill('Raven');
  await builder.getByLabel('Nazwisko w kreatorze').fill('Stone');
  await builder.getByLabel('Klasa kreatora 1').selectOption('fighter');
  await expect(builder.getByLabel('Podklasa 1', { exact: true })).toHaveCount(0);
  await builder.getByLabel('Poziom klasy 1').fill('3');
  await expect(builder.getByLabel('Podklasa 1', { exact: true })).toBeVisible();
  await builder.getByLabel('Poziom klasy 1').fill('1');
  const portraitData = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#7099bb';
    context.fillRect(0, 0, 128, 128);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await builder.getByLabel('Portret postaci', { exact: true }).setInputFiles({
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: Buffer.from(portraitData, 'base64'),
  });
  await expect(builder.locator('.portrait-preview img')).toBeVisible();
  await builder.getByRole('button', { name: /Wybory i cechy/ }).click();
  await expect(builder.getByRole('region', { name: 'Ekwipunek startowy' })).toContainText(
    'Kolczuga',
  );
  await builder.getByLabel('Draconic', { exact: true }).check();
  await builder.getByRole('button', { name: /Podsumowanie/ }).click();
  await builder.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(builder).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Raven Stone', exact: true })).toBeVisible();
  await expect(page.locator('.character-header-portrait')).toBeVisible();
  await page.screenshot({ path: 'artifacts/kreator-portret-i-startowy-ekwipunek.png' });
});
