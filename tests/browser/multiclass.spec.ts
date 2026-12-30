import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { applyProgression } from '../../src/shared/rule-packs';
import { progressionSchema } from '../../src/shared/progression-schema';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
test('multiclass pact smite and ordinary slot selection', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'pact-hud-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((x) => x.id === 'ivar')!;
  c.progression = progressionSchema.parse({
    raceId: 'human',
    classes: [
      { classId: 'paladin', level: 5, subclassId: 'devotion' },
      { classId: 'warlock', level: 5, subclassId: 'fiend' },
    ],
  });
  applyProgression(c);
  c.pinned = ['weapon:sword'];
  const a = data.scene.tokens.find((t) => t.id === c.id)!,
    b = data.scene.tokens.find((t) => t.id === 'zombie-0')!;
  data.scene.tokens = data.scene.tokens.filter((t) => t === a || t === b);
  b.x = a.x + data.scene.grid.size;
  b.y = a.y;
  c.hp = { max: 60, current: 9, temp: 0 };
  data.settings.reviewRolls = false;
  data.settings.actionApproval = false;
  let first = true;
  combatCommand(
    data,
    data.identities.find((x) => x.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['ivar', 'zombie-0'],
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
    await hud.getByLabel('Jednostka w panelu walki').selectOption('ivar');
    await hud
      .getByRole('button', { name: /Długi miecz/ })
      .first()
      .click();
    const composer = page.getByRole('region', { name: 'Wybór celów działania' });
    const choice = composer.getByLabel(/Divine Smite po trafieniu/);
    await expect(choice).toContainText('Pakt · krąg 3 · 2/2');
    await choice.selectOption('1');
    await expect(choice).toHaveValue('1');
    await choice.selectOption('-1');
    await expect(choice).toHaveValue('-1');
    await expect(page.getByTestId('token-zombie-0')).toBeVisible();
    const zombie = composer.getByRole('checkbox', { name: /Zombie 1 5 stóp/ });
    await page.getByTestId('token-zombie-0').click();
    await page.getByTestId('map-canvas').click();
    await expect(zombie).toBeChecked();
    await zombie.uncheck();
    await zombie.check();
    await composer.getByRole('button', { name: /Potwierdź atak/ }).click();
    await expect(composer).toBeHidden();
    expect(host.engine.state.characters.find((v) => v.id === c.id)!.slots[0].remaining).toBe(4);
  } finally {
    await host.close();
  }
});
