import { itemCatalog } from '../../src/shared/item-catalog';
import { test, expect } from '@playwright/test';
import { createApp } from '../../src/server/app';
import { buildDemo } from '../../demo/scena';
import { combatCommand, combatCommandSchema } from '../../src/server/combat-actions';
import { inventoryItemSchema } from '../../src/shared/character-extras';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
test('build a two-handed enchanted sword outside a session', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'forge-'));
  const host = await createApp({ directory });
  const url = await host.app.listen({ host: '127.0.0.1', port: 0 });
  try {
    await page.setViewportSize({ width: 1420, height: 1010 });
    await page.goto(url + '/?view=library&kind=item');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia przedmiotów').click();
    const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
    await forge.getByLabel('Szukaj · Broń').fill('miecz');
    await button('Miecz dwuręczny').dragTo(forge.locator('main'));
    const die = forge.locator('aside').first().getByRole('button', { name: 'Kość', exact: true });
    await die.click();
    await die.click();
    await button('Obrażenia').dragTo(forge.locator('.wf-node').nth(1));
    await expect(forge.getByLabel('Typ obrażeń 2')).toContainText('Ogień');
    await button('+2').click();
    await button('Dostrojenie').click();
    await forge.getByLabel('Rzadkość').selectOption('legendary');
    const handle = forge.locator('[data-tile="root"] .fb-handle');
    const before = (await handle.boundingBox())!;
    await page.mouse.move(before.x + 28, before.y + 10);
    await page.mouse.down();
    await page.mouse.move(before.x + 38, before.y + 23, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await handle.boundingBox())!.y).toBeGreaterThan(before.y + 5);
    await forge.getByLabel('Wartość (gp)').fill('350');
    await forge.getByLabel('Ciężar (lb)').fill('6');
    await forge.getByLabel('Własne tagi').fill('srebro, relikwia');
    await button('Odnowienie').click();
    await forge.getByRole('button', { name: 'Zaklęcia', exact: true }).click();
    await forge.getByLabel('Krąg w kuźni').selectOption('0');
    await forge.getByLabel('Szkoła w kuźni').selectOption('evocation');
    await button('Fire Bolt').click();
    await forge.getByLabel('Nazwa broni').fill('Niszczyciel nieumarłych');
    await forge.getByLabel('DC i atak zaklęciem').selectOption('fixed');
    await forge.getByLabel('Ładunki', { exact: true }).fill('8');
    await button('Zdolności').click();
    await button('Lay on Hands').click();
    await forge
      .locator('[data-tile="power-1"] .fb-port')
      .dragTo(forge.locator('[data-tile="pool-0"] .fb-port'));
    await expect(forge.locator('.fb-box.pool')).toHaveCount(1);
    await expect(forge.locator('.fb-box.pool')).toContainText('Wspólna');
    await forge.getByLabel('Krąg w kuźni').selectOption('1');
    await button('Magic Missile').click();
    await forge.getByLabel('Ładunki', { exact: true }).fill('3');
    await forge.getByRole('combobox', { name: 'Odnowienie' }).selectOption('long');
    await forge.getByLabel('Krąg czaru przedmiotu').selectOption('4');
    await forge.getByLabel('Historia przedmiotu').fill('Wykuty w krypcie pod jesionami.');
    await forge
      .locator('aside')
      .first()
      .evaluate((e) => (e.scrollTop = 0));
    await forge.locator('.wf-overview').evaluate((e) => (e.scrollTop = 0));
    await forge.screenshot({ path: 'artifacts/forge.png' });
    await page.setViewportSize({ width: 1280, height: 760 });
    await forge.screenshot({ path: 'artifacts/forge-compact.png' });
    await expect.poll(() => forge.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await die.click();
    await button('Typ obrażeń 3').click();
    await button('Zimno').click();
    await button('Odporność').click();
    await button('Odbicie').click();
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    const entry = host.engine.state.compendium.find((e) => e.name === 'Niszczyciel nieumarłych')!;
    expect(entry.data).toMatchObject({
      grantedSpell: 'fire-bolt',
      requiresAttunement: true,
      tier: 'legendary',
      reflectPercent: 25,
      features: [{ damageResistances: ['fire'] }],
      unitValueGP: 350,
      weight: 6,
      customTags: ['srebro', 'relikwia'],
      charges: { max: 8, recharge: 'short' },
      extraPowers: [
        { key: 'lay-on-hands' },
        { key: 'magic-missile', config: { castLevel: 4 }, pool: { max: 3, recharge: 'long' } },
      ],
      weapon: {
        heavy: true,
        additionalDamage: [{ type: 'cold', count: 1 }],
        attackBonus: 2,
        damage: { type: 'slashing', bonus: 2 },
        extraDamage: { type: 'fire', bonus: 0 },
      },
    });
    expect((entry.data.extraPowers as { pool?: unknown }[])[0].pool).toBeUndefined();
    await button('Dodaj do karty').click();
    await expect
      .poll(() =>
        host.engine.state.characters.some((c) =>
          c.weapons.some(
            (w) =>
              w.name === entry.name && w.heavy && c.inventory.some((i) => i.id === w.id && i.forge),
          ),
        ),
      )
      .toBe(true);
    await button('Kuźnia przedmiotów').click();
    await button('Amunicja').click();
    await button('Strzała').click();
    await forge
      .locator('[data-tile="ammo"]')
      .getByRole('button', { name: '+2', exact: true })
      .click();
    await forge.getByLabel('Typ pocisku').selectOption('fire');
    await button('Stan po trafieniu').click();
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Jadowita strzała');
    await forge.screenshot({ path: 'artifacts/forge-arrow.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(
      host.engine.state.compendium.find((e) => e.name === 'Jadowita strzała')?.data,
    ).toMatchObject({
      ammo: { attackBonus: 2, damageType: 'fire', magical: true },
      impact: { condition: 'poisoned', ability: 'con' },
    });
    await button('Kuźnia przedmiotów').click();
    await button('Pancerze').click();
    await button('Płytowy pancerz').click();
    await button('+2').click();
    await button('Ochrona').click();
    await button('Ochrona przed krytykiem').click();
    await button('Odporność').click();
    await button('Odporność 2').click();
    await button('Zimno').click();
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Lodowa płyta');
    await forge.screenshot({ path: 'artifacts/forge-armor.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(host.engine.state.compendium.find((e) => e.name === 'Lodowa płyta')?.data).toMatchObject(
      {
        armorProfile: { base: 18 },
        bonuses: [{ target: 'ac', value: 2 }],
        features: [{ criticalProtection: true }, { damageResistances: ['cold'] }],
      },
    );
    await button('Kuźnia przedmiotów').click();
    await button('Mikstura').click();
    await button('Leczenie').click();
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Eliksir mgły');
    await forge.getByLabel('Efekt mikstury').selectOption('temp');
    await forge.getByLabel('Kości mikstury').fill('2d6+3');
    await forge.getByLabel('Sztuki').fill('2');
    await forge.screenshot({ path: 'artifacts/forge-potion.png' });
    await expect
      .poll(() => forge.locator('.fb-dose').evaluate((e) => e.scrollWidth <= e.clientWidth))
      .toBe(true);
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(host.engine.state.compendium.find((e) => e.name === 'Eliksir mgły')?.data).toMatchObject(
      { quantity: 2, consumable: { kind: 'temp', expression: '2d6+3' } },
    );
    await page.reload();
    await expect(page.getByText('Niszczyciel nieumarłych', { exact: true }).first()).toBeVisible();
  } finally {
    await page.close();
    await host.close();
  }
});
for (const healing of [false, true])
  test(
    healing
      ? 'healing touch spends chosen shared points on the wielder'
      : 'equipped weapon grants Fire Bolt and turns gray on the last charge',
    async ({ page }) => {
      await mkdir('.test-data', { recursive: true });
      const directory = await mkdtemp(path.resolve('.test-data', 'forge-battle-'));
      const data = await buildDemo(directory, true);
      const lin = data.characters.find((c) => c.id === 'lin')!;
      lin.resources.find((r) => r.id === 'lucky')!.remaining = 0;
      if (healing) lin.hp.current = lin.hp.max - 6;
      const pool = healing ? 5 : 1;
      lin.inventory.push(
        inventoryItemSchema.parse({
          name: 'Żar kuźni',
          id: 'ember',
          location: 'equipment',
          equipped: true,
          quantity: 1,
          category: 'weapon',
          grantedSpell: 'fire-bolt',
          extraPowers: [
            { key: 'lay-on-hands', dc: null, config: { restore: 1, slot: false, onKill: false } },
          ],
          charges: { max: pool, remaining: pool, recharge: 'short', recovery: '' },
          forge: { restore: 1, slot: false, onKill: false },
          chargeCasting: { baseCost: 1, upcast: false },
        }),
      );
      let first = true;
      combatCommand(
        data,
        data.identities.find((i) => i.role === 'dm')!,
        combatCommandSchema.parse({
          kind: 'start',
          requestId: randomUUID(),
          revision: data.combat.revision,
          tokenIds: ['lin', 'zombie-0'],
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
        await page.goto(await host.app.listen({ host: '127.0.0.1', port: 0 }));
        const hud = page.getByLabel('Panel walki', { exact: true });
        await hud.getByLabel('Jednostka w panelu walki').selectOption('lin');
        const actions = hud.locator('.combat-action').filter({ hasText: 'Żar kuźni' });
        const action = actions.filter({ hasText: 'Fire Bolt' }),
          heal = actions.filter({ hasText: 'Lay on Hands' });
        if (healing) {
          await heal.click();
          await page.locator('.cast-targets label').filter({ hasText: 'Lin' }).first().click();
          await page.getByLabel('Punkty leczenia').fill('3');
          await page.locator('.confirm-cast').click();
          await expect(action).toContainText('2/5');
          await expect(heal).toContainText('2/5');
          expect(host.engine.state.characters.find((c) => c.id === 'lin')?.hp.current).toBe(
            lin.hp.max - 3,
          );
          return;
        }
        await expect(heal).toContainText('1/1');
        await expect(action).toContainText('1/1');
        await action.click();
        await page.locator('.cast-targets label').filter({ hasText: 'Zombie 1' }).first().click();
        await page.locator('.confirm-cast').click();
        await expect(action).toContainText('0/1');
        await expect(action).toBeDisabled();
        await expect(heal).toBeDisabled();
        await expect(heal).toContainText('0/1');
      } finally {
        await page.close();
        await host.close();
      }
    },
  );

test('forge and activate cursed amulet with a wolf and a flying form', async ({ page }) => {
  const directory = await mkdtemp(path.resolve('.test-data', 'forge-relic-'));
  const host = await createApp({ directory });
  let crafted;
  try {
    await page.setViewportSize({ width: 1420, height: 940 });
    await page.goto(
      (await host.app.listen({ host: '127.0.0.1', port: 0 })) + '/?view=library&kind=item',
    );
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia przedmiotów').click();
    const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
    await button('Amulet').click();
    await button('Klątwa').dragTo(forge.locator('main'));
    await button('Przemiana').click();
    await button('Przywołanie').click();
    const shape = forge.locator('[data-tile="transformation"]');
    await shape.getByLabel('Forma').selectOption('bat');
    const ally = forge.locator('[data-tile="calling"]');
    await ally.getByLabel('Forma').selectOption('template:creature:skeleton');
    await expect(ally).toContainText('Szkielet · kopia');
    await ally.getByLabel('Forma').selectOption('wolf');
    await shape.getByLabel('Koszt').selectOption('bonus');
    await forge.locator('[data-tile="curse"]').getByLabel('Skutek').selectOption('attack');
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Amulet nocy');
    await forge.screenshot({ path: 'artifacts/forge-relic.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    crafted = inventoryItemSchema.parse(
      host.engine.state.compendium.find((e) => e.name === 'Amulet nocy')!.data,
    );
    expect(crafted).toMatchObject({
      transformation: { form: 'bat' },
      calling: { form: 'wolf' },
      curse: { target: 'attack' },
    });
  } finally {
    await host.close();
  }
  const scene = await mkdtemp(path.resolve('.test-data', 'forge-ritual-'));
  const data = await buildDemo(scene, true);
  const lin = data.characters.find((c) => c.id === 'lin')!;
  lin.resources.find((r) => r.id === 'lucky')!.remaining = 0;
  lin.inventory.push({ ...crafted, equipped: true, location: 'equipment' });
  let first = true;
  combatCommand(
    data,
    data.identities.find((i) => i.role === 'dm')!,
    combatCommandSchema.parse({
      kind: 'start',
      requestId: randomUUID(),
      revision: data.combat.revision,
      tokenIds: ['lin', 'zombie-0'],
    }),
    () => {
      if (first) {
        first = false;
        return 20;
      }
      return 1;
    },
  );
  await writeFile(path.join(scene, 'campaign.json'), JSON.stringify(data));
  const game = await createApp({ directory: scene });
  try {
    await page.goto(await game.app.listen({ host: '127.0.0.1', port: 0 }));
    const hud = page.getByLabel('Panel walki', { exact: true });
    await hud.getByLabel('Jednostka w panelu walki').selectOption('lin');
    await hud.getByRole('button', { name: /Przywołanie · Wilk/ }).click();
    await expect
      .poll(() => game.engine.state.characters.some((p) => p.summon?.itemSource === crafted.id))
      .toBe(true);
    await hud.getByRole('button', { name: /Przemiana · Nietoperz/ }).click();
    await expect
      .poll(() => game.engine.state.characters.find((p) => p.id === 'lin')?.wildShape?.formId)
      .toBe('bat');
    await hud.getByRole('button', { name: 'Zdejmij klątwę' }).click();
    await expect(hud.locator('.relic-curse')).toHaveCount(0);
    await page.screenshot({ path: 'artifacts/relic-combat.png' });
  } finally {
    await game.close();
  }
});

test('edit and save two concurrent bonus requirements', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'forge-bonus-'));
  const host = await createApp({ directory });
  try {
    await page.setViewportSize({ width: 1420, height: 940 });
    await page.goto(
      (await host.app.listen({ host: '127.0.0.1', port: 0 })) + '/?view=library&kind=item',
    );
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia przedmiotów').click();
    const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
    await forge.getByLabel('Wzorzec z katalogu').selectOption('bracers-defense');
    const block = forge.locator('[data-tile="effect-0"]');
    await block.getByRole('button', { name: /Bez tarczy/ }).click();
    await block.getByLabel('Dodaj warunek premii').selectOption('no-shield');
    await block.getByLabel('Wartość premii').fill('3');
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Karwasze strażnika');
    await button('Biegłość').click();
    const training = forge.locator('[data-tile="effect-1"]');
    await training.getByLabel('Zakres bloczka').selectOption('rapier');
    await training.getByLabel('Dziedzina bloczka').selectOption('saveTraining');
    await training.getByLabel('Zakres bloczka').selectOption('wis');
    await training.getByLabel('Dziedzina bloczka').selectOption('skillTraining');
    await training.getByLabel('Zakres bloczka').selectOption('stealth');
    await button('Test sytuacyjny').click();
    const check = forge.locator('[data-tile="effect-2"]');
    await check.getByLabel('Okoliczność testu').fill('Ciche kroki');
    await forge.screenshot({ path: 'artifacts/forge-training.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(
      host.engine.state.compendium.find((e) => e.name === 'Karwasze strażnika')?.data,
    ).toMatchObject({
      bonuses: [
        { target: 'ac', value: 3, requiresTags: ['unarmored', 'no-shield'] },
        { target: 'skillTraining:stealth', requiresTags: [] },
        { target: 'skillEdge:stealth', note: 'Ciche kroki' },
      ],
    });
  } finally {
    await host.close();
  }
});

test('equipped boots offer a separate silent movement roll on the sheet', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'gear-check-'));
  const data = await buildDemo(directory, true);
  const borin = data.characters.find((c) => c.id === 'borin')!;
  borin.inventory.push({
    ...itemCatalog.find((e) => e.item.id === 'boots-elvenkind')!.item,
    equipped: true,
    location: 'equipment',
  });
  await writeFile(path.join(directory, 'campaign.json'), JSON.stringify(data));
  const host = await createApp({ directory });
  try {
    await page.goto(await host.app.listen({ host: '127.0.0.1', port: 0 }));
    await page.getByRole('button', { name: 'Karta postaci', exact: true }).first().click();
    await page.getByLabel('Wybierz postać', { exact: true }).selectOption('borin');
    await expect(page.getByRole('button', { name: 'Rzuć Skradanie', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Ciche poruszanie/ }).click();
    await expect
      .poll(
        () =>
          host.engine.state.chat.find((e) => e.roll?.detail?.includes('Ciche poruszanie'))?.roll
            ?.mode,
      )
      .toBe('advantage');
  } finally {
    await host.close();
  }
});

test('configure a minimum score and a capped increase in the forge', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'forge-score-'));
  const host = await createApp({ directory });
  try {
    await page.setViewportSize({ width: 1420, height: 940 });
    await page.goto(
      (await host.app.listen({ host: '127.0.0.1', port: 0 })) + '/?view=library&kind=item',
    );
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia przedmiotów').click();
    const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
    await button('Pas').click();
    await button('Modyfikacja cechy').click();
    const floor = forge.locator('[data-tile="effect-0"]');
    await expect(floor.getByLabel('Wartość premii')).toHaveValue('19');
    await button('Modyfikacja cechy').click();
    const add = forge.locator('[data-tile="effect-1"]');
    await add.getByLabel('Dziedzina bloczka').selectOption('scoreAdd');
    await add.getByLabel('Zakres bloczka').selectOption('dex');
    await add.getByLabel('Zakres bloczka').selectOption('str');
    await add.getByLabel('Limit cechy').fill('20');
    await expect(add.getByLabel('Wartość premii')).toHaveValue('2');
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Pas mistrza areny');
    await forge.screenshot({ path: 'artifacts/forge-score.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(
      host.engine.state.compendium.find((e) => e.name === 'Pas mistrza areny')?.data,
    ).toMatchObject({
      bonuses: [
        { target: 'scoreFloor:str', value: 19 },
        { target: 'scoreAdd:str', value: 2, scoreCap: 20 },
      ],
    });
  } finally {
    await host.close();
  }
});

test('configure darkvision and a dawn event outside a campaign', async ({ page }) => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'forge-senses-'));
  const host = await createApp({ directory });
  try {
    await page.setViewportSize({ width: 1420, height: 940 });
    await page.goto(
      (await host.app.listen({ host: '127.0.0.1', port: 0 })) + '/?view=library&kind=item',
    );
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Kuźnia przedmiotów').click();
    const forge = page.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
    await forge.getByLabel('Wzorzec z katalogu').selectOption('dwarvenkind');
    await expect(forge.getByLabel('Zasięg w stopach', { exact: true })).toHaveValue('60');
    await expect(forge.getByLabel('Wyklucz pochodzenie').first()).toHaveValue('dwarf');
    await forge.getByLabel('Wzorzec z katalogu').selectOption('night-goggles');
    await forge.getByLabel('Zasięg w stopach', { exact: true }).fill('90');
    await forge.getByLabel('Tryb widzenia').selectOption('minimum');
    await button('Język').click();
    await forge.getByLabel('Język przedmiotu').selectOption('Elvish');
    await button('Zmiana wyglądu o świcie').click();
    await forge.getByLabel('Zmiana wyglądu', { exact: true }).fill('Srebrne włosy');
    await forge.getByLabel('Szansa o świcie').fill('25');
    await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Gogle srebrnego świtu');
    await forge.screenshot({ path: 'artifacts/forge-vision.png' });
    await button('Dodaj przedmiot do kompendium').click();
    await expect(forge).toHaveCount(0);
    expect(
      host.engine.state.compendium.find((e) => e.name === 'Gogle srebrnego świtu')?.data,
    ).toMatchObject({
      features: [
        { darkvision: { feet: 90, mode: 'minimum' } },
        { language: 'Elvish' },
        { dawnAppearance: { chance: 25, trait: 'Srebrne włosy' } },
      ],
    });
  } finally {
    await host.close();
  }
});
