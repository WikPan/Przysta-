import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { magicItemCatalog } from '../../src/shared/magic-item-catalog';
import { spellLibrary } from '../../src/shared/characters';
import type { Snapshot } from '../../src/shared/model';

test('magic library, attunement overview and Ring of Spell Storing are usable from inventory', async ({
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
  const call = async <T = unknown>(event: string, input: object = {}) => {
    const ack = await socket
      .timeout(5000)
      .emitWithAck(event, { requestId: randomUUID(), ...input });
    if (!ack.ok) throw Error(ack.error);
    return ack.data as T;
  };
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    let s = await call<Snapshot>('session:sync');
    if (s.combat.active) await call('combat:command', { kind: 'end', revision: s.combat.revision });
    s = await call<Snapshot>('session:sync');
    const c = structuredClone(s.characters.find((c) => c.id === 'borin')!);
    const ring = structuredClone(magicItemCatalog.find((i) => i.id === 'ring-spell-storing')!),
      wand = structuredClone(magicItemCatalog.find((i) => i.id === 'wand-magic-detection')!);
    for (const i of [ring, wand]) {
      i.equipped = true;
      i.location = 'equipment';
    }
    ring.attuned = false;
    c.inventory = [...c.inventory.filter((i) => i.id !== ring.id && i.id !== wand.id), ring, wand];
    c.spells = [
      ...c.spells.filter((s) => s.id !== 'detect-magic'),
      structuredClone(spellLibrary.find((s) => s.id === 'detect-magic')!),
    ];
    c.slots[0] = { max: 3, remaining: 3 };
    await call('character:save', { character: c });
    await page.goto('/');
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByText('Ekwipunek i dostrojenie', { exact: true }).click();
    await expect(page.locator('.party-equipment')).toContainText('Ring of Spell Storing');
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
    const storage = page.getByRole('region', { name: 'Zaklęcia: Ring of Spell Storing' });
    await storage.getByText('Zapisz zaklęcie · poza walką', { exact: true }).click();
    await storage
      .getByLabel('Zaklęcie do Ring of Spell Storing', { exact: true })
      .selectOption('detect-magic');
    await storage.getByLabel('Krąg do Ring of Spell Storing', { exact: true }).selectOption('1');
    await storage
      .getByRole('button', { name: 'Zapisz · zużyj slot i składniki', exact: true })
      .click();
    await expect(storage).toContainText('1/5 kręgów');
    const cast = storage.getByRole('button', {
      name: 'Rzuć Detect Magic z pierścienia',
      exact: true,
    });
    await expect(cast).toBeDisabled();
    const equip = page.getByRole('region', { name: 'Założone wyposażenie' });
    await equip.getByRole('checkbox', { name: /Ring of Spell Storing/ }).click();
    await expect(equip.getByRole('checkbox', { name: /Ring of Spell Storing/ })).toBeChecked();
    await expect(cast).toBeEnabled();
    await cast.click();
    const composer = page.locator('.cast-composer');
    await expect(composer.getByLabel('Krąg rzucenia w walce')).toBeDisabled();
    await composer.getByRole('button', { name: /Potwierdź zaklęcie/ }).click();
    await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Miejsca ekwipunku' })
      .getByRole('button', { name: 'Wyposażenie', exact: true })
      .click();
    await expect(storage).toContainText('0/5 kręgów');
    const after = await call<Snapshot>('session:sync');
    const actor = after.characters.find((ch) => ch.id === 'borin')!;
    expect(actor.slots[0].remaining).toBe(2);
    expect(actor.concentration).toBe('Detect Magic');
    const wandRow = page
      .locator('.inventory-item')
      .filter({ has: page.getByText('Wand of Magic Detection', { exact: true }) });
    await wandRow.getByRole('button', { name: 'Rzuć z przedmiotu', exact: true }).click();
    await page
      .locator('.cast-composer')
      .getByRole('button', { name: /Potwierdź zaklęcie/ })
      .click();
    await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Miejsca ekwipunku' })
      .getByRole('button', { name: 'Wyposażenie', exact: true })
      .click();
    await expect(wandRow).toContainText('2/3 ładunków');
    expect(errors).toEqual([]);
  } finally {
    socket.disconnect();
  }
});
