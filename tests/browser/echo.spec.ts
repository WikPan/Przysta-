import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { applyProgression } from '../../src/shared/rule-packs';
import { progressionSchema } from '../../src/shared/progression-schema';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
for (const fog of [true, false])
  test(
    fog
      ? 'echo owner explores and loses temporary sight'
      : 'echo spawn and attack from alternate origin',
    async ({ page }) => {
      await mkdir('.test-data', { recursive: true });
      const directory = await mkdtemp(path.resolve('.test-data', 'echo-hud-'));
      const data = await buildDemo(directory, true);
      const c = data.characters.find((x) => x.id === 'ivar')!;
      c.progression = progressionSchema.parse({
        raceId: 'human',
        classes: [{ classId: 'fighter', subclassId: 'echo-knight', level: 18 }],
      });
      applyProgression(c);
      c.pinned = ['weapon:sword'];
      const a = data.scene.tokens.find((t) => t.id === c.id)!,
        b = data.scene.tokens.find((t) => t.id === 'zombie-0')!;
      data.scene.tokens = data.scene.tokens.filter((t) => t === a || t === b);
      b.x = a.x + 2 * data.scene.grid.size;
      b.y = a.y;
      c.hp = { max: 60, current: 9, temp: 0 };
      if (fog) {
        data.scene.fog = { enabled: true, revealed: [] };
        data.scene.tokens.push({
          ...b,
          id: 'hidden-guard',
          name: 'Ukryty strażnik',
          visible: false,
          y: b.y + data.scene.grid.size,
        });
      }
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
        await page.goto(
          url + '/?join=' + data.identities.find((v) => v.id === c.ownerId)!.credential,
        );
        const hud = page.getByLabel('Panel walki', { exact: true });
        await hud.getByLabel('Jednostka w panelu walki').selectOption('ivar');
        await hud.getByRole('button', { name: /Manifest Echo/ }).click();
        await hud.getByRole('button', { name: 'Użyj mocy' }).click();
        await expect
          .poll(() => host.engine.state.characters.some((v) => v.summon?.projection))
          .toBe(true);
        if (fog) {
          const zombie = page.getByTestId('token-zombie-0');
          await expect(zombie).toBeHidden();
          await hud.getByRole('button', { name: /Echo Avatar/ }).click();
          await hud.getByRole('button', { name: 'Patrz przez echo' }).click();
          await expect(zombie).toBeVisible();
          await expect(page.getByTestId('token-hidden-guard')).toHaveCount(0);
          await hud.getByRole('button', { name: 'Zakończ zwiad' }).click();
          await expect(zombie).toBeHidden();
          return;
        }
        await hud
          .getByRole('button', { name: /Długi miecz/ })
          .first()
          .click();
        const composer = page.getByRole('region', { name: 'Wybór celów działania' });
        const origin = composer.getByLabel('Pozycja ataku');
        await origin.selectOption({ label: 'Echo 1' });
        await composer.getByRole('checkbox', { name: /Zombie 1 5 stóp/ }).check();
        await composer.getByRole('button', { name: /Potwierdź atak/ }).click();
        await expect(composer).toBeHidden();
        await expect
          .poll(() => host.engine.state.combat.actors.find((a) => a.id === c.id)?.attacks)
          .toBe(2);
      } finally {
        await host.close();
      }
    },
  );

test('GM can heal an injured hero with a summoned unicorn in the combat panel', async ({
  page,
}) => {
  const { callGuests } = await import('../../src/server/wild-guests');
  const { beginTurn } = await import('../../src/server/combat-actions');
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'unicorn-hud-'));
  const s = await buildDemo(directory, true);
  const hero = s.characters.find((c) => c.id === 'ivar')!,
    dm = s.identities.find((x) => x.role === 'dm')!;
  hero.hp = { current: 1, max: 60, temp: 0 };
  const a = s.scene.tokens.find((t) => t.id === hero.id)!;
  s.scene.tokens = s.scene.tokens.filter((t) => t === a || t.id === 'zombie-0');
  combatCommand(
    s,
    dm,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: s.combat.revision,
      tokenIds: ['ivar', 'zombie-0'],
    }),
    () => 10,
  );
  callGuests(s, hero.id, 47, 1);
  const pet = s.characters.at(-1)!,
    b = s.scene.tokens.find((t) => t.id === pet.id)!;
  b.x = a.x - s.scene.grid.size;
  b.y = a.y;
  const { inventoryItemSchema } = await import('../../src/shared/character-extras');
  pet.inventory = [
    inventoryItemSchema.parse({
      name: 'Bukłak',
      id: 'waterskin',
      quantity: 1,
      location: 'backpack',
      weight: 5,
    }),
  ];
  beginTurn(s, pet.id);
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(s));
  const host = await createApp({ directory });
  try {
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url + '/?join=' + dm.credential);
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption(pet.id);
    await hud
      .getByRole('button', { name: /Oblanie wodą/ })
      .first()
      .click();
    const volumes = hud.getByRole('combobox', { name: 'Wariant', exact: true });
    await expect(volumes.locator('option[value="1"]')).toBeDisabled();
    await expect(volumes.locator('option[value="0.5"]')).toBeEnabled();
    await hud
      .getByRole('button', { name: /Leczący dotyk/ })
      .first()
      .click();
    await hud.locator('.power-targets button').filter({ hasText: hero.name }).click();
    await hud.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.characters.find((v) => v.id === hero.id)?.hp.current)
      .toBeGreaterThan(1);
    expect(
      host.engine.state.characters
        .find((v) => v.id === pet.id)
        ?.resources.find((r) => r.id === 'purifyTouch')?.remaining,
    ).toBe(2);
    const next = hud.getByRole('button', { name: 'Następna tura', exact: true }).first();
    await next.click();
    await expect.poll(() => host.engine.state.combat.currentId).not.toBe(pet.id);
    await next.click();
    await expect.poll(() => host.engine.state.combat.legendaryPause).toBe(true);
    await hud.getByRole('combobox', { name: 'Wariant', exact: true }).selectOption('shield');
    await hud.locator('.power-targets button').filter({ hasText: pet.name }).click();
    await hud.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.combat.effects.some((e) => e.tags.includes('shimmer')))
      .toBe(true);
    await expect.poll(() => host.engine.state.combat.legendaryPause).toBeFalsy();
    await hud.getByText('Teren i pogoda', { exact: true }).click();
    await hud.getByLabel('Prognoza na 24 godziny').selectOption('mgła');
    await expect.poll(() => host.engine.state.combat.weather).toBe('mgła');
    await hud.getByRole('button', { name: 'Zastosuj prognozę' }).click();
    await expect.poll(() => host.engine.state.combat.currentWeather).toBe('mgła');
    await hud.getByRole('button', { name: '+ Woda', exact: true }).click();
    await expect
      .poll(() => host.engine.state.combat.zones.some((z) => z.spellId === 'terrain-water'))
      .toBe(true);
    await hud.getByRole('button', { name: /Usuń · Woda/ }).click();
    await expect
      .poll(() => host.engine.state.combat.zones.some((z) => z.spellId === 'terrain-water'))
      .toBe(false);
    await next.click();
    await hud.getByRole('button', { name: 'Pomiń pozostałe akcje legendarne' }).first().click();
    await expect.poll(() => host.engine.state.combat.currentId).toBe(pet.id);
    await hud.getByLabel('Jednostka w panelu walki').selectOption(pet.id);
    await hud
      .getByRole('button', { name: /Magia leśna/ })
      .first()
      .click();
    const variant = hud.getByRole('combobox', { name: 'Wariant', exact: true });
    await variant.selectOption('peace');
    const protect = hud.locator('.power-targets button').filter({ hasText: hero.name });
    await protect.click();
    await expect(protect).toHaveAttribute('aria-pressed', 'true');
    await variant.selectOption('roots');
    await hud.getByRole('button', { name: 'Użyj mocy' }).click();
    await expect
      .poll(() => host.engine.state.combat.concentrations.find((e) => e.actorId === pet.id)?.area)
      .toMatchObject({ shape: 'cube', sizeFeet: 20 });
  } finally {
    await host.close();
  }
});
