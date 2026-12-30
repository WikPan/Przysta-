import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { applyProgression } from '../../src/shared/rule-packs';
import { progressionSchema } from '../../src/shared/progression-schema';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
test('oaths HUD toggles colossus and forge saves custom oath', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'oaths-hud-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((x) => x.id === 'dao')!;
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [
      { classId: 'ranger', subclassId: 'hunter', level: 14 },
      { classId: 'paladin', subclassId: 'vengeance', level: 6 },
    ],
  });
  applyProgression(c);
  const a = data.scene.tokens.find((t) => t.id === c.id)!,
    b = data.scene.tokens.find((t) => t.id === 'zombie-0')!;
  b.x = a.x + data.scene.grid.size;
  b.y = a.y;
  c.hp = { max: 60, current: 9, temp: 0 };
  data.settings.reviewRolls = false;
  let first = true;
  combatCommand(
    data,
    data.identities.find((x) => x.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['dao', 'zombie-0'],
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
  try {
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url + '/?join=' + data.identities.find((v) => v.id === c.ownerId)!.credential);
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption('dao');
    const box = hud.locator('.domains');
    await box.getByRole('button', { name: /Vow of Enmity/ }).click();
    await box
      .getByRole('button', { name: /Zombie/ })
      .first()
      .click();
    await box.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.combat.effects.some((e) => e.tags.includes('domain-vow')))
      .toBe(true);
    await box.getByRole('button', { name: /Colossus Slayer/ }).click();
    await box.getByRole('button', { name: 'Włącz Auto' }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.autoTraits.colossus)
      .toBe('on');
    await expect(box.getByRole('button', { name: /Colossus Slayer/ })).toHaveAttribute(
      'data-on',
      'true',
    );
    await box.screenshot({ path: 'artifacts/oaths-hud.png' });
    await box.getByRole('button', { name: /Wyłącz/ }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.autoTraits.colossus)
      .toBe('off');
    await page.goto(url + '/?join=' + data.identities.find((v) => v.role === 'dm')!.credential);
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.goto(url + '/?view=library&kind=classes');
    await page.getByRole('button', { name: 'Kuźnia klas i podklas', exact: true }).click();
    const f = page.getByRole('dialog', { name: 'Kuźnia klas i podklas' });
    await f.getByLabel('Nazwa wzorca').fill('Przysięga łowcy');
    await f.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
    await f.locator('select').filter({ hasText: 'Radiance of the Dawn' }).selectOption('colossus');
    await f.getByRole('combobox', { name: 'Kość', exact: true }).selectOption('4');

    await f.getByLabel('Liczba kości').fill('2');
    await expect(f.locator('main')).toContainText('2k4');
    await f.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
    await f.locator('select').filter({ hasText: 'Radiance of the Dawn' }).selectOption('vow');
    await f.getByLabel('Zasięg w stopach').fill('45');
    await expect(f.locator('main')).toContainText('45′');
    await f.screenshot({ path: 'artifacts/oaths-block.png' });
    await f.getByRole('button', { name: 'Dodaj do kompendium' }).click();
    await expect(f).toHaveCount(0);
    await expect
      .poll(() => host.engine.state.compendium.some((x) => x.name === 'Przysięga łowcy'))
      .toBe(true);
  } finally {
    await host.close();
  }
});
