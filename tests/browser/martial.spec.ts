import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { applyProgression } from '../../src/shared/rule-packs';
import { progressionSchema } from '../../src/shared/progression-schema';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
test('martial skills in combat and in forge', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'martial-hud-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((x) => x.id === 'dao')!;
  c.progression = progressionSchema.parse({
    raceId: 'human',
    choices: { maneuvers: ['Evasive Footwork', 'Lunging Attack', 'Riposte'] },
    designs: [
      {
        type: 'class',
        base: 'barbarian',
        name: 'Szkoła taktyki',
        die: '12',
        tags: [],
        description: '',
        speed: 30,
        branch: '',
        blocks: [
          {
            name: 'Taktyka',
            level: 3,
            effect: 'domainPower',
            key: 'superiorityDice',
            value: 60,
            cost: 'free',
            recharge: 'short',
            scale: 'fixed',
            note: '',
          },
        ],
      },
    ],
    classes: [
      { classId: 'fighter', subclassId: 'eldritch-knight', level: 14 },
      { classId: 'barbarian', subclassId: 'berserker', level: 6 },
    ],
  });
  applyProgression(c);
  const a = data.scene.tokens.find((t) => t.id === c.id)!,
    b = data.scene.tokens.find((t) => t.id === 'zombie-0')!;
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
    await expect(box.getByRole('button', { name: /Eldritch Strike/ })).toBeVisible();
    await expect(hud.getByRole('img', { name: /Manewry · k8 · 4\/4/ })).toBeVisible();
    await box.getByRole('button', { name: /Taktyka/ }).click();
    await box
      .getByRole('combobox', { name: 'Manewr', exact: true })
      .selectOption('Evasive Footwork');
    await box.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.turnUses.footwork)
      .toBeTruthy();
    await box.getByRole('button', { name: /Frenzy/ }).click();
    await box.getByRole('button', { name: 'Włącz Auto' }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.autoTraits.frenzy)
      .toBe('on');
    await expect(box.getByRole('button', { name: /Frenzy/ })).toHaveAttribute('data-on', 'true');
    await box.screenshot({ path: 'artifacts/martial-hud.png' });
    await box.getByRole('button', { name: /Wyłącz/ }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === 'dao')?.autoTraits.frenzy)
      .toBe('off');
    await page.goto(url + '/?join=' + data.identities.find((v) => v.role === 'dm')!.credential);
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.goto(url + '/?view=library&kind=classes');
    await page.getByRole('button', { name: 'Kuźnia klas i podklas', exact: true }).click();
    const f = page.getByRole('dialog', { name: 'Kuźnia klas i podklas' });
    await f.getByLabel('Nazwa wzorca').fill('Szkoła cieni');
    await f.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
    await f.locator('select').filter({ hasText: 'Radiance of the Dawn' }).selectOption('frenzy');
    await f.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
    await f
      .locator('select')
      .filter({ hasText: 'Radiance of the Dawn' })
      .selectOption('shadowStep');
    await f.getByLabel('Zasięg w stopach').fill('45');
    await expect(f.locator('main')).toContainText('45′');
    await f.screenshot({ path: 'artifacts/martial-block.png' });
    await f.getByRole('button', { name: 'Dodaj do kompendium' }).click();
    await expect(f).toHaveCount(0);
    await expect
      .poll(() => host.engine.state.compendium.some((x) => x.name === 'Szkoła cieni'))
      .toBe(true);
  } finally {
    // Disconnect the test client before the server waits for open sockets.
    await page.close();
    await host.close();
  }
});
