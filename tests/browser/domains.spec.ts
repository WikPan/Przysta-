import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { applyProgression } from '../../src/shared/rule-packs';
import { progressionSchema } from '../../src/shared/progression-schema';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
test('domain HUD spends a shared pool and the forge edits a reusable burst', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'domain-hud-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((x) => x.id === 'dao')!;
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [{ classId: 'cleric', subclassId: 'life', level: 6 }],
  });
  applyProgression(c);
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
    await page.goto(url);
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption('dao');
    const box = hud.locator('.domains');
    await box.getByRole('button', { name: /Preserve Life/ }).click();
    await box.getByLabel(/Darian/).fill('21');
    await expect(box).toContainText('Pozostało 9 PŻ');
    await box.screenshot({ path: 'artifacts/domain-heal.png' });
    await box.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.hp.current)
      .toBe(30);
    await expect(box).toContainText('1/2');
    await page.goto(url + '/?view=library&kind=classes');
    await page.getByRole('button', { name: 'Kuźnia klas i podklas', exact: true }).click();
    const f = page.getByRole('dialog', { name: 'Kuźnia klas i podklas' });
    await f.getByLabel('Nazwa wzorca').fill('Latarnik');
    await f.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
    await f.locator('select').filter({ hasText: 'Radiance of the Dawn' }).selectOption('dawn');
    await f.getByLabel('Liczba kości').fill('4');
    await f.getByLabel('Zasięg w stopach').fill('45');
    await f.screenshot({ path: 'artifacts/domain-block.png' });
    await f.getByRole('button', { name: 'Dodaj do kompendium' }).click();
    await expect(f).toHaveCount(0);
    await expect
      .poll(() => host.engine.state.compendium.some((x) => x.name === 'Latarnik'))
      .toBe(true);
  } finally {
    await host.close();
  }
});
