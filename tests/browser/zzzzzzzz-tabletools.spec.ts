import { test, expect, type Page } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import type { Snapshot } from '../../src/shared/model';
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
test('creator groups spell circles and inventory tags can be edited without losing separators', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { socket, call } = await control(page);
  try {
    const s = await call<Snapshot>('session:sync');
    if (s.combat.active) await call('combat:command', { kind: 'end', revision: s.combat.revision });
    await page.goto('/');
    await ready(page);
    await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
    await page.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
    const b = page.getByRole('dialog', { name: 'Kreator postaci', exact: true });
    await b.getByLabel('Imię w kreatorze').fill('Podgląd High Elfa');
    await b.getByLabel('Rasa w kreatorze', { exact: true }).selectOption('elf');
    await b.getByLabel('Podrasa w kreatorze').selectOption('high');
    await b.getByRole('button', { name: /Wybory i cechy/ }).click();
    await b.getByLabel('Cantrip High Elfa').selectOption('fire-bolt');
    await expect(b.locator('.spell-choice-groups').first()).toContainText('Cantripy');
    await expect(b.locator('.spell-choice-groups').first()).toContainText('Krąg 1');
    await b.getByLabel('Krąg kreatora').selectOption('0');
    await b.getByLabel('Cantrip · Light', { exact: true }).check();
    await b.getByLabel('Krąg kreatora').selectOption('1');
    await expect(b.getByLabel('Cantrip · Light', { exact: true })).toHaveCount(0);
    await b.getByLabel('Krąg kreatora').selectOption('0');
    await expect(b.getByLabel('Cantrip · Light', { exact: true })).toBeChecked();
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/stage22-kreator.png' });
    await page.setViewportSize({ width: 820, height: 900 });
    await expect(b).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: 'artifacts/stage22-kreator-waski.png' });
    await b.getByRole('button', { name: 'Zamknij kreator', exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole('button', { name: 'Karta postaci', exact: true }).first().click();
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await page.getByRole('button', { name: 'Plecak', exact: true }).click();
    await page.getByRole('button', { name: 'Dodaj przedmiot', exact: true }).click();
    await page.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Próbny kufel');
    const tags = page.getByLabel('Tagi przedmiotu', { exact: true });
    await tags.pressSequentially('improvised, test');
    await expect(tags).toHaveValue('improvised, test');
    await page.getByRole('button', { name: 'Zapisz przedmiot', exact: true }).click();
    await page.getByLabel('Szukaj w ekwipunku', { exact: true }).fill('test');
    await expect(page.locator('.inventory-item').filter({ hasText: 'Próbny kufel' })).toContainText(
      'Rzut improwizowany',
    );
    await page.screenshot({ path: 'artifacts/stage22-ekwipunek.png' });
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});
async function control(page: Page) {
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
    autoConnect: false,
  });
  const connected = new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  socket.connect();
  await connected;
  const call = async <T = unknown>(event: string, input: object = {}) => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data as T;
  };
  return { socket, call };
}
test('DM places one or many numbered creatures, draws and shares pings with a player', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { socket, call } = await control(page);
  try {
    let s = await call<Snapshot>('session:sync');
    if (s.combat.active) await call('combat:command', { kind: 'end', revision: s.combat.revision });
    await call('scene:fog', { kind: 'clear' });
    await call('scene:annotation', { kind: 'clear' });
    await page.goto('/');
    await ready(page);
    const popup = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
    const player = await popup;
    await ready(player);
    await page.getByRole('button', { name: 'Przeciwnicy na mapę', exact: true }).click();
    const palette = page.getByRole('region', { name: 'Paleta przeciwników' });
    await palette.getByRole('button', { name: 'Wszystkie szablony', exact: true }).click();
    await palette.getByLabel('Szukaj przeciwnika na mapę').fill('Goblin');
    await palette.getByRole('button', { name: /Goblin/ }).click();
    await expect(page.locator('.placement-banner')).toBeVisible();
    const box = (await page.locator('canvas').boundingBox())!;
    const count = (await call<Snapshot>('session:sync')).scene.tokens.filter((t) =>
      /^Goblin \d+$/.test(t.name),
    ).length;
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await expect(page.locator('.placement-banner')).toBeHidden();
    await expect
      .poll(
        async () =>
          (await call<Snapshot>('session:sync')).scene.tokens.filter((t) =>
            /^Goblin \d+$/.test(t.name),
          ).length,
      )
      .toBe(count + 1);
    await palette.getByRole('button', { name: 'Wiele', exact: true }).click();
    await palette.getByRole('button', { name: /Goblin/ }).click();
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
    await expect(page.locator('.placement-banner')).toBeVisible();
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
    await expect
      .poll(
        async () =>
          (await call<Snapshot>('session:sync')).scene.tokens.filter((t) =>
            /^Goblin \d+$/.test(t.name),
          ).length,
      )
      .toBe(count + 3);
    await page.keyboard.press('Escape');
    await expect(page.locator('.placement-banner')).toBeHidden();
    await palette.getByRole('button', { name: /Goblin/ }).dragTo(page.locator('canvas'), {
      targetPosition: { x: box.width * 0.3, y: box.height * 0.7 },
    });
    await expect
      .poll(
        async () =>
          (await call<Snapshot>('session:sync')).scene.tokens.filter((t) =>
            /^Goblin \d+$/.test(t.name),
          ).length,
      )
      .toBe(count + 4);
    await palette.getByRole('button', { name: 'Zamknij paletę przeciwników', exact: true }).click();
    await page.getByRole('button', { name: 'Rysuj na mapie', exact: true }).click();
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.65);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.7, { steps: 10 });
    await page.mouse.up();
    await expect(page.locator('[data-drawing-count]')).toHaveAttribute('data-drawing-count', '1');
    await expect(player.locator('[data-drawing-count]')).toHaveAttribute('data-drawing-count', '1');
    await page.getByRole('button', { name: 'Ping na mapie', exact: true }).click();
    await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.55);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Ping na mapie', exact: true })).not.toHaveClass(
      'active',
    );
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/stage22-mapa.png' });
    await page.getByRole('button', { name: 'Rysuj na mapie', exact: true }).click();
    await page.getByRole('button', { name: 'Cofnij własny rysunek', exact: true }).click();
    await expect(player.locator('[data-drawing-count]')).toHaveAttribute('data-drawing-count', '0');
    await player.close();
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});
test('player negotiates a shop purchase and receives stock while gold is deducted', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { socket, call } = await control(page);
  try {
    let s = await call<Snapshot>('session:sync');
    if (s.combat.active) await call('combat:command', { kind: 'end', revision: s.combat.revision });
    s = await call<Snapshot>('session:sync');
    const c = structuredClone(s.characters.find((c) => c.id === 'borin')!);
    c.money.gp = 100;
    await call('character:save', { character: c });
    await page.goto('/');
    await ready(page);
    const popup = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Podgląd gracza ↗', exact: true }).click();
    const player = await popup;
    await ready(player);
    await page.getByRole('button', { name: 'Sklep przy stole', exact: true }).click();
    const shop = page.getByRole('dialog', { name: 'Sklep przy stole' });
    await shop.getByLabel('Towar do sklepu').selectOption('healing');
    await shop.getByLabel('Cena towaru', { exact: true }).fill('10');
    await shop.getByLabel('Zapas towaru', { exact: true }).fill('2');
    await shop.getByRole('button', { name: 'Dodaj ofertę', exact: true }).click();
    if (await shop.getByRole('button', { name: 'Otwórz sklep', exact: true }).count())
      await shop.getByRole('button', { name: 'Otwórz sklep', exact: true }).click();
    await player.getByRole('button', { name: 'Sklep przy stole', exact: true }).click();
    const ps = player.getByRole('dialog', { name: 'Sklep przy stole' });
    await ps.getByLabel('Postać kupująca').selectOption('borin');
    await expect(ps.getByRole('heading', { name: 'Mikstura leczenia', exact: true })).toBeVisible();
    await ps.getByLabel('Ilość zakupu Mikstura leczenia').fill('2');
    await ps.getByRole('button', { name: 'Poproś o zakup', exact: true }).click();
    await expect(shop.locator('.shop-orders')).toContainText('Mikstura leczenia × 2');
    await shop.getByRole('spinbutton', { name: /Nowa cena/ }).fill('7.13');
    await shop.getByRole('button', { name: 'Zaproponuj cenę', exact: true }).click();
    await expect(ps.locator('.shop-orders')).toContainText('Nowa cena do przyjęcia');
    await ps.getByRole('button', { name: 'Przyjmij nową cenę', exact: true }).click();
    await shop.getByRole('button', { name: 'Zatwierdź zakup', exact: true }).click();
    await expect(ps.locator('.shop-wallet')).toContainText('85.74');
    await expect(ps.locator('.shop-orders')).toContainText('Kupiono');
    await expect(shop.locator('.shop-goods')).toContainText('0 szt.');
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/stage22-sklep-dm.png' });
    await player.screenshot({ path: 'artifacts/stage22-sklep-gracz.png' });
    await ps.getByRole('button', { name: 'Zamknij sklep', exact: true }).click();
    await player.getByRole('button', { name: 'Szybkie akcje', exact: true }).click();
    const fast = player.getByRole('region', { name: 'Okno szybkich akcji' });
    await fast.getByRole('button', { name: 'Akcje i przedmioty', exact: true }).click();
    await fast.getByRole('button', { name: 'Mikstury', exact: true }).click();
    await expect(
      fast.getByRole('button', { name: 'Użyj Mikstura leczenia', exact: true }).last(),
    ).toBeVisible();
    await player.screenshot({ path: 'artifacts/stage22-szybkie-akcje.png' });
    await player.close();
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});
