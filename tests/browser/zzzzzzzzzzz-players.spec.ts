import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('DM manages real invitations and a player returns with the same assigned character', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
  await page.getByRole('button', { name: 'Diagnostyka stołu' }).click();
  const diagnostics = page.getByRole('dialog', { name: 'Diagnostyka stołu' });
  await expect(diagnostics.getByRole('table')).toContainText('Wahania');
  await expect(diagnostics).toContainText('Zapis kampanii');
  await mkdir('artifacts', { recursive: true });
  await diagnostics.screenshot({ path: 'artifacts/diagnostyka-mg.png' });
  await diagnostics.getByRole('button', { name: 'Zamknij okno' }).click();
  await page.getByRole('button', { name: 'Zaproś graczy', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Zbierz swoją drużynę' });
  const vpn = panel.getByRole('checkbox', { name: 'Tylko przez VPN' });
  await vpn.click();
  await expect(vpn).toBeEnabled();
  await expect(vpn).toBeChecked();
  await expect(panel.getByLabel('Adres komputera gospodarza')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Zaproś graczy', exact: true }).click();
  await expect(vpn).toBeChecked();
  page.once('dialog', (d) => d.accept());
  await vpn.click();
  await expect(vpn).not.toBeChecked();
  await panel.getByLabel('Adres komputera gospodarza').fill('127.0.0.1');
  await panel.getByLabel('Nazwa nowego gracza', { exact: true }).fill('Wiktor');
  await panel.getByRole('button', { name: 'Dodaj gracza', exact: true }).click();
  const card = panel.getByRole('region', { name: 'Gracz Wiktor', exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByLabel('Zaproszenie Wiktor', { exact: true })).toHaveAttribute(
    'type',
    'password',
  );
  await expect(panel.locator('.network-address')).toContainText('127.0.0.1:');
  const original = await card.getByLabel('Zaproszenie Wiktor', { exact: true }).inputValue();
  const context = await browser.newContext();
  const guest = await context.newPage();
  guest.on('pageerror', (e) => errors.push(e.message));
  try {
    await guest.goto(original);
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    expect(guest.url()).not.toContain('join=');
    await expect(guest.getByRole('button', { name: 'Diagnostyka stołu' })).toHaveCount(0);
    await expect(guest.locator('.user-pill')).toContainText('Wiktor');
    await expect(guest.getByRole('button', { name: 'Zaproś graczy', exact: true })).toHaveCount(0);
    await panel.getByLabel('Właściciel Borin', { exact: true }).selectOption({ label: 'Wiktor' });
    await expect(guest.locator('.token-row').filter({ hasText: 'Borin' })).toBeVisible();
    await card.getByRole('button', { name: 'Zmień nazwę Wiktor', exact: true }).click();
    await card.getByLabel('Nowa nazwa Wiktor', { exact: true }).fill('Witek');
    await card.getByRole('button', { name: 'Zapisz nazwę', exact: true }).click();
    const renamed = panel.getByRole('region', { name: 'Gracz Witek', exact: true });
    await expect(guest.locator('.user-pill')).toContainText('Witek');
    await expect(renamed.getByLabel('Zaproszenie Witek', { exact: true })).toHaveValue(original);
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/06-zarzadzanie-graczami.png' });
    await renamed.getByRole('button', { name: 'Cofnij dostęp', exact: true }).click();
    await renamed.getByRole('button', { name: 'Potwierdź zmianę dostępu', exact: true }).click();
    await expect(guest.getByRole('alert')).toContainText('DM cofnął zaproszenie');
    await expect(guest.locator('.app-shell')).toHaveCount(0);
    await expect(renamed).toContainText('Dostęp cofnięty');
    await guest.reload();
    await expect(guest.getByRole('alert')).toContainText('Zaproszenie jest nieprawidłowe');
    await renamed.getByRole('button', { name: 'Przywróć dostęp', exact: true }).click();
    await renamed.getByRole('button', { name: 'Potwierdź zmianę dostępu', exact: true }).click();
    const updated = renamed.getByLabel('Zaproszenie Witek', { exact: true });
    await expect(updated).toBeVisible();
    const renewed = await updated.inputValue();
    expect(renewed).not.toBe(original);
    await guest.goto(original);
    await expect(guest.getByRole('alert')).toContainText('Zaproszenie jest nieprawidłowe');
    await expect(guest.locator('.app-shell')).toHaveCount(0);
    await guest.goto(renewed);
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await expect(guest.locator('.token-row').filter({ hasText: 'Borin' })).toBeVisible();
    await guest.reload();
    await expect(guest.getByTestId('connection-status')).toContainText('Stół połączony');
    await expect(guest.locator('.user-pill')).toContainText('Witek');
    await panel.getByLabel('Właściciel Borin', { exact: true }).selectOption('borin');
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
