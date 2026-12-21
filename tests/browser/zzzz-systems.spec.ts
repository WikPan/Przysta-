import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
async function sheet(page: Page, id?: string) {
  await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
  if (id) await page.getByLabel('Wybierz postać', { exact: true }).selectOption(id);
}
async function section(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Sekcje postaci' })
    .getByRole('button', { name, exact: true })
    .click();
}
async function skipEffects(page: Page) {
  const buttons = page
    .getByRole('region', { name: 'Rzuty i rozstrzygnięcia' })
    .getByRole('button', { name: 'Pomiń', exact: true });
  for (let i = 0; i < 30; i++) {
    const count = await buttons.count();
    if (!count) break;
    await buttons.first().click();
    await expect(buttons).toHaveCount(count - 1);
  }
}
async function createHero(
  page: Page,
  name: string,
  classId: string,
  level: number,
  subclass: string,
  owner: string,
  lucky = false,
) {
  await sheet(page);
  await page.getByRole('button', { name: 'Nowa postać', exact: true }).click();
  const builder = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await builder.getByLabel('Imię w kreatorze').fill(name);
  await builder.getByLabel('Właściciel w kreatorze').selectOption(owner);
  await builder.getByLabel('Podrasa w kreatorze').selectOption('standard');
  await builder.getByLabel('Klasa kreatora 1', { exact: true }).selectOption(classId);
  await builder.getByLabel('Poziom klasy 1', { exact: true }).fill(String(level));
  await builder.getByLabel('Podklasa 1', { exact: true }).selectOption(subclass);
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder.getByLabel('Kreator Charyzma', { exact: true }).fill('14');
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder.getByLabel('Prowadź przez zaklęcia, ASI i expertise').uncheck();
  if (classId === 'warlock') {
    await builder.getByLabel('Agonizing Blast', { exact: true }).check();
    await builder.getByLabel('Repelling Blast', { exact: true }).check();
  }
  if (classId === 'fighter') {
    await builder.getByLabel('Disarming Attack', { exact: true }).check();
    await builder.getByLabel('Precision Attack', { exact: true }).check();
    await builder.getByLabel('Trip Attack', { exact: true }).check();
  }
  if (lucky) {
    await builder.getByLabel('Rodzaj ASI fighter 4', { exact: true }).selectOption('feat');
    await builder.getByLabel('Feat fighter 4', { exact: true }).selectOption('lucky');
  }
  await builder.getByRole('button', { name: 'Dalej', exact: true }).click();
  await builder.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(builder).toHaveCount(0);
  await expect(
    page.getByTestId('character-workspace').getByRole('heading', { name, exact: true }),
  ).toBeVisible();
  return page.getByLabel('Wybierz postać', { exact: true }).inputValue();
}
test('neutral themes persist and the left dice drawer detaches into a synchronized window', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite');
  await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  await page.getByRole('button', { name: 'Czerń', exact: true }).click();
  await page.reload();
  await ready(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');
  await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  await page.getByRole('button', { name: 'Grafit', exact: true }).click();
  await page.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  await page.getByRole('button', { name: 'Kości i rzuty', exact: true }).click();
  const open = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Kości w osobnym oknie', exact: true }).click();
  const dice = await open;
  await expect(dice.getByLabel('Formuła rzutu')).toBeVisible();
  await dice.getByLabel('Formuła rzutu').fill('3d6+7');
  await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
  await dice.locator('.dice-expression').getByRole('button', { name: 'Rzuć', exact: true }).click();
  await expect(page.locator('.chat-entry').filter({ hasText: 'Rzut 3d6+7' }).last()).toBeVisible();
  await dice.close();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/neutralny-stol-kosci.png' });
});
test('character builder, player-owned summons, pact rests and charged items work through the interface', async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page);
  const id = await createHero(page, 'Vela', 'warlock', 3, 'fiend', 'borin');
  await expect(page.locator('.pact-resource')).toContainText('2/2');
  const summons = page.getByRole('region', { name: 'Summony: Vela', exact: true });
  await summons.getByRole('button', { name: 'Przywołaj', exact: true }).click();
  await summons.getByLabel('Nazwa summona').fill('Szept Veli');
  await summons.getByRole('button', { name: 'Dodaj summona na mapę', exact: true }).click();
  await expect(summons).toContainText('Szept Veli');
  const open = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
  const guest = await open;
  await ready(guest);
  await sheet(guest, id);
  await expect(guest.getByLabel('Wybierz postać').locator('option')).toHaveText([
    'Borin · Wizard',
    'Vela · Warlock 3',
    'Szept Veli · Summon',
  ]);
  await section(page, 'Spellbook');
  await page
    .getByTestId('character-workspace')
    .getByRole('button', { name: 'Biblioteka', exact: true })
    .click();
  await page.locator('.spell-library').getByRole('button').filter({ hasText: 'Sleep' }).click();
  await page
    .getByTestId('spell-sleep')
    .getByRole('button', { name: 'Rzuć Sleep', exact: true })
    .click();
  const composer = page.getByRole('region', { name: 'Wybór celów działania' });
  await expect(composer.getByLabel('Źródło slotu')).toHaveValue('pact');
  await page.getByTestId(`token-${id}`).click();
  const bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw Error('map bounds');
  await page
    .getByTestId('map-canvas')
    .click({ position: { x: bounds.width / 2 + 50, y: bounds.height / 2 + 50 } });
  await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(composer).toHaveCount(0);
  await skipEffects(page);
  await sheet(page, id);
  await expect(page.locator('.pact-resource')).toContainText('1/2');
  await page.getByRole('button', { name: 'Short rest', exact: true }).click();
  await page.getByRole('button', { name: 'Zakończ short rest', exact: true }).click();
  await expect(page.locator('.pact-resource')).toContainText('2/2');
  await expect(guest.locator('.pact-resource')).toContainText('2/2');
  await section(page, 'Ekwipunek');
  await page
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Wyposażenie', exact: true })
    .click();
  await page.getByRole('button', { name: 'Szablon różdżki', exact: true }).click();
  await page.getByLabel('Pozostałe ładunki', { exact: true }).fill('1');
  await page.getByLabel('Ostatni ładunek: zniszczenie na 1 z d20', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Zapisz przedmiot', exact: true }).click();
  const castItem = page.getByRole('button', { name: 'Rzuć z przedmiotu', exact: true });
  await expect(castItem).toBeDisabled();
  const attunement = page.getByRole('checkbox', { name: /Wand of Fireballs/ });
  await attunement.click();
  await expect(attunement).toBeChecked();
  await castItem.click();
  await expect(composer.getByLabel('Źródło slotu')).toHaveValue('item');
  await page.getByTestId(`token-${id}`).click();
  await page
    .getByTestId('map-canvas')
    .click({ position: { x: bounds.width / 2 + 50, y: bounds.height / 2 + 50 } });
  await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
  await expect(composer).toHaveCount(0);
  await skipEffects(page);
  await sheet(page, id);
  await page.getByRole('button', { name: 'Long rest', exact: true }).click();
  await page.getByRole('button', { name: 'Zakończ long rest', exact: true }).click();
  await section(page, 'Ekwipunek');
  await page
    .getByRole('navigation', { name: 'Miejsca ekwipunku' })
    .getByRole('button', { name: 'Wyposażenie', exact: true })
    .click();
  await expect(page.locator('.item-charges')).toContainText('0/7');
  await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  await page.getByRole('button', { name: 'Rozpocznij nowy świt', exact: true }).click();
  await expect(page.locator('.item-charges')).not.toContainText('0/7');
  await page.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/ladunki-i-odpoczynek.png' });
  expect(errors).toEqual([]);
  await guest.close();
});
test('Lucky initiative pauses combat, the DM queue follows turns and movement can return to its saved origin', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.goto('/');
  await ready(page);
  const id = await createHero(page, 'Taran', 'fighter', 4, 'battle-master', 'lira', true);
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await page.getByRole('button', { name: 'Rozpocznij walkę', exact: true }).click();
  const setup = page.getByRole('dialog');
  for (const checkbox of await setup.getByRole('checkbox').all()) {
    const text = await checkbox.locator('..').innerText();
    if (!text.includes('Taran') && !text.includes('Kobold 1')) await checkbox.uncheck();
  }
  await setup.getByRole('button', { name: 'Rzuć inicjatywę i rozpocznij', exact: true }).click();
  const decisions = page.getByRole('region', { name: 'Decyzje o rzutach' });
  await expect(decisions).toContainText('Taran');
  await decisions.getByRole('button', { name: 'Lucky · 3/3', exact: true }).click();
  await decisions.getByRole('button', { name: /Zachowaj kość 2:/ }).click();
  await decisions.getByRole('button', { name: 'Przyjmij wynik', exact: true }).click();
  await expect(decisions).toHaveCount(0);
  const hud = page.getByRole('region', { name: 'Panel walki' });
  for (let i = 0; i < 3; i++) {
    const before = await hud.locator('header small').textContent();
    if (before?.includes('Taran')) break;
    await hud.getByRole('button', { name: 'Następna tura', exact: true }).click();
    await expect(hud.locator('header small')).not.toHaveText(before!);
  }
  await expect(hud.getByLabel('Jednostka w panelu walki')).toHaveValue(id);
  await expect(
    page.getByRole('region', { name: 'Kolejka tur DM' }).locator('li').first(),
  ).toContainText('Taran');
  await page.getByTestId(`token-${id}`).click();
  const beforeX = await page.getByTestId(`token-${id}`).getAttribute('data-x'),
    bounds = await page.getByTestId('map-canvas').boundingBox();
  if (!bounds) throw Error('map bounds');
  await page.waitForTimeout(700);
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 100, bounds.y + bounds.height / 2 + 80, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(page.getByTestId(`token-${id}`)).not.toHaveAttribute('data-x', beforeX!);
  await page.reload();
  await ready(page);
  const restored = page.getByRole('region', { name: 'Panel walki' });
  await restored.getByLabel('Jednostka w panelu walki').selectOption(id);
  await restored.getByRole('button', { name: 'Cofnij ruch do początku tury', exact: true }).click();
  await expect(page.getByTestId(`token-${id}`)).toHaveAttribute('data-x', beforeX!);
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/kolejka-dm-neutralna.png' });
  await restored.getByRole('button', { name: 'Następna tura', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Kolejka tur DM' }).locator('li').last(),
  ).toContainText('Taran');
  await expect(restored.getByLabel('Jednostka w panelu walki')).toHaveValue('kobold-1');
  await page.getByRole('button', { name: 'Zakończ walkę', exact: true }).click();
});
test('a player can download a self-contained character workshop and level up with the network offline', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await ready(page);
  const active = page.getByRole('button', { name: 'Zakończ walkę', exact: true });
  if (await active.count()) await active.click();
  const opened = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
  const player = await opened;
  await ready(player);
  await player.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
  const downloaded = player.waitForEvent('download');
  await player.getByRole('button', { name: 'Pobierz pracownię offline', exact: true }).click();
  const download = await downloaded;
  await mkdir('artifacts', { recursive: true });
  const filename = path.resolve('artifacts/pracownia-gracza-offline.html');
  await download.saveAs(filename);
  const context = await browser.newContext();
  await context.setOffline(true);
  const local = await context.newPage();
  const errors: string[] = [];
  local.on('pageerror', (e) => errors.push(e.message));
  await local.goto(pathToFileURL(filename).href);
  await expect(
    local.getByRole('heading', { name: 'Twoje postacie między sesjami', exact: true }),
  ).toBeVisible();
  await expect(local.locator('.local-workshop>main>aside')).not.toContainText('Kobold');
  await local
    .locator('.local-workshop>main>aside')
    .getByRole('button')
    .filter({ hasText: 'Vela' })
    .click();
  await local.getByRole('button', { name: 'Awans / multiclass', exact: true }).click();
  const builder = local.getByRole('dialog', { name: 'Awans postaci', exact: true });
  await builder.getByRole('button', { name: /Wybory i cechy/ }).click();
  await builder.getByLabel('Rodzaj ASI warlock 4', { exact: true }).selectOption('asi');
  await builder.getByLabel('ASI warlock 4 1', { exact: true }).selectOption('cha');
  await builder.getByRole('button', { name: /Podsumowanie/ }).click();
  await builder.getByRole('button', { name: 'Zatwierdź awans', exact: true }).click();
  await expect(builder).toHaveCount(0);
  await expect(local.locator('.local-card-stats')).toContainText('4');
  await local.reload();
  await expect(local.locator('.local-workshop>main>aside')).toContainText('Warlock 4');
  await local.screenshot({ path: 'artifacts/awans-gracza-offline.png' });
  await local
    .locator('.local-workshop>main>aside')
    .getByRole('button')
    .filter({ hasText: 'Vela' })
    .click();
  const exported = local.waitForEvent('download');
  await local.getByRole('button', { name: 'Eksportuj JSON', exact: true }).click();
  const cardFile = path.resolve('artifacts/vela-po-awansie.json');
  await (await exported).saveAs(cardFile);
  expect(errors).toEqual([]);
  await context.close();
  await player.getByRole('button', { name: 'Zamknij narzędzia', exact: true }).click();
  await sheet(player);
  await player
    .getByLabel('Wybierz postać', { exact: true })
    .selectOption({ label: 'Vela · Warlock 3' });
  const importedId = await player.getByLabel('Wybierz postać', { exact: true }).inputValue();
  await player.getByLabel('Więcej opcji karty', { exact: true }).click();
  await player.locator('.sheet-more input[type=file]').setInputFiles(cardFile);
  await player.getByRole('button', { name: 'Wczytaj szkic do kampanii', exact: true }).click();
  await expect(player.getByLabel('Wybierz postać').locator('option:checked')).toContainText(
    'Warlock 4',
  );
  await expect(page.getByTestId(`token-${importedId}`)).toContainText('Warlock 4');
  await player.close();
});
