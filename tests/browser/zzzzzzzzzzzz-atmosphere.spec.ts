import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import type { Snapshot } from '../../src/shared/model';

test('minimal dice show real faces, queue rolls and respect reduced motion and local settings', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
  });
  const call = async (event: string, input: object = {}) => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data;
  };
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    await call('dice:custom', { expression: '3d6 + 2' });
    const state: Snapshot = await call('session:sync');
    const result = state.chat.filter((e) => e.roll).at(-1)!;
    const roll = page.getByRole('status', { name: 'Wynik rzutu', exact: true });
    await expect(roll).toBeVisible();
    await expect(roll.locator('.mini-roll-total b')).toHaveText(String(result.roll!.result));
    expect(await roll.locator('.mini-die b').allTextContents()).toEqual(
      result.roll!.dice.map(String),
    );
    const bounds = await roll.boundingBox();
    expect(bounds!.width).toBeLessThanOrEqual(315);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1440);
    expect(await roll.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    await call('dice:custom', { expression: '1d100' });
    await expect(roll).toContainText('w kolejce');
    await roll.getByRole('button', { name: 'Ukryj animację rzutu' }).click();
    await expect(roll.locator('.mini-die small')).toHaveText('d100');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(
      await roll.locator('.mini-die').evaluate((el) => getComputedStyle(el).animationName),
    ).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/07-minimalny-rzut.png', animations: 'disabled' });
    await roll.getByRole('button', { name: 'Ukryj animację rzutu' }).click();
    await page.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
    await page.getByText('Kolory typów obrażeń', { exact: true }).click();
    const badges = page.locator('.damage-legend .damage-badge');
    await expect(badges).toHaveCount(13);
    const colors = await badges.evaluateAll((elements) =>
      elements.map((el) => getComputedStyle(el).color),
    );
    expect(new Set(colors).size).toBe(13);
    await page.getByText('Zakres katalogu D&D 2014', { exact: true }).click();
    await expect(page.locator('.rule-catalogue')).toContainText(
      'automatyczne: 4, częściowe: 21, ręczne: 18',
    );
    await page.getByLabel('Subtelne animacje interfejsu', { exact: true }).uncheck();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
    await page.getByLabel('Animacje rzutów', { exact: true }).uncheck();
    await call('dice:custom', { expression: '1d20' });
    await expect(roll).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});

test('connection monitor reflects a separate player without exposing invitation secrets', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Zaproś graczy', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Zbierz swoją drużynę' });
  await panel.getByLabel('Adres komputera gospodarza').fill('127.0.0.1');
  await panel.getByLabel('Nazwa nowego gracza', { exact: true }).fill('Mira · monitor');
  await panel.getByRole('button', { name: 'Dodaj gracza', exact: true }).click();
  const link = await panel.getByLabel('Zaproszenie Mira · monitor', { exact: true }).inputValue();
  await panel.getByRole('button', { name: 'Zamknij okno', exact: true }).click();
  const context = await browser.newContext();
  try {
    const guest = await context.newPage();
    await guest.goto(link);
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Monitor połączeń', exact: true }).click();
    const monitor = page.getByRole('tooltip', { name: 'Monitor połączeń', exact: true });
    const person = monitor.locator('li').filter({ hasText: 'Mira · monitor' });
    await expect(person).toHaveCount(1);
    await expect(person).toContainText('Online');
    await expect(person).toContainText(/~\d+ ms/);
    expect(await monitor.textContent()).not.toContain(new URL(link).searchParams.get('join'));
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/07-monitor-polaczen.png' });
    await guest.close();
    await expect(person).toContainText('Offline');
  } finally {
    await context.close();
  }
});
