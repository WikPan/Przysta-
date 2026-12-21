import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

async function dismissEffects(page: Page) {
  const decisions = page.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' });
  const skip = decisions.getByRole('button', { name: 'Pomiń', exact: true });
  for (let i = 0; i < 30; i++) {
    const count = await skip.count();
    if (!count) break;
    await skip.first().click();
    await expect(skip).toHaveCount(count - 1);
  }
}
async function openSheet(page: Page) {
  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await page.getByLabel('Wybierz postać').selectOption('borin');
}
async function confirmTarget(page: Page, name: string) {
  const composer = page.getByRole('region', { name: 'Wybór celów działania' });
  await composer.getByRole('checkbox', { name: new RegExp(name) }).check();
  await composer.getByRole('button', { name: /Potwierdź/ }).click();
  await expect(composer).toHaveCount(0);
}

test('character sheet, custom weapons, spell slots and the map quick-action window work together', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Zaproś graczy' }).click();
  const link = new URL(await page.getByLabel('Zaproszenie Borin').inputValue());
  link.hostname = '127.0.0.1';
  await page.getByRole('button', { name: 'Zamknij okno' }).click();
  const context = await browser.newContext();
  const player = await context.newPage();
  player.on('pageerror', (error) => errors.push(error.message));
  await player.goto(link.toString());
  await expect(player.getByTestId('connection-status')).toContainText('Stół połączony');

  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await page.getByLabel('Wybierz postać').selectOption('borin');
  await player.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await expect(player.getByLabel('Wybierz postać').locator('option')).toHaveCount(1);
  await page
    .getByRole('group', { name: 'Tryb rzutu z karty' })
    .getByRole('button', { name: 'Advantage', exact: true })
    .click();
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await player.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await page.getByRole('button', { name: 'Rzuć Wiedza tajemna', exact: true }).click();
  const lastRoll = page.locator('.chat-entry').filter({ hasText: 'Wiedza tajemna' }).last();
  await expect(lastRoll).toContainText('Advantage');
  await lastRoll.getByRole('button', { name: 'Szczegóły rzutu: Wiedza tajemna' }).hover();
  await expect(page.getByRole('tooltip')).toContainText('biegłość 2');
  await page.mouse.move(0, 0);
  await expect(
    player.locator('.chat-entry').filter({ hasText: 'Wiedza tajemna' }).last(),
  ).toContainText(await lastRoll.locator('.roll-value').innerText());

  await page.getByRole('button', { name: 'Edytuj kartę', exact: true }).click();
  await page.getByLabel('Inteligencja', { exact: true }).fill('18');
  await page.getByRole('button', { name: 'Zapisz kartę', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Test Inteligencja', exact: true })).toContainText(
    '+4',
  );
  await expect(
    player.getByRole('button', { name: 'Test Inteligencja', exact: true }),
  ).toContainText('+4');
  await mkdir('artifacts', { recursive: true });
  await expect(page.locator('.sheet-scroll')).toHaveJSProperty('scrollTop', 0);
  await page.screenshot({ path: 'artifacts/karta-postaci.png' });

  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Spellbook', exact: true })
    .click();
  await expect(page.locator('.spellbook-stats')).toContainText('+6');
  const sleep = page.getByTestId('spell-sleep');
  await sleep.getByLabel('Poziom rzucenia Sleep').selectOption('2');
  await sleep.getByRole('button', { name: 'Rzuć Sleep', exact: true }).click();
  const bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw new Error('map bounds');
  await page
    .getByTestId('map-canvas')
    .click({ position: { x: bounds.width * 0.65, y: bounds.height * 0.8 } });
  await page
    .getByRole('region', { name: 'Wybór celów działania' })
    .getByRole('button', { name: /Potwierdź zaklęcie/ })
    .click();
  const pool = page
    .getByRole('region', { name: 'Rzuty i rozstrzygnięcia' })
    .locator('.combat-resolution');
  await expect(pool.first()).toContainText('Pula HP');
  await expect(pool.first()).not.toContainText('KP');
  await dismissEffects(page);
  await openSheet(page);
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Spellbook', exact: true })
    .click();
  await expect(page.getByTestId('slots-borin-2')).toHaveText('1/2');
  await expect(player.getByTestId('slots-borin-2')).toHaveText('1/2');
  await expect(
    page.locator('.chat-entry').filter({ hasText: 'Pula HP: Sleep' }).last(),
  ).toContainText('7d8');
  await page.screenshot({ path: 'artifacts/spellbook.png' });
  await page
    .getByTestId('spell-fire-bolt')
    .getByRole('button', { name: 'Rzuć Fire Bolt', exact: true })
    .click();
  await confirmTarget(page, 'Kobold 1');
  await expect(player.getByTestId('slots-borin-1')).toHaveText('4/4');
  const attack = page.locator('.chat-entry').filter({ hasText: 'Atak: Fire Bolt' }).last();
  await attack.getByRole('button', { name: 'Rzuć obrażenia', exact: true }).click();
  await expect(attack.getByRole('button', { name: 'Rzuć obrażenia', exact: true })).toHaveCount(0);
  await expect(
    page.locator('.chat-entry').filter({ hasText: 'Obrażenia: Fire Bolt' }).last(),
  ).toContainText('Ogień');

  await dismissEffects(page);
  await openSheet(page);
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Ekwipunek', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Broń', exact: true })
    .click();
  await page.getByRole('button', { name: 'Dodaj broń', exact: true }).click();
  await page.getByLabel('Nazwa broni', { exact: true }).fill('Ognisty miecz');
  await page.getByLabel('Dodatkowe obrażenia', { exact: true }).check();
  await page.getByRole('button', { name: 'Zapisz broń', exact: true }).click();
  const weapon = page
    .locator('.action-card')
    .filter({ has: page.getByRole('heading', { name: 'Ognisty miecz', exact: true }) });
  await expect(weapon).toContainText(/1d6\s*Ogień/);
  await weapon.getByRole('button', { name: 'Przypnij Ognisty miecz', exact: true }).click();
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('.map-canvas canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Otwórz szybkie akcje', exact: true }).click();
  const dock = page.getByRole('region', { name: 'Okno szybkich akcji' });
  await dock.getByLabel('Postać w szybkich akcjach').selectOption('borin');
  await expect(dock).toContainText('Ognisty miecz');
  await dock
    .locator('.quick-action')
    .filter({ hasText: 'Ognisty miecz' })
    .getByRole('button', { name: 'Atakuj', exact: true })
    .click();
  await confirmTarget(page, 'Lira');
  await expect(
    page.locator('.chat-entry').filter({ hasText: 'Atak: Ognisty miecz' }).last(),
  ).toBeVisible();
  await dismissEffects(page);
  await page.reload();
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await page.getByLabel('Wybierz postać').selectOption('borin');
  await expect(page.getByRole('button', { name: 'Test Inteligencja', exact: true })).toContainText(
    '+4',
  );
  await expect(page.getByTestId('slots-borin-2')).toHaveText('1/2');
  expect(errors).toEqual([]);
  await context.close();
});

test('mobile sheet fits the screen and creates a character with a matching token', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await page.getByLabel('Więcej opcji karty', { exact: true }).click();
  await page.getByRole('button', { name: 'Pusta karta', exact: true }).click();
  await page.getByLabel('Imię nowej postaci').fill('Neris');
  await page.getByRole('button', { name: 'Utwórz kartę i token', exact: true }).click();
  await page.getByLabel('Klasa', { exact: true }).fill('Ranger');
  await page.getByRole('button', { name: 'Zapisz kartę', exact: true }).click();
  await expect(
    page.getByTestId('character-workspace').getByRole('heading', { name: 'Neris', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'artifacts/karta-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('.token-row').filter({ hasText: 'Neris' })).toBeVisible();
  await expect(page.locator('.map-canvas canvas')).toBeVisible();
});
