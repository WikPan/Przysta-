import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { inventoryItemSchema } from '../../src/shared/character-extras';
import { spellLibrary } from '../../src/shared/characters';
import type { Snapshot } from '../../src/shared/model';

test('equipment overview and class modifiers remain usable without spending resources', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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
    const weapon = c.weapons[0];
    c.inventory = [
      inventoryItemSchema.parse({
        id: weapon.id,
        name: weapon.name,
        category: 'weapon',
        slot: 'main-hand',
        equipped: true,
        location: 'equipment',
        quantity: 1,
        weight: 3,
      }),
      ...Array.from({ length: 3 }, (_, n) =>
        inventoryItemSchema.parse({
          id: `ring-${n}`,
          name: `Ring ${n}`,
          slot: 'ring-left',
          equipped: true,
          location: 'equipment',
          quantity: 1,
        }),
      ),
    ];
    c.resources.push({
      id: 'sorcery-points',
      name: 'Sorcery Points',
      remaining: 6,
      max: 6,
      recharge: 'long',
      recovery: '',
      cost: 'free',
      description: 'Metamagic',
      selections: ['Distant Spell', 'Heightened Spell', 'Extended Spell'],
      active: false,
    });
    c.spells = ['fire-bolt', 'hold-person'].map((id) =>
      structuredClone(spellLibrary.find((s) => s.id === id)!),
    );
    c.spells.forEach((s) => (s.prepared = true));
    c.slots[1] = { max: 3, remaining: 3 };
    await call('character:save', { character: c });
    await page.goto('/');
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.getByRole('button', { name: 'Otwórz kartę postaci', exact: true }).click();
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption(c.id);
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    const gear = page.getByRole('region', { name: 'Założone wyposażenie' });
    await expect(gear.getByRole('region', { name: 'Pierścienie' })).toContainText('Ring 2');
    await expect(gear.getByLabel('Obciążenie postaci')).toContainText('3.0');
    await gear.getByText('Broń przy pasie i na plecach', { exact: true }).click();
    await gear.getByLabel(`Przechowywanie: ${weapon.name}`).selectOption('belt');
    await expect(gear.getByLabel('Wyposażenie: Główna ręka')).toHaveValue('');
    await gear.getByLabel('Wyposażenie: Główna ręka').selectOption(weapon.id);
    await expect(gear.getByLabel(`Przechowywanie: ${weapon.name}`)).toHaveValue('ready');
    await page.getByRole('button', { name: 'Zdolności', exact: true }).click();
    const ribbon = page.getByLabel('Panel zdolności klasowych');
    await ribbon.getByRole('button', { name: 'Heightened Spell 3 SP', exact: true }).click();
    await expect(page.getByTestId('spell-fire-bolt')).toHaveClass(/meta-unavailable/);
    await expect(page.getByTestId('spell-hold-person')).toHaveClass(/meta-eligible/);
    await page.getByRole('button', { name: 'Zdolności', exact: true }).click();
    await page.screenshot({ path: '.test-data/equipment-ribbon-spells.png' });
    const after = await call<Snapshot>('session:sync');
    expect(
      after.characters.find((x) => x.id === c.id)!.resources.find((r) => r.id === 'sorcery-points')!
        .remaining,
    ).toBe(6);
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Miejsca ekwipunku' })
      .getByRole('button', { name: 'Na postaci', exact: true })
      .click();
    await page.screenshot({ path: '.test-data/equipment-ribbon-overview.png' });
    expect(errors).toEqual([]);
  } finally {
    if (original) {
      const state = await call<Snapshot>('session:sync');
      original.revision = state.characters.find((c) => c.id === original!.id)!.revision;
      await call('character:save', { character: original });
    }
    socket.disconnect();
  }
});
