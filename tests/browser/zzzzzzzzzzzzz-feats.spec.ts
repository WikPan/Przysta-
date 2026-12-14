import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
test('guided feat choices preview Resilient, Skilled and Linguist and create a hero with a real save proficiency', async ({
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
  await b.getByLabel('Imię w kreatorze').fill('Nela · Resilient');
  await b.getByLabel('Klasa kreatora 1', { exact: true }).selectOption('fighter');
  await b.getByLabel('Poziom klasy 1', { exact: true }).fill('4');
  await b.getByLabel('Podklasa 1', { exact: true }).selectOption('champion');
  await b.getByRole('button', { name: /Wybory i cechy/ }).click();
  await b.getByLabel('Background w kreatorze').selectOption('soldier');
  const bg = b
    .locator('fieldset')
    .filter({ has: page.locator('legend', { hasText: 'Umiejętności backgroundu' }) })
    .first();
  await bg.getByLabel('Atletyka', { exact: true }).uncheck();
  await bg.getByLabel('Percepcja', { exact: true }).check();
  await b.getByLabel('Draconic', { exact: true }).check();
  await b.getByLabel('Kości do gry', { exact: true }).check();
  await b.getByLabel('Rodzaj ASI fighter 4', { exact: true }).selectOption('feat');
  await b.getByLabel('Feat fighter 4', { exact: true }).selectOption('linguist');
  const langs = b
    .locator('fieldset')
    .filter({ has: page.locator('legend', { hasText: 'Linguist · dodatkowe języki' }) })
    .last();
  await expect(langs).toBeVisible();
  for (const name of ['Abyssal', 'Celestial', 'Sylvan'])
    await langs.getByLabel(name, { exact: true }).check();
  await b.getByLabel('Feat fighter 4', { exact: true }).selectOption('skilled');
  const skilled = b
    .locator('fieldset')
    .filter({ has: page.locator('legend', { hasText: 'Skilled · nowe biegłości' }) })
    .last();
  await skilled.getByLabel('Umiejętność · Wiedza tajemna', { exact: true }).check();
  await skilled.getByLabel('Umiejętność · Intuicja', { exact: true }).check();
  await skilled.getByLabel('Narzędzia · Przybory alchemika', { exact: true }).check();
  await b.getByLabel('Feat fighter 4', { exact: true }).selectOption('resilient');
  await expect(b.getByLabel('Brakujące wybory')).toContainText('Resilient: wybierz');
  await b.getByLabel('Atrybut Resilient', { exact: true }).selectOption('wis');
  await expect(b.getByLabel('Brakujące wybory').locator('li')).toHaveCount(0);
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/08-wybory-featow.png', animations: 'disabled' });
  await b.getByRole('button', { name: /Podsumowanie/ }).click();
  await b.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(b).toBeHidden();
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
  });
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    const ack = await socket.timeout(5000).emitWithAck('session:sync', { requestId: randomUUID() });
    expect(ack.ok).toBe(true);
    const c = ack.data.characters.find((c: any) => c.name === 'Nela · Resilient');
    expect(c.saveProficiencies).toContain('wis');
    expect(c.progression.choices.appliedFeatStats).toContain('resilient');
    expect(c.progression.feats).toEqual(['resilient']);
  } finally {
    socket.disconnect();
  }
  expect(errors).toEqual([]);
});
