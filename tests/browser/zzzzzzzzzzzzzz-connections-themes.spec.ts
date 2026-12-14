import { mkdir } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import type { Snapshot } from '../../src/shared/model';

test('themes are independent for players and persist locally while invalid invitations show help', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  const auth = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: auth.credential },
    transports: ['websocket'],
    autoConnect:false,
  });
  const context = await browser.newContext();
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
      socket.connect();
    });
    const ack = await socket.timeout(5000).emitWithAck('session:sync', {});
    const state = ack.data as Snapshot;
    const invite = state.invites!.find((p) => !p.disabled)!;
    const guest = await context.newPage();
    await guest.goto(`${new URL(page.url()).origin}/?join=${invite.credential}`);
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await guest.getByRole('button', { name: 'Wygląd i zasady', exact: true }).click();
    await guest.getByRole('button', { name: 'Las', exact: true }).click();
    await expect(guest.locator('html')).toHaveAttribute('data-theme', 'forest');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite');
    await mkdir('artifacts', { recursive: true });
    await guest.screenshot({ path: 'artifacts/09-motyw-gracza-las.png', animations: 'disabled' });
    await guest.reload();
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await expect(guest.locator('html')).toHaveAttribute('data-theme', 'forest');
    await guest.goto(`${new URL(page.url()).origin}/?join=invalid-but-long-enough-credential`);
    await expect(guest.getByRole('alert')).toContainText('Zaproszenie jest nieprawidłowe');
    await guest.screenshot({ path: 'artifacts/09-pomoc-polaczenia.png', animations: 'disabled' });
    await expect(guest.locator('.connection-help')).toContainText(
      'Każdy gracz używa własnego zaproszenia',
    );
  } finally {
    socket.disconnect();
    await context.close();
  }
});
