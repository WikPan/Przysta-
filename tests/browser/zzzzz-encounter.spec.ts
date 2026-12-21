import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
async function library(page: Page) {
  await page.getByRole('button', { name: 'Kompendium', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Kompendium', exact: true })).toBeVisible();
}
async function entry(page: Page, name: string) {
  await page.getByLabel('Szukaj w kompendium').fill(name);
  await page
    .locator('.library-browser>aside')
    .getByRole('button')
    .filter({ hasText: name })
    .first()
    .click();
}
async function addSpell(page: Page, name: string, target: string) {
  await entry(page, name);
  await page.getByLabel('Postać docelowa kompendium').selectOption(target);
  await page.getByRole('button', { name: 'Dodaj do karty', exact: true }).click();
}
async function sheet(page: Page, id: string, tab = 'Karta postaci') {
  await page.getByRole('button', { name: 'Karta postaci', exact: true }).first().click();
  await page.getByLabel('Wybierz postać', { exact: true }).selectOption(id);
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: tab, exact: true })
    .click();
}
async function currentHero(page: Page) {
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  const card = page
    .locator('.manager-cards>article')
    .filter({ has: page.getByRole('heading', { name: 'Aria', exact: true }) });
  await card.getByRole('button', { name: 'Karta i rozwój →', exact: true }).click();
  return page.getByLabel('Wybierz postać', { exact: true }).inputValue();
}
async function endCombat(page: Page) {
  const button = page.getByRole('button', { name: 'Zakończ walkę', exact: true });
  if (await button.count()) await button.click();
}
async function spell(page: Page, id: string, key: string) {
  await sheet(page, id, 'Spellbook');
  await page
    .getByTestId(`spell-${key}`)
    .getByRole('button', {
      name: `Rzuć ${key === 'fire-bolt' ? 'Fire Bolt' : key === 'haste' ? 'Haste' : key === 'spike-growth' ? 'Spike Growth' : 'Find Familiar'}`,
      exact: true,
    })
    .click();
  return page.getByRole('region', { name: 'Wybór celów działania' });
}
test('discoverable character manager, full SRD reference, private templates and creature builder', async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  await endCombat(page);
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const builder = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await builder.getByLabel('Imię w kreatorze').fill('Aria');
  await builder.getByLabel('Właściciel w kreatorze').selectOption('borin');
  await builder.getByLabel('Podrasa w kreatorze').selectOption('standard');
  await builder.getByLabel('Poziom klasy 1', { exact: true }).fill('5');
  await builder.getByLabel('Podklasa 1', { exact: true }).selectOption('evocation');
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder
    .getByRole('button', { name: 'Wylosuj atrybuty · 4d6, odrzuć najniższą', exact: true })
    .click();
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder.getByLabel('Background w kreatorze').selectOption('soldier');
  await builder.getByLabel('Prowadź przez zaklęcia, ASI i expertise').uncheck();
  await builder.getByLabel('Rodzaj ASI wizard 4', { exact: true }).selectOption('feat');
  await builder.getByLabel('Feat wizard 4', { exact: true }).selectOption('alert');
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(builder).toHaveCount(0);
  const id = await page.getByLabel('Wybierz postać', { exact: true }).inputValue();
  await library(page);
  // 319 SRD spells plus Hex and Thorn Whip.
  await expect(page.locator('.library-browser>aside>button')).toHaveCount(321);
  for (const name of ['Fire Bolt', 'Haste', 'Spike Growth', 'Find Familiar'])
    await addSpell(page, name, id);
  await page.getByRole('button', { name: 'Klasy i rozwój', exact: true }).click();
  await page
    .locator('.library-browser>aside')
    .getByRole('button', { name: 'Wizard', exact: true })
    .click();
  await expect(page.locator('.class-reference')).toContainText('Spellcasting');
  await page.getByRole('button', { name: 'Przedmioty', exact: true }).click();
  for (const name of ['Węgiel, kadzidło', 'Mosiężne palenisko', 'Mikstura leczenia']) {
    await entry(page, name);
    await page.getByLabel('Postać docelowa kompendium').selectOption(id);
    await page.getByRole('button', { name: 'Dodaj do karty', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Potwory', exact: true }).click();
  await page.getByRole('button', { name: 'Utwórz potwora', exact: true }).click();
  const creature = page.getByRole('dialog', { name: 'Kreator potworów', exact: true });
  await creature.getByLabel('Nazwa potwora').fill('Testowy cień');
  await creature.getByLabel('Potwór hp').fill('12');
  await creature.getByLabel('Potwór ac').fill('10');
  await creature.getByLabel('Odporności potwora').selectOption(['fire']);
  await creature.getByRole('button', { name: 'Zapisz potwora', exact: true }).click();
  await expect(creature).toHaveCount(0);
  await page.getByRole('button', { name: 'Wystaw na mapę', exact: true }).click();
  await expect(page.locator('.token-row').filter({ hasText: 'Testowy cień' })).toBeVisible();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/kompendium-potworow.png' });
  await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
  await expect(page.locator('.manager-cards')).toContainText('Aria');
  await page.screenshot({ path: 'artifacts/menedzer-postaci.png' });
  expect(errors).toEqual([]);
});
test('Find Familiar ritual, pocket token, Haste concentration and persistent Spike Growth are visible in the UI', async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  await endCombat(page);
  const id = await currentHero(page);
  await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  await page
    .getByRole('radio', {
      name: 'W aplikacji · DM wybiera Tak albo Nie przed wykonaniem',
      exact: true,
    })
    .check();
  await page.getByLabel('Automatyczne trafienie, save i obrażenia', { exact: true }).check();
  await page.getByRole('button', { name: 'Zapisz zasady kampanii', exact: true }).click();
  await page.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  const composer = await spell(page, id, 'find-familiar');
  await composer.getByLabel('Forma familiara').selectOption('owl');
  await composer.getByRole('checkbox', { name: 'Rzuć jako rytuał', exact: true }).check();
  await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(composer).toHaveCount(0);
  await sheet(page, id);
  await expect(page.getByRole('region', { name: 'Familiary', exact: true })).toContainText('Sowa');
  await page.getByRole('button', { name: 'Schowaj token', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Familiary', exact: true })).toContainText(
    'schowany',
  );
  await page.getByRole('button', { name: 'Wystaw token', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Familiary', exact: true })).toContainText(
    'na mapie',
  );
  const haste = await spell(page, id, 'haste');
  await haste.getByRole('checkbox', { name: /^Aria / }).check();
  await haste.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(haste).toHaveCount(0);
  await sheet(page, id);
  await expect(
    page.getByRole('region', { name: 'Aktywne efekty: Aria', exact: true }),
  ).toContainText('Koncentracja · Haste');
  await expect(page.locator('.condition-haste')).toContainText('+2 KP');
  await page.getByRole('button', { name: 'Zakończ koncentrację: Haste', exact: true }).click();
  await expect(page.locator('.condition-lethargy')).toBeVisible();
  await page.getByRole('button', { name: 'Usuń efekt: Osłabienie po Haste', exact: true }).click();
  const spikes = await spell(page, id, 'spike-growth');
  await page.getByTestId(`token-${id}`).click();
  const bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw Error('No map');
  await page
    .getByTestId('map-canvas')
    .click({ position: { x: bounds.width / 2 + 100, y: bounds.height / 2 + 100 } });
  await spikes.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(spikes).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Trwałe obszary' })).toContainText('Spike Growth');
  await page.screenshot({ path: 'artifacts/spike-growth-i-koncentracja.png' });
  await sheet(page, id);
  await page
    .getByRole('button', { name: 'Zakończ koncentrację: Spike Growth', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name: 'Ekwipunek', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Component pouch', exact: true })
    .click();
  await expect(page.locator('.component-missing')).toContainText('Węgiel');
  await page.screenshot({ path: 'artifacts/brakujace-komponenty.png' });
  expect(errors).toEqual([]);
});
test('fog masks enemy tokens for a real player and attack rejection precedes automatic resolution', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto('/');
  await ready(page);
  const id = await currentHero(page);
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  const open = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
  const guest = await open;
  await ready(guest);
  const enemy = page.locator('.token-row').filter({ hasText: 'Testowy cień' }),
    enemyId = (await enemy.getAttribute('data-testid'))!.replace('token-', '');
  await page.getByRole('button', { name: 'Mgła wojny', exact: true }).click();
  await page.getByRole('button', { name: 'Zakryj całą mapę', exact: true }).click();
  await expect(guest.getByTestId(`token-${enemyId}`)).toHaveCount(0);
  await page.getByLabel('Rozmiar pędzla mgły').selectOption('0');
  await enemy.click();
  const bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw Error('No map');
  await page
    .getByTestId('map-canvas')
    .click({ position: { x: bounds.width / 2, y: bounds.height / 2 } });
  await expect(guest.getByTestId(`token-${enemyId}`)).toHaveCount(1);
  await guest.screenshot({ path: 'artifacts/mgla-wojny-gracz.png' });
  await page.getByRole('button', { name: 'Odkryj całą mapę', exact: true }).click();
  await page.getByRole('button', { name: 'Zamknij mgłę wojny', exact: true }).click();
  await page.getByRole('button', { name: 'Rozpocznij walkę', exact: true }).click();
  const setup = page.getByRole('dialog');
  for (const checkbox of await setup.getByRole('checkbox').all()) {
    const text = await checkbox.locator('..').innerText();
    if (!text.trim().startsWith('Aria') && !text.trim().startsWith('Testowy cień'))
      await checkbox.uncheck();
  }
  await setup.getByRole('button', { name: 'Rzuć inicjatywę i rozpocznij', exact: true }).click();
  const hud = page.getByRole('region', { name: 'Panel walki' });
  for (let i = 0; i < 3; i++) {
    if ((await hud.getByLabel('Jednostka w panelu walki').inputValue()) === id) break;
    const before = await hud.locator('header small').textContent();
    await hud.getByRole('button', { name: 'Następna tura', exact: true }).click();
    await expect(hud.locator('header small')).not.toHaveText(before!);
  }
  await expect(hud.getByLabel('Jednostka w panelu walki')).toHaveValue(id);
  await page.getByTestId(`token-${id}`).click();
  const originX = await page.getByTestId(`token-${id}`).getAttribute('data-x'),
    map = await page.getByTestId('map-canvas').boundingBox();
  if (!map) throw Error('No map');
  await page.waitForTimeout(450);
  await page.mouse.move(map.x + map.width / 2, map.y + map.height / 2);
  await page.mouse.down();
  await page.mouse.move(map.x + map.width / 2 + 95, map.y + map.height / 2 + 60, { steps: 10 });
  await page.screenshot({ path: 'artifacts/podglad-ruchu.png' });
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.reload();
  await ready(page);
  await expect(page.getByTestId(`token-${id}`)).toHaveAttribute('data-x', originX!);
  const requestAttack = async () => {
    const targeter = await spell(guest, id, 'fire-bolt');
    await targeter.getByRole('checkbox', { name: /Testowy cień/ }).check();
    await targeter.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await expect(targeter).toHaveCount(0);
  };
  await requestAttack();
  const decisions = page.getByRole('region', { name: 'Zatwierdzanie działań' });
  await expect(decisions).toContainText('Fire Bolt');
  await expect(guest.getByRole('region', { name: 'Zatwierdzanie działań' })).toContainText(
    'pozostają dostępne',
  );
  await decisions.getByRole('button', { name: 'Odrzuć', exact: true }).click();
  await expect(decisions).toHaveCount(0);
  await requestAttack();
  await decisions.getByRole('button', { name: 'Akceptuj działanie', exact: true }).click();
  await expect(decisions).toHaveCount(0);
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await expect(page.locator('.action-outcome').last()).toHaveText(/Pudło|Rozliczono automatycznie/);
  await hud.getByLabel('Jednostka w panelu walki').selectOption(enemyId);
  if (await hud.getByRole('button', { name: 'Oznacz śmierć', exact: true }).count())
    await hud.getByRole('button', { name: 'Oznacz śmierć', exact: true }).click();
  await expect(hud).toContainText('Zmarła');
  await page.screenshot({ path: 'artifacts/automatyczne-rozliczenie-ataku.png' });
  await page.getByRole('button', { name: 'Zakończ walkę', exact: true }).click();
  await guest.close();
});
