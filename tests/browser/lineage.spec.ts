import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
import { mkdtemp, mkdir } from 'node:fs/promises';
import path from 'node:path';
test('race, class and subclass forge persist and feed the character builder', async ({ page }) => {
  test.setTimeout(120000);
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'lineage-'));
  const host = await createApp({ directory });
  try {
    await page.setViewportSize({ width: 1440, height: 940 });
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url + '/?view=library&kind=races');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia ras').click();
    const f = page.getByRole('dialog', { name: /Kuźnia/ });
    await f.getByLabel('Nazwa wzorca').fill('Płomyk');
    await f.getByLabel('Tagi po przecinku').fill('fey, żar');
    await button('Odporność').dragTo(f.locator('main'));
    await expect(f.getByLabel('Rodzaj efektu')).toHaveValue('fire');
    await button('Widzenie w ciemności').click();
    await f.getByLabel('Wartość').fill('90');
    await f.screenshot({ path: 'artifacts/lineage.png' });
    await button('Dodaj do kompendium').click();
    await expect(f).toHaveCount(0);
    await button('Klasy i rozwój').click();
    await page
      .locator('.guide-browser aside')
      .getByRole('button', { name: 'Wizard', exact: true })
      .click();
    await button('Evocation').click();
    await expect(page.locator('.class-level-table tbody tr')).toHaveCount(20);
    await expect(page.locator('.class-level-table')).toContainText('Sculpt Spells');
    await expect(page.getByText('Wpis zapisany w Twoim kompendium.', { exact: true })).toHaveCount(
      0,
    );
    await page.locator('.guide-browser').screenshot({ path: 'artifacts/guide.png' });
    for (const name of ['Strażnik', 'Wulkan']) {
      await button('Kuźnia klas i podklas').click();
      if (name === 'Wulkan') await f.getByRole('button', { name: 'Podklasa', exact: true }).click();
      await f.getByLabel('Nazwa wzorca').fill(name);
      if (name === 'Wulkan') {
        await f.getByRole('button', { name: 'Warlock', exact: true }).dragTo(f.locator('main'));
        await expect(f.locator('main')).toContainText('Warlock');
        await f.getByRole('button', { name: 'Fighter', exact: true }).click();
        await button('Inwokacja').click();
        await f
          .locator('select')
          .filter({ hasText: 'Grasp of Hadar' })
          .selectOption({ label: 'Grasp of Hadar' });
        await button('Kości przy trafieniu').click();
        await f.getByLabel('Wyzwalacz').selectOption('both');
        await f.screenshot({ path: 'artifacts/traits.png' });
      }
      await button('Pula użyć').click();
      await f.getByLabel('Wartość').fill('3');
      await button('Dodaj do kompendium').click();
      await expect(f).toHaveCount(0);
    }
    await page.goto(url + '/');
    await button('Menedżer postaci').click();
    await button('Utwórz postać').click();
    const b = page.getByRole('dialog', { name: 'Kreator postaci' });
    await b.getByLabel(/Rasa z Kuźni/).selectOption({ label: 'Płomyk' });
    await b.getByLabel('Klasa kreatora 1').selectOption('fighter');
    await b.getByLabel('Poziom klasy 1').fill('3');
    await b.getByLabel(/Klasa z Kuźni/).selectOption({ label: 'Strażnik' });
    await b.getByLabel(/Podklasa z Kuźni/).selectOption({ label: 'Wulkan' });
    await expect(b.getByLabel('Podklasa 1', { exact: true })).toHaveValue('custom');
    await expect(b.locator('.builder-preview')).toContainText('Płomyk');
  } finally {
    await host.close();
  }
});

test('combat meters for monk, warlock and fighter', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'meters-'));
  const data = await buildDemo(directory, true);
  data.settings.reviewRolls = false;
  for (const c of data.characters)
    for (const r of c.resources) if (r.id === 'lucky') r.remaining = 0;
  let first = true;
  combatCommand(
    data,
    data.identities.find((i) => i.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['dao', 'lin', 'ivar', 'zombie-0'],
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
  const game = await createApp({ directory });
  try {
    await page.goto(await game.app.listen({ host: '127.0.0.1', port: 0 }));
    const hud = page.getByLabel('Panel walki', { exact: true });
    for (const [id, meter, n] of [
      ['lin', 'ki', 5],
      ['ivar', 'superiority', 4],
      ['dao', 'pact', 2],
    ] as const) {
      await hud.getByLabel('Jednostka w panelu walki').selectOption(id);
      await expect(hud.locator('.class-meters .meter-' + meter + ' .charged')).toHaveCount(n);
      if (id === 'dao') {
        const tile = (name: string) => hud.getByRole('button', { name, exact: true });
        await tile('Grasp of Hadar').click();
        await expect(tile('Grasp of Hadar')).toHaveAttribute('aria-pressed', 'true');
        await tile('Repelling Blast').click();
        await expect(tile('Grasp of Hadar')).toHaveAttribute('aria-pressed', 'false');
        await tile('Genie’s Wrath').click();
        await expect(tile('Genie’s Wrath')).toHaveAttribute('aria-pressed', 'true');
        await page.mouse.move(1, 1);
      }
      await hud.screenshot({ path: 'artifacts/hud-' + meter + '.png' });
    }
    await hud.locator('.combat-action').filter({ hasText: 'Eldritch Blast' }).click();
    const composer = page.getByRole('region', { name: 'Wybór celów działania' });
    await expect(composer.getByRole('checkbox', { name: /Genie’s Wrath/ })).toBeChecked();
    for (const n of [1, 2])
      await expect(composer.getByLabel('Repelling Blast ' + n)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    await composer.getByLabel('Grasp of Hadar 1').click();
    await expect(composer.getByLabel('Repelling Blast 1')).toHaveAttribute('aria-pressed', 'false');
    await expect(composer.getByLabel('Repelling Blast 2')).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await game.close();
  }
});
