import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import type { Snapshot } from '../../src/shared/model';

test('advancement requires ASI without spell guidance, keeps subclass and offers direct recovery', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io('http://127.0.0.1:3211', {
    auth: { credential: local.credential },
    transports: ['websocket'],
  });
  const call = async (event: string, input: object = {}) => {
    const ack = await socket
      .timeout(10000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data;
  };
  try {
    const id = await call('character:manage', {
      kind: 'build',
      name: 'Test awansu',
      plan: {
        raceId: 'human',
        subraceId: 'standard',
        classes: [{ classId: 'wizard', level: 3, subclassId: 'abjuration' }],
      },
      abilities: { str: 10, dex: 14, con: 14, int: 16, wis: 12, cha: 8 },
    });
    await page.goto('/');
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Menedżer postaci', exact: true }).click();
    await page
      .locator('.manager-cards article')
      .filter({ has: page.getByRole('heading', { name: 'Test awansu', exact: true }) })
      .getByRole('button', { name: 'Awans / multiclass', exact: true })
      .click();
    const b = page.getByRole('dialog', { name: 'Awans postaci', exact: true });
    await expect(b.getByLabel('Podklasa 1', { exact: true })).toBeDisabled();
    await expect(b.getByLabel('Podklasa 1', { exact: true })).toHaveValue('abjuration');
    await b.getByRole('button', { name: /Wybory i cechy/ }).click();
    await expect(b.getByLabel('Prowadź przez zaklęcia, ASI i expertise')).not.toBeChecked();
    await expect(b.getByLabel('Brakujące wybory')).toContainText('wybierz +2');
    await b.getByRole('button', { name: /Podsumowanie/ }).click();
    await expect(b.getByRole('button', { name: 'Zatwierdź awans', exact: true })).toBeDisabled();
    await b.getByRole('button', { name: /Wybory i cechy/ }).click();
    await b.getByLabel('Rodzaj ASI wizard 4', { exact: true }).selectOption('feat');
    await b.getByLabel('Feat wizard 4', { exact: true }).selectOption('polearm-master');
    await expect(b.locator('.feat-rule').first()).toContainText('1d4');
    await b.getByLabel('Feat wizard 4', { exact: true }).selectOption('athlete');
    await expect(b.getByLabel('Brakujące wybory')).toContainText('athlete');
    await b.getByLabel('Rodzaj ASI wizard 4', { exact: true }).selectOption('asi');
    await b.getByLabel('ASI wizard 4 1', { exact: true }).selectOption('int');
    await expect(b.getByLabel('Brakujące wybory').locator('li')).toHaveCount(0);
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/12-czytelny-awans.png' });
    await b.getByRole('button', { name: /Podsumowanie/ }).click();
    await b.getByRole('button', { name: 'Zatwierdź awans', exact: true }).click();
    await expect(b).toBeHidden();
    let s = (await call('session:sync')) as Snapshot;
    const c = structuredClone(s.characters.find((c) => c.id === id)!);
    expect(c.abilities.int).toBe(18);
    expect(c.progression!.classes[0].subclassId).toBe('abjuration');
    c.slots[0].remaining = c.slots[0].max - 1;
    await call('character:save', { character: c });
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption(id);
    await page.getByRole('button', { name: /Arcane Recovery 1\/1/ }).click();
    const recovery = page.getByRole('region', { name: 'Odzyskiwanie magii', exact: true });
    await recovery.getByLabel('Odzyskaj sloty kręgu 1').fill('1');
    await recovery.getByRole('button', { name: 'Odzyskaj zaznaczone sloty' }).click();
    await expect(recovery).toBeHidden();
    s = (await call('session:sync')) as Snapshot;
    const after = s.characters.find((c) => c.id === id)!;
    expect(after.slots[0].remaining).toBe(after.slots[0].max);
    expect(after.resources.find((r) => r.id === 'arcane-recovery')!.remaining).toBe(0);
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    const font = await page
      .locator('.character-workspace select')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(font).toBeGreaterThanOrEqual(14);
    await page.screenshot({ path: 'artifacts/12-czytelny-ekwipunek.png' });
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});
