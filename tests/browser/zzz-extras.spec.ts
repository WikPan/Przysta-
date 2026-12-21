import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
async function outsideCombat(page: Page) {
  const finish = page.getByRole('button', { name: 'Zakończ walkę', exact: true });
  if (await finish.count()) {
    await finish.click();
    await expect(finish).toHaveCount(0);
  }
}
async function sheet(page: Page) {
  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  await page.getByLabel('Wybierz postać').selectOption('borin');
}
async function tab(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name, exact: true })
    .click();
}
async function preview(page: Page) {
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
  const guest = await popup;
  await ready(guest);
  return guest;
}
async function confirmSelf(page: Page) {
  const composer = page.getByRole('region', { name: 'Wybór celów działania' });
  await composer.getByRole('checkbox', { name: /Borin/ }).check();
  await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(composer).toHaveCount(0);
}

test('compact interface rolls arbitrary dice and reveals every individual result', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  expect((await page.locator('.topbar').boundingBox())!.height).toBeLessThanOrEqual(55);
  expect((await page.locator('.scene-header').boundingBox())!.height).toBeLessThanOrEqual(50);
  await page.getByRole('button', { name: 'Kości i rzuty', exact: true }).click();
  await page.getByLabel('Formuła rzutu').fill('3d6 + 2');
  await page.locator('.dice-console').getByRole('button', { name: 'Rzuć', exact: true }).click();
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  const roll = page.locator('.chat-entry').filter({ hasText: 'Rzut 3d6+2' }).last();
  await expect(roll).toBeVisible();
  await roll.getByRole('button', { name: 'Szczegóły rzutu: Rzut 3d6+2', exact: true }).hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip.locator('.dice-chip')).toHaveCount(3);
  const dice = (await tooltip.locator('.dice-chip').allTextContents()).map(Number);
  expect(dice.every((d) => d >= 1 && d <= 6)).toBe(true);
  expect(Number(await roll.locator('.roll-value').innerText())).toBe(
    dice.reduce((a, b) => a + b, 2),
  );
  await page.mouse.move(0, 0);
  await page.getByRole('button', { name: 'Rzuć 1d100', exact: true }).click();
  const hundred = page.locator('.chat-entry').filter({ hasText: 'Rzut 1d100' }).last();
  const value = Number(await hundred.locator('.roll-value').innerText());
  expect(value).toBeGreaterThanOrEqual(1);
  expect(value).toBeLessThanOrEqual(100);
});

test('player preview and detached character window preserve permissions and synchronize named bonuses and proficiencies', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  const guest = await preview(page);
  guest.on('pageerror', (e) => errors.push(e.message));
  await expect(guest.getByRole('button', { name: 'Zaproś graczy' })).toHaveCount(0);
  await sheet(guest);
  await expect(guest.getByLabel('Wybierz postać').locator('option')).toHaveCount(1);
  const baseline = Number(await guest.locator('.defense-card>strong').innerText());
  const opened = guest.waitForEvent('popup');
  await guest.getByRole('button', { name: 'Oddziel okno ↗', exact: true }).click();
  const popup = await opened;
  popup.on('pageerror', (e) => errors.push(e.message));
  await popup.setViewportSize({ width: 1060, height: 860 });
  await expect(popup.getByTestId('character-workspace')).toBeVisible();
  await expect(popup.getByLabel('Wybierz postać').locator('option')).toHaveCount(1);
  await expect(popup.locator('.topbar')).toHaveCount(0);
  await popup.getByRole('button', { name: 'Modyfikuj bonusy KP', exact: true }).click();
  const editor = popup.locator('.armor-bonus-popover');
  await editor.getByRole('button', { name: 'Dodaj bonus', exact: true }).click();
  await editor.getByLabel('Nazwa bonusu 1', { exact: true }).fill('Kamienna skóra');
  await editor.getByLabel('Wartość bonusu 1', { exact: true }).fill('3');
  await editor.getByLabel('Opis bonusu 1', { exact: true }).fill('Mikstura — premia zewnętrzna');
  await editor.getByRole('button', { name: 'Zapisz bonusy KP', exact: true }).click();
  await expect(guest.locator('.defense-card>strong')).toHaveText(String(baseline + 3));
  await guest.getByRole('button', { name: 'Skąd wynika klasa pancerza?', exact: true }).hover();
  await expect(guest.getByRole('tooltip')).toContainText('Kamienna skóra');
  await guest.mouse.move(0, 0);
  await popup.getByRole('button', { name: 'Edytuj cechy', exact: true }).click();
  await popup.getByLabel('Języki postaci', { exact: true }).fill('Common, Dwarvish, Elvish');
  await popup.getByLabel('Biegłości pancerzy', { exact: true }).fill('Lekki, Średni, Ciężki');
  await popup.getByRole('button', { name: 'Zapisz cechy i bonusy', exact: true }).click();
  await expect(guest.locator('.trait-summary')).toContainText('Elvish');
  await expect(guest.locator('.trait-summary')).toContainText('Ciężki');
  await sheet(page);
  await expect(page.locator('.defense-card>strong')).toHaveText(String(baseline + 3));
  await guest.locator('.sheet-scroll').evaluate((el) => el.scrollTo({ top: 0 }));
  await popup.locator('.sheet-scroll').evaluate((el) => el.scrollTo({ top: 0 }));
  await mkdir('artifacts', { recursive: true });
  await guest.screenshot({ path: 'artifacts/gracz-karta-kompakt.png' });
  await popup.screenshot({ path: 'artifacts/karta-drugi-monitor.png' });
  expect(errors).toEqual([]);
  await popup.close();
  await guest.close();
});

test('component pouch, ritual preparation and consumed spell materials stay synchronized', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.goto('/');
  await ready(page);
  await outsideCombat(page);
  const guest = await preview(page);
  await sheet(guest);
  await guest.getByRole('button', { name: 'Edytuj kartę', exact: true }).click();
  await guest.getByLabel('Maksimum slotów 3', { exact: true }).fill('1');
  await guest.getByLabel('Pozostałe sloty 3', { exact: true }).fill('1');
  await guest.getByRole('button', { name: 'Zapisz kartę', exact: true }).click();
  const firstSlots = await guest.getByTestId('slots-borin-1').innerText();
  await tab(guest, 'Ekwipunek');
  await guest
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Component pouch', exact: true })
    .click();
  const add = async (name: string, kind: string, quantity: number, value: number) => {
    await guest.getByRole('button', { name: 'Dodaj przedmiot', exact: true }).click();
    await guest.getByLabel('Nazwa przedmiotu', { exact: true }).fill(name);
    await guest.getByLabel('Liczba sztuk przedmiotu', { exact: true }).fill(String(quantity));
    await guest.getByLabel('Wartość jednostki w gp', { exact: true }).fill(String(value));
    await guest.getByLabel('Rodzaj składnika', { exact: true }).selectOption(kind);
    await guest.getByRole('button', { name: 'Zapisz przedmiot', exact: true }).click();
  };
  await add('Perła', 'pearl', 2, 100);
  await add('Diamenty do Revivify', 'revivify-diamond', 1, 300);
  await tab(guest, 'Spellbook');
  await guest
    .getByRole('navigation', { name: 'Filtry księgi zaklęć' })
    .getByRole('button', { name: 'Rytuały', exact: true })
    .click();
  const identify = guest.getByTestId('spell-identify');
  // Preparation is controlled by the authoritative snapshot, so wait for the save broadcast.
  await identify.getByLabel('Dostępne / przygotowane', { exact: true }).click();
  await expect(identify.getByLabel('Dostępne / przygotowane', { exact: true })).not.toBeChecked();
  await expect(identify.getByRole('button', { name: 'Rzuć Identify', exact: true })).toBeDisabled();
  await identify.getByRole('button', { name: 'Rytuał · +10 min · bez slotu', exact: true }).click();
  await expect(
    guest.getByRole('checkbox', { name: 'Rzuć jako rytuał', exact: true }),
  ).toBeChecked();
  await confirmSelf(guest);
  await sheet(guest);
  await expect(guest.getByTestId('slots-borin-1')).toHaveText(firstSlots);
  await tab(guest, 'Spellbook');
  const revivify = guest.getByTestId('spell-revivify');
  await expect(revivify).toContainText('Składniki: 1 użyć');
  await revivify.getByRole('button', { name: 'Rzuć Revivify', exact: true }).click();
  await confirmSelf(guest);
  await sheet(guest);
  await expect(guest.getByTestId('slots-borin-3')).toHaveText('0/1');
  await tab(guest, 'Spellbook');
  await expect(guest.getByTestId('spell-revivify')).toContainText('Brak:');
  await expect(
    guest.getByTestId('spell-revivify').getByRole('button', { name: 'Rzuć Revivify', exact: true }),
  ).toBeDisabled();
  await tab(guest, 'Ekwipunek');
  await guest
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Component pouch', exact: true })
    .click();
  await expect(
    guest.locator('.inventory-item').filter({ hasText: 'Perła' }).locator('.quantity-controls b'),
  ).toHaveText('2');
  await expect(
    guest
      .locator('.inventory-item')
      .filter({ hasText: 'Diamenty do Revivify' })
      .locator('.quantity-controls b'),
  ).toHaveText('0');
  const decisions = page.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' });
  await decisions.getByRole('button', { name: 'Pomiń', exact: true }).first().click();
  await guest.close();
});

test('player turn ribbon, automatic Fey save advantage and right-click persistent area placement work', async ({
  page,
}) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  await outsideCombat(page);
  const guest = await preview(page);
  guest.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Rozpocznij walkę', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Rzuć inicjatywę i rozpocznij', exact: true })
    .click();
  const hud = page.getByRole('region', { name: 'Panel walki' }),
    phud = guest.getByRole('region', { name: 'Panel walki' });
  for (let i = 0; i < 8; i++) {
    const before = await hud.locator('header small').textContent();
    if (before?.includes('Tura: Borin')) break;
    await hud.getByRole('button', { name: 'Następna tura', exact: true }).click();
    await expect(hud.locator('header small')).not.toHaveText(before!);
  }
  await expect(hud.locator('header')).toContainText('Tura: Borin');
  await hud.getByLabel('Jednostka w panelu walki').selectOption('borin');
  await expect(guest.getByRole('region', { name: 'Tury graczy' })).toBeVisible();
  await hud.getByLabel('Wybierz zaklęcie w walce').selectOption('charm-person');
  const composer = page.getByRole('region', { name: 'Wybór celów działania' });
  await composer.getByRole('checkbox', { name: /Lira/ }).check();
  await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  const decisions = page.getByRole('region', { name: 'Rzuty i rozstrzygnięcia' });
  await decisions
    .locator('article')
    .filter({ hasText: 'Lira · Charm Person' })
    .getByRole('button', { name: 'Rzuć save', exact: true })
    .click();
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  const save = page
    .locator('.chat-entry')
    .filter({ hasText: 'Charm Person ·' })
    .filter({ has: page.locator('.roll-card') })
    .last();
  await expect(save).toContainText('Advantage');
  await save.getByRole('button', { name: /Szczegóły rzutu/ }).hover();
  await expect(page.getByRole('tooltip')).toContainText('Fey Ancestry');
  await expect(page.getByRole('tooltip').locator('.dice-chip')).toHaveCount(2);
  await page.mouse.move(0, 0);
  await decisions.getByRole('button', { name: 'Pomiń', exact: true }).first().click();
  await hud.getByRole('button', { name: 'Akcja', exact: true }).click();
  await expect(phud.getByRole('button', { name: 'Akcja', exact: true })).toHaveClass(/available/);
  await phud.getByLabel('Wybierz zaklęcie w walce').selectOption('grease');
  const pcomposer = guest.getByRole('region', { name: 'Wybór celów działania' }),
    bounds = await guest.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw new Error('map bounds');
  const baseline = Number(await guest.getByTestId('map-canvas').getAttribute('data-area-count'));
  await guest.mouse.move(bounds.x + bounds.width * 0.64, bounds.y + bounds.height * 0.67);
  await expect(pcomposer.getByTestId('placement-coordinate')).toBeVisible();
  const before = await pcomposer.getByTestId('placement-coordinate').innerText();
  await guest.mouse.move(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.67);
  await expect(pcomposer.getByTestId('placement-coordinate')).not.toHaveText(before);
  await guest
    .getByTestId('map-canvas')
    .click({ button: 'right', position: { x: bounds.width * 0.75, y: bounds.height * 0.67 } });
  await expect(pcomposer).toHaveCount(0);
  await expect(guest.getByTestId('map-canvas')).toHaveAttribute(
    'data-area-count',
    String(baseline + 1),
  );
  await expect(guest.getByRole('region', { name: 'Trwałe obszary' })).toContainText('Grease');
  await mkdir('artifacts', { recursive: true });
  await guest.screenshot({ path: 'artifacts/gracz-walka-kompakt.png' });
  await guest.getByRole('button', { name: 'Usuń obszar Grease', exact: true }).click();
  await expect(guest.getByTestId('map-canvas')).toHaveAttribute(
    'data-area-count',
    String(baseline),
  );
  await page.getByRole('button', { name: 'Zakończ walkę', exact: true }).click();
  await expect(guest.getByRole('region', { name: 'Tury graczy' })).toHaveCount(0);
  expect(errors).toEqual([]);
  await guest.close();
});
