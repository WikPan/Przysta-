import { test, expect } from '@playwright/test';
import { buildDemo } from '../../demo/scena';
import { createApp } from '../../src/server/app';
import { writeFile, mkdtemp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { randomUUID } from 'node:crypto';
test('Lin can spend Ki and resolve fall damage in the combat panel', async ({ page }) => {
  test.setTimeout(110000);
  await mkdir('.test-data', { recursive: true });
  await mkdir('artifacts', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'arena-'));
  const data = await buildDemo(directory, true);

  const lin = data.characters.find((c) => c.id === 'lin')!;
  lin.resources.find((r) => r.id === 'lucky')!.remaining = 0;
  let first = true;
  combatCommand(
    data,
    data.identities.find((i) => i.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['lin', 'zombie-0', 'borin'],
    }),
    () => {
      if (first) {
        first = false;
        return 20;
      }
      return 1;
    },
  );
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
  try {
    await page.goto(url);
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption('lin');
    await expect(hud.locator('.ki-grid button')).toHaveCount(4);
    await expect(page.locator('.map-message')).toHaveCount(0);
    await expect(hud.locator('.resource-chips')).toContainText('5/5');
    await expect(hud.getByText('Najpierw Atak')).toBeVisible();
    await page.screenshot({ path: 'artifacts/ki.png' });
    await hud.locator('[data-sigil="ki-dodge"]').click();
    await expect
      .poll(
        () =>
          host.engine.state.characters
            .find((c) => c.id === 'lin')!
            .resources.find((r) => r.id === 'ki')!.remaining,
      )
      .toBe(4);
    await hud.locator('.special-actions > summary').click();
    await hud.getByText('Przedmiot', { exact: true }).click();
    await expect(hud.locator('.choose-special')).toContainText('Mikstura leczenia');
    await hud.getByText('← Akcje · przedmioty').click();
    await hud.locator('.drop-tools summary').click();
    await hud.locator('.drop-tools input').fill('30');
    await hud.locator('.drop-tools button').click();
    await expect
      .poll(() =>
        host.engine.state.combat.effects.some(
          (e) => e.actorId === 'lin' && e.condition === 'prone',
        ),
      )
      .toBe(true);
    await hud.locator('.special-actions > summary').click();
    await hud.locator('.battle-items button').first().click();
    await expect
      .poll(
        () =>
          host.engine.state.characters
            .find((c) => c.id === 'lin')!
            .inventory.find((i) => i.consumable)!.quantity,
      )
      .toBe(2);
    await hud.getByLabel('Jednostka w panelu walki').selectOption('borin');
    await hud.locator('.battle-items button').filter({ hasText: 'Wand of Fireballs' }).click();
    await expect(page.locator('.cast-composer')).toContainText('Fireball');
    await page.getByLabel('Anuluj działanie').click();
    await hud.locator('[data-sigil="ash-touch"]').click();
    await expect(page.locator('.cast-formula')).toContainText('DC 16');
  } finally {
    await page.close();
    await host.close();
  }
});
test('arena: DM formation, context sheet and sticky combat controls', async ({ page }) => {
  test.setTimeout(110000);
  await mkdir('.test-data', { recursive: true });
  await mkdir('artifacts', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'arena-'));
  const data = await buildDemo(directory, true);
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
  try {
    await page.goto(url);
    await expect(page.locator('.map-canvas canvas')).toBeVisible();
    await expect(page.locator('.map-message')).toHaveCount(0);
    await page.getByRole('button', { name: 'Dopasuj mapę do okna' }).click();
    const b = (await page.getByTestId('map-canvas').boundingBox())!;
    const scale = Math.min(b.width / 1536, b.height / 1024) * 0.94;
    const move = async (x: number, y: number) =>
      page.mouse.move(
        b.x + b.width / 2 + (48 * x - 768) * scale,
        b.y + b.height / 2 + (48 * y - 512) * scale,
        { steps: 5 },
      );
    async function drag(x: number, y: number, a: number, d: number) {
      await move(x, y);
      await page.mouse.down();
      await move(a, d);
      await page.mouse.up();
    }
    await drag(17, 14, 20, 16);
    await expect(page.locator('.formation-bar')).toContainText('Zaznaczono 6');
    await drag(17.5, 14.5, 19.5, 15.5);
    await expect(page.getByTestId('token-zombie-0')).toHaveAttribute('data-x', '936');
    expect(host.engine.state.scene.tokens.find((t) => t.id === 'zombie-5')!.x).toBe(1032);
    await move(10.5, 10.5);
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await expect(page.getByLabel('Wybierz postać', { exact: true })).toHaveValue('borin');
    await page.getByRole('button', { name: 'Mapa', exact: true }).click();
    await page.getByRole('button', { name: 'Rozpocznij walkę', exact: true }).click();
    const setup = page.getByRole('dialog');
    for (const cb of await setup.getByRole('checkbox').all()) {
      const text = await cb.locator('..').innerText();
      if (!/Darian|Ivar|Sora|Zombie/.test(text)) await cb.uncheck();
    }
    await setup.getByRole('button', { name: 'Rzuć inicjatywę i rozpocznij' }).click();
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption('dao');
    await expect(hud.getByLabel('Następna tura')).toBeInViewport();
    await expect(hud).toContainText('Genie’s Wrath');
    await expect(hud.locator('[data-sigil="eldritch-blast"]')).toBeVisible();
    await page.getByRole('button', { name: 'Rzuty', exact: true }).click();
    await page.screenshot({ path: 'artifacts/arena.png' });
    const pick = hud.getByLabel('Jednostka w panelu walki'),
      composer = page.locator('.cast-composer');
    await hud.locator('[data-sigil="eldritch-blast"]').click();
    const tile = (name: string) =>
      composer.locator('.target-grid label').filter({ hasText: name }).first();
    await tile('Zombie 1').getByRole('button').click();
    await tile('Zombie 2').getByRole('button').click();
    await expect(composer.locator('.beam-row').nth(1)).toContainText('Zombie 2');
    await composer.getByLabel('Usuń cel promienia 2').click();
    await tile('Zombie 1').getByRole('button').click();
    await expect(composer.locator('.beam-row').nth(1)).toContainText('Zombie 1');
    await composer.getByLabel('Repelling Blast 2').click();
    await composer.getByText('Agonizing Blast', { exact: false }).first().click();
    await expect(composer.locator('.beam-controls > button').first()).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await page.screenshot({ path: 'artifacts/beams.png' });
    await composer.getByLabel('Anuluj działanie').click();
    await pick.selectOption('sora');
    await hud.locator('.techniques [data-sigil="twinned"]').click();
    await hud.locator('.empowered [data-sigil="fire-bolt"]').click();
    await expect(composer.getByLabel('Metamagia działania')).toHaveValue('twinned');
    await tile('Zombie 1').click();
    await tile('Zombie 2').click();
    await expect(composer.getByText(/Potwierdź zaklęcie · 2/)).toBeEnabled();
    await page.screenshot({ path: 'artifacts/twin.png' });
    await composer.getByLabel('Anuluj działanie').click();
    await pick.selectOption('ivar');
    await hud.locator('.techniques [data-sigil="Trip Attack"]').click();
    await hud.locator('.empowered').first().click();
    await expect(composer.getByLabel('Manewr ataku')).toHaveValue('Trip Attack');
    await composer.getByLabel('Anuluj działanie').click();
    await hud.locator('.special-actions > summary').click();
    await expect(hud.locator('.special-actions')).toHaveJSProperty('open', true);
    await page.screenshot({ path: 'artifacts/shield.png' });
    await expect(hud.getByText(/Shield Master · powal/)).toBeVisible();
    await hud.getByText('Rzut przedmiotem', { exact: true }).click();
    await hud.getByText(/Kamień z otoczenia/).click();
    await expect(composer).toContainText('Kamień z otoczenia');
    await composer.getByLabel('Anuluj działanie').click();
    await hud.locator('.drop-tools summary').click();
    await hud.locator('.drop-tools input').fill('240');
    await expect(hud.locator('.drop-tools button')).toContainText('20d6');
    await hud.locator('.special-actions > summary').click();
    await drag(19, 15, 22, 17);
    await expect(page.locator('.formation-bar')).toContainText('Zaznaczono 6');
    await drag(19.5, 15.5, 20.5, 15.5);
    await expect(page.locator('.formation-bar')).toContainText('Plan ruchu · 6');
    for (let i = 0; i < 4 && !host.engine.state.combat.currentId?.startsWith('zombie'); i++) {
      const before = host.engine.state.combat.currentId;
      await hud.getByLabel('Następna tura').click();
      await expect.poll(() => host.engine.state.combat.currentId).not.toBe(before);
    }
    const z = host.engine.state.combat.currentId!;
    const pos = () => host.engine.state.scene.tokens.find((t) => t.id === z)!.x;
    const x = pos();
    await page
      .locator('.formation-bar')
      .getByText(/Wykonaj ruch/)
      .click();
    await expect.poll(pos).toBe(x + 48);
  } finally {
    await page.close();
    await host.close();
  }
});
