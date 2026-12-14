import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
test('racial chips and spell choices expose readable previews without duplicate tags', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const b = page.getByRole('dialog', { name: 'Kreator postaci' });
  await b.getByLabel('Imię w kreatorze').fill('Nim · gnom');
  await b.getByLabel('Rasa w kreatorze', { exact: true }).selectOption('gnome');
  await b.getByLabel('Podrasa w kreatorze').selectOption('forest');
  const chip = b.getByRole('button', { name: 'Cecha rasowa: Gnome Cunning', exact: true });
  await chip.hover();
  let tip = page.getByRole('tooltip', { name: 'Cecha rasowa: Gnome Cunning', exact: true });
  await expect(tip).toContainText('INT, WIS i CHA');
  await expect(tip).toContainText('automatycznie');
  await expect(b.locator('.preview-ancestry details')).toHaveCount(0);
  const bounds = await tip.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1440);
  await chip.click();
  await b.getByRole('heading').first().hover();
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await mkdir('artifacts', { recursive: true });
  await chip.hover();
  await expect(
    page.getByRole('tooltip', { name: 'Cecha rasowa: Gnome Cunning', exact: true }),
  ).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'artifacts/05-cechy-rasowe.png' });
  await page.keyboard.press('Escape');
  await b.getByRole('button', { name: /Wybory i cechy/ }).click();
  const chill = b.getByLabel('Cantrip · Chill Touch', { exact: true });
  await chill.locator('..').hover();
  tip = page.getByRole('tooltip', { name: 'Chill Touch', exact: true });
  await expect(tip).toContainText('Komponenty');
  await expect(tip).toContainText('120');
  await expect(tip).toContainText('1d8');
  await expect(tip.locator('[data-tag=school-necromancy]')).toHaveCount(1);
  await expect(chill).not.toBeChecked();
  await chill.check();
  await expect(chill).toBeChecked();
  await page.keyboard.press('Escape');
  await b.getByLabel('Krąg kreatora').selectOption('1');
  const script = b.getByLabel('Krąg 1 · Illusory Script', { exact: true });
  await script.focus();
  tip = page.getByRole('tooltip', { name: 'Illusory Script', exact: true });
  await expect(tip).toContainText('10 gp');
  await expect(tip).toContainText('10 days');
  await expect(tip).toContainText('Zasięg');
  await expect(script).not.toBeChecked();
  await page.screenshot({ path: 'artifacts/05-podglad-zaklecia.png' });
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await b.getByRole('button', { name: 'Zamknij kreator' }).click();
  await page.getByRole('button', { name: 'Kompendium', exact: true }).click();
  await page.getByLabel('Szukaj w kompendium').fill('Hold Person');
  await page
    .locator('.library-browser>aside>button')
    .filter({ hasText: 'Hold Person' })
    .first()
    .click();
  const detail = page.locator('.library-detail');
  await expect(detail.locator('.spell-tag[data-tag=concentration]')).toHaveCount(1);
  await expect(detail.locator('.tag-cloud')).toHaveCount(0);
  await page.getByLabel('Szukaj w kompendium').fill('Chill Touch');
  await page
    .locator('.library-browser>aside>button')
    .filter({ hasText: 'Chill Touch' })
    .first()
    .hover();
  await expect(page.getByRole('tooltip', { name: 'Chill Touch', exact: true })).toContainText(
    '1d8',
  );
  await page
    .locator('.library-browser>aside>button')
    .filter({ hasText: 'Chill Touch' })
    .first()
    .click();
  await expect(detail.locator('.spell-tag[data-tag=school-necromancy]')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByLabel('Szukaj w kompendium').fill('Illusory Script');
  await page
    .locator('.library-browser>aside>button')
    .filter({ hasText: 'Illusory Script' })
    .first()
    .hover();
  await expect(page.getByRole('tooltip', { name: 'Illusory Script', exact: true })).toBeVisible();
  expect(
    await page
      .getByRole('tooltip', { name: 'Illusory Script', exact: true })
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none');
  expect(errors).toEqual([]);
});
