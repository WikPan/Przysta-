import { test, expect } from '@playwright/test';
import { buildDemo } from '../../demo/scena';
import { createApp } from '../../src/server/app';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
test('creates an equipped tagged amulet and pins a rolled potion', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'workshop-'));
  const data = await buildDemo(directory, true);
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
  try {
    await page.goto(url);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Karta postaci').first().click();
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
    await page
      .getByRole('navigation', { name: 'Sekcje postaci' })
      .getByRole('button', { name: 'Ekwipunek', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Miejsca ekwipunku' })
      .getByRole('button', { name: 'Wyposażenie', exact: true })
      .click();
    const item = (name: string) =>
      host.engine.state.characters
        .find((c) => c.id === 'borin')!
        .inventory.find((i) => i.name === name);
    await button('Dodaj przedmiot').click();
    await page.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Testowy wisior');
    const builder = page.getByLabel('Kreator efektów');
    await builder.getByText('Ogień · 1d6 raz na turę').click();
    await builder.getByText('Bez warunków · wybierz tagi').click();
    await builder
      .getByRole('group', { name: 'Atak', exact: true })
      .getByText('Wręcz', { exact: true })
      .click();
    await builder
      .getByRole('group', { name: 'Cel', exact: true })
      .getByText('Nieumarły', { exact: true })
      .click();
    await expect(builder.locator('.rule-preview')).toContainText('Nieumarły');
    await builder.screenshot({ path: 'artifacts/blocks.png' });
    await button('DC nekromancji +1').click();
    await page.getByLabel(/Wyposażony — bonusy/).check();
    await button('Zapisz przedmiot').click();
    await expect
      .poll(() => item('Testowy wisior')?.bonuses[0].requiresTags)
      .toEqual(['school-necromancy']);
    expect(item('Testowy wisior')?.hitRules?.[0]).toMatchObject({
      attackTags: ['melee'],
      targetTags: ['undead'],
      count: 1,
      sides: '6',
      type: 'fire',
      frequency: 'turn',
    });
    await button('Dodaj przedmiot').click();
    await page.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Napar');
    await page.getByLabel('Rodzaj przedmiotu', { exact: true }).last().selectOption('potion');
    await page.getByLabel('Rzut mikstury').fill('3d4+1');
    await page.getByLabel('Przypnij do szybkich akcji w walce').check();
    await button('Zapisz przedmiot').click();
    await expect.poll(() => item('Napar')?.consumable?.expression).toBe('3d4+1');
    expect(item('Napar')?.quickAccess).toBe(true);
  } finally {
    await page.close();
    await host.close();
  }
});
