import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { itemCatalog } from '../../src/shared/item-catalog';
import type { Snapshot } from '../../src/shared/model';
import { mkdir } from 'node:fs/promises';
test('ring concealment and telepathy consent persist through reload', async ({ page, baseURL }) => {
  const local = await (await page.request.get('/api/local-session')).json();
  const socket = io(baseURL!, {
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
  const call = async <T>(event: string, input: object = {}) => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data as T;
  };
  let original: Snapshot['characters'][number] | undefined;
  try {
    const s = await call<Snapshot>('session:sync');
    const c = structuredClone(s.characters.find((c) => c.id === 'borin')!);
    original = structuredClone(c);
    const ring = structuredClone(
      itemCatalog.find((x) => x.item.id === 'ring-mind-shielding')!.item,
    );
    ring.equipped = ring.attuned = true;
    ring.location = 'equipment';
    c.inventory = [ring];
    await call('character:save', { character: c });
    const open = async () => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
      await page.getByLabel('Wybierz postać', { exact: true }).selectOption(c.id);
      await page
        .getByRole('navigation', { name: 'Sekcje postaci' })
        .getByRole('button', { name: 'Ekwipunek', exact: true })
        .click();
      await page
        .getByRole('navigation', { name: 'Miejsca ekwipunku' })
        .getByRole('button', { name: 'Wyposażenie', exact: true })
        .click();
      await page.getByText('Osłona umysłu · pierścień', { exact: false }).click();
    };
    await open();
    await page.getByLabel('Nadawca telepatii').selectOption('lira');
    await page.getByRole('button', { name: 'Zezwól na telepatię', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Cofnij zgodę', exact: true })).toBeVisible();
    await page
      .getByRole('button', { name: 'Ukryj / pokaż pierścień · akcja', exact: true })
      .click();
    await expect(
      page.getByText('Osłona umysłu · pierścień niewidoczny', { exact: true }),
    ).toBeVisible();
    await open();
    await expect(
      page.getByText('Osłona umysłu · pierścień niewidoczny', { exact: true }),
    ).toBeVisible();
    await page.getByLabel('Nadawca telepatii').selectOption('lira');
    await expect(page.getByRole('button', { name: 'Cofnij zgodę', exact: true })).toBeVisible();
    await mkdir('artifacts', { recursive: true });
    const card = page
      .locator('.inventory-item')
      .filter({ has: page.locator('.mind-ring-controls') });
    const title = card.locator('.item-name-with-sigil');
    expect((await title.boundingBox())!.width).toBeGreaterThan(300);
    expect((await title.boundingBox())!.height).toBeLessThan(80);
    await expect.poll(() => card.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: 'artifacts/ring-mind-controls.png' });
    const latest = await call<Snapshot>('session:sync');
    const saved = latest.characters.find((t) => t.id === c.id)!.inventory[0];
    expect(saved.mindState?.allowedSenders).toContain('lira');
    expect(saved.mindState?.invisible).toBe(true);
  } finally {
    if (original) {
      const latest = await call<Snapshot>('session:sync');
      original.revision = latest.characters.find((t) => t.id === original!.id)!.revision;
      await call('character:save', { character: original });
    }
    socket.disconnect();
  }
});
