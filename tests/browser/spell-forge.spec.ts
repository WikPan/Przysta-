import { decompose, newStep } from '../../src/shared/spell-links';
import { readySpell } from '../../src/shared/spell-forge';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { randomUUID } from 'node:crypto';
import { buildDemo } from '../../demo/scena';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
test('build a frost zone in the forge and add to a character', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'frost-'));
  const data = await buildDemo(directory, true);
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  try {
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url + '/?join=' + data.identities.find((v) => v.role === 'dm')!.credential);
    await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
    await page.goto(url + '/?view=library&kind=spell');
    await page.getByRole('button', { name: 'Kuźnia czarów' }).click();
    const f = page.getByRole('dialog', { name: 'Kuźnia czarów' });
    const choose = f.getByLabel('Wzorzec czaru');
    await choose.selectOption('wind-wall');
    await f.getByRole('button', { name: 'Linia 50 stóp', exact: true }).click();
    await expect(f.getByLabel('Zatrzymuje pociski broni')).toBeChecked();
    await choose.selectOption('hideous-laughter');
    await f.getByRole('button', { name: 'Obezwładnienie', exact: true }).click();
    await expect(f.getByLabel('Obrona po obrażeniach')).toHaveValue('hurt-adv');
    await choose.selectOption('moonbeam');
    await f.getByRole('button', { name: 'Promień 5 stóp', exact: true }).click();
    await expect(f.getByLabel('Przesunięcie akcją (stopy)')).toHaveValue('60');
    await choose.selectOption('disintegrate');
    await f.getByRole('button', { name: 'Cele · 1', exact: true }).click();
    await expect(f.getByLabel('Skutek obrażeń')).toHaveValue('dust-zero');
    await choose.selectOption('finger-of-death');
    await f.getByRole('button', { name: 'Cele · 1', exact: true }).click();
    await expect(f.getByLabel('Skutek obrażeń')).toHaveValue('raise-zombie');
    await choose.selectOption('thunderwave');
    await f.getByRole('button', { name: '10 stóp', exact: true }).click();
    await expect(f.getByLabel(/Stopy ·/)).toHaveValue('10');
    await f.getByLabel('Decyzja przy rzucaniu').check();
    await choose.selectOption('thorn-whip');
    await f.getByRole('button', { name: '-10 stóp', exact: true }).click();
    await expect(f.getByLabel('Decyzja przy rzucaniu')).toBeChecked();
    await choose.selectOption('web');
    await f.getByRole('button', { name: 'Bok 20 stóp', exact: true }).click();
    await expect(f.getByLabel(/Więzy w strefie/)).toBeChecked();
    await expect(f.getByLabel(/Palna ·/)).toBeChecked();
    await expect(f.getByLabel('Podparcie strefy')).toHaveValue('auto');
    await f.getByLabel('Podparcie strefy').selectOption('surface');
    await choose.selectOption('arcane-lock');
    await f.getByRole('button', { name: 'Magiczna blokada', exact: true }).click();
    await f.getByLabel('Rodzaj mocy').selectOption('giant-insect');
    await expect(f.getByRole('button', { name: 'Owady', exact: true })).toBeVisible();
    await expect(f.getByLabel('Nazwa zaklęcia')).toHaveValue('Arcane Lock');
    await choose.selectOption('ice-storm');
    await f.getByRole('button', { name: 'Promień 20 stóp', exact: true }).click();
    await expect(f.getByLabel('Do końca tury rzucającego')).toBeChecked();
    await choose.selectOption('wall-of-thorns');
    await f.getByRole('button', { name: 'Linia 60 stóp', exact: true }).click();
    await expect(f.getByLabel('Blokuje widoczność')).toBeChecked();
    await expect(f.getByLabel('Ruch ×4')).toBeChecked();
    await choose.selectOption('eldritch-blast');
    await f.getByRole('button', { name: 'Cele · 1', exact: true }).click();
    await expect(f.getByLabel('Inwokacje Eldritch Blast')).toBeChecked();
    await f.getByLabel('Inwokacje Eldritch Blast').uncheck();
    await choose.selectOption('fire-bolt');
    await f.getByLabel('Nazwa zaklęcia').fill('Pękający szron');
    await f.getByRole('button', { name: 'Kontrola', exact: true }).click();
    await f.getByRole('button', { name: 'Śliski lód', exact: true }).click();
    await f.getByLabel('ST Akrobatyki').fill('17');
    await f.getByRole('button', { name: '+ Stan', exact: true }).click();
    await f.getByLabel('Aktywacja').selectOption('enter');
    await f.getByRole('button', { name: '+ Obrażenia', exact: true }).click();
    await f
      .getByRole('button', { name: /Połącz · fx1/ })
      .dragTo(f.getByRole('button', { name: /Połącz · fx2/ }));
    await expect(f.getByRole('combobox', { name: 'Źródło', exact: true })).toHaveValue('fx1');
    await f.getByLabel('Typ obrażeń').selectOption('cold');
    await f.getByText('Skalowanie efektu', { exact: true }).click();
    await f.getByLabel('Źródło mocy').selectOption('tier');
    await f.getByLabel('+ kości', { exact: true }).fill('2');
    await f.getByText('Warunki aktywacji', { exact: true }).click();
    await f.getByRole('button', { name: '+ Grupa' }).click();
    await f.getByLabel('Operator warunków').selectOption('OR');
    await f.getByLabel('Rodzaj warunku').selectOption('airborne');
    await f.getByLabel('NOT', { exact: true }).last().check();
    await f.screenshot({ path: 'artifacts/spell-forge.png' });
    await f.getByRole('button', { name: 'Dodaj do kompendium' }).click();
    await expect(f).toBeHidden();
    await page.getByLabel('Postać docelowa kompendium').selectOption('dao');
    await page.getByRole('button', { name: 'Dodaj do karty', exact: true }).click();
    await expect
      .poll(
        () =>
          host.engine.state.characters
            .find((v) => v.id === 'dao')
            ?.spells.find((x) => x.name === 'Pękający szron')?.effectTags,
      )
      .toEqual(['terrain-ice', 'slip-17']);
    expect(
      host.engine.state.characters
        .find((v) => v.id === 'dao')
        ?.spells.find((x) => x.name === 'Pękający szron')?.steps,
    ).toMatchObject([
      { when: 'enter', kind: 'condition' },
      {
        when: 'after',
        parent: 'fx1',
        damage: 'cold',
        scale: { mode: 'tier', dice: 2 },
        logic: { groups: [{ op: 'OR', terms: [{ field: 'airborne', not: true }] }] },
      },
    ]);
  } finally {
    await page.close();
    await host.close();
  }
});

test('two cleanse blocks keep separate selections in combat', async ({ page }) => {
  const directory = await mkdtemp(path.resolve('.test-data', 'double-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((v) => v.id === 'borin')!;
  const cure = decompose('lesser-restoration', 'double-cure');
  cure.name = 'Podwójne oczyszczenie';
  cure.steps = [
    { ...newStep('fx1', 'cleanse'), condition: 'blinded', choices: ['poisoned'] },
    { ...newStep('fx2', 'cleanse'), condition: 'deafened', choices: ['paralyzed'] },
  ];
  c.spells.push(readySpell(cure));
  c.pinned = ['spell:' + cure.id];
  let first = true;
  combatCommand(
    data,
    data.identities.find((x) => x.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['borin', 'zombie-0'],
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
    await hud.getByLabel('Jednostka w panelu walki').selectOption(c.id);
    await hud
      .getByRole('button', { name: /Podwójne oczyszczenie/ })
      .first()
      .click();
    const firstChoice = page.getByLabel('Usuń stan · fx1'),
      secondChoice = page.getByLabel('Usuń stan · fx2');
    await firstChoice.selectOption('poisoned');
    await secondChoice.selectOption('paralyzed');
    await expect(firstChoice).toHaveValue('poisoned');
    await expect(secondChoice).toHaveValue('paralyzed');
  } finally {
    await page.close();
    await host.close();
  }
});
test('move a persistent zone by clicking on the board', async ({ page }) => {
  const directory = await mkdtemp(path.resolve('.test-data', 'double-'));
  const data = await buildDemo(directory, true);
  const c = data.characters.find((v) => v.id === 'borin')!;

  data.settings.actionApproval = false;
  let first = true;
  combatCommand(
    data,
    data.identities.find((x) => x.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['borin', 'zombie-0'],
    }),
    () => {
      if (first) {
        first = false;
        return 20;
      }
      return 1;
    },
  );
  c.concentration = 'Moonbeam';
  data.combat.concentrations.push({
    id: 'circle',
    actorId: c.id,
    label: 'Moonbeam',
    targetIds: [],
    area: {
      x: data.scene.width / 2 - 48,
      y: data.scene.height / 2,
      angle: 0,
      shape: 'circle',
      sizeFeet: 5,
      widthFeet: 5,
    },
    expiresRound: 10,
    moveZoneFeet: 60,
  });
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  try {
    const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
    await page.goto(url + '/?join=' + data.identities.find((v) => v.id === c.ownerId)!.credential);
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption(c.id);
    await hud.getByRole('button', { name: /Przesuń · Moonbeam/ }).click();
    await page.locator('.map-canvas canvas').first().click();
    await expect
      .poll(() => host.engine.state.combat.actors.find((a) => a.id === c.id)?.action)
      .toBe(false);
    expect(host.engine.state.combat.concentrations[0].area?.x).not.toBe(data.scene.width / 2 - 48);
  } finally {
    await page.close();
    await host.close();
  }
});
