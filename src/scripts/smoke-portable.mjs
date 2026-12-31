import { copyFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:net';
import { chromium, expect } from '@playwright/test';
await mkdir('.test-data', { recursive: true });
const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const executable = path.resolve(process.argv[2] ?? `release/Przystan-${version}-Przenosna.exe`),
  runs = [];
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function exists(filename) {
  try {
    await access(filename);
    return true;
  } catch {
    return false;
  }
}
async function launch(binary = executable, expected = version, reuse) {
  const directory = reuse ?? (await mkdtemp(path.resolve('.test-data', 'portable-smoke-')));
  const probe = createServer();
  await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const env = { ...process.env, PRZYSTAN_DESKTOP_TEST: '1', PRZYSTAN_DATA_DIR: directory };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(binary, ['--przystan-test-profile', `--remote-debugging-port=${port}`], {
    env,
    windowsHide: true,
    stdio: 'ignore',
  });
  const run = {
    port,
    child,
    directory,
    exit: new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal }))),
    closed: false,
  };
  runs.push(run);
  const deadline = Date.now() + 90000;
  let online = false;
  while (Date.now() < deadline) {
    try {
      if (
        (
          await fetch(`http://127.0.0.1:${port}/json/version`, {
            signal: AbortSignal.timeout(1000),
          })
        ).ok
      ) {
        online = true;
        break;
      }
    } catch {}
    if (child.exitCode !== null)
      throw Error('Launcher zakończył pracę przed uruchomieniem aplikacji.');
    await delay(400);
  }
  if (!online) throw Error('Przenośny EXE nie uruchomił się w ciągu 90 sekund.');
  run.browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  run.context = run.browser.contexts()[0];
  run.page =
    run.context.pages().find((p) => p.url().includes('desktop=home')) ??
    (await run.context.waitForEvent('page'));
  await expect(run.page.getByRole('heading', { name: 'Dobry wieczór, podróżniku.' })).toBeVisible({
    timeout: 30000,
  });
  run.state = await run.page.evaluate(() => window.przystanDesktop.state());
  expect(path.resolve(run.state.dataDirectory)).toBe(path.join(directory, 'tables'));
  expect(run.state.version).toBe(expected);
  expect(run.state.processId).toBeGreaterThan(0);
  expect(run.state.runtimeDirectory).toBeTruthy();
  run.archive = path.join(run.state.runtimeDirectory, 'resources', 'app.asar');
  expect(await exists(run.archive)).toBe(true);
  return run;
}
async function stop(run) {
  if (run.closed) return;
  await run.page.evaluate(() => window.przystanDesktop.finishTest());
  let timeout;
  const result = await Promise.race([
    run.exit,
    new Promise((_, reject) => {
      timeout = setTimeout(
        () =>
          reject(Error('Aplikacja lub jej launcher pozostały uruchomione po zakończeniu testu.')),
        20000,
      );
    }),
  ]).finally(() => clearTimeout(timeout));
  expect(result.code).toBe(0);
  run.closed = true;
  await run.browser.close().catch(() => {});
  await expect
    .poll(() => {
      try {
        process.kill(run.state.processId, 0);
        return false;
      } catch {
        return true;
      }
    })
    .toBe(true);
}
async function checkDiagnostics() {
  const run = await launch();
  const home = run.page;
  await home.getByRole('button', { name: 'Moje stoły', exact: true }).click();
  await home.getByRole('button', { name: 'Nowy stół', exact: true }).click();
  await home.getByLabel('Nazwa kampanii', { exact: true }).fill('Próba diagnostyki');
  const pending = run.context.waitForEvent('page', { timeout: 30000 });
  await home.getByRole('button', { name: 'Stwórz i otwórz stół', exact: true }).click();
  const table = await pending;
  await table.getByRole('button', { name: 'Diagnostyka stołu' }).click({ timeout: 30000 });
  const panel = table.getByRole('dialog', { name: 'Diagnostyka stołu' });
  await expect(panel.getByRole('table')).toContainText('Wahania');
  await expect(panel).toContainText('Zapis kampanii');
  await panel.getByRole('button', { name: 'Zamknij okno' }).click();
  await table.getByRole('button', { name: 'Zaproś graczy', exact: true }).click();
  await table.getByLabel('Nazwa nowego gracza', { exact: true }).fill('Ala');
  await table.getByRole('button', { name: 'Dodaj gracza', exact: true }).click();
  const invitation = table.getByLabel('Zaproszenie Ala', { exact: true });
  await expect(invitation).toHaveAttribute('type', 'password');
  const link = new URL(await invitation.inputValue());
  expect(Boolean(link.hostname && link.port && link.searchParams.get('join'))).toBe(true);
  const vpn = table.getByRole('checkbox', { name: 'Tylko przez VPN' });
  await vpn.click();
  await expect(table.getByLabel('Adres komputera gospodarza')).toHaveCount(0);
  await expect(vpn).toBeEnabled();
  await expect(vpn).toBeChecked();
  await stop(run);
  console.log('EXE · panel MG i prywatne zaproszenie z automatycznym adresem działają.');
}

try {
  if (process.argv.includes('--upgrade')) await checkUpgrade();
  else if (process.argv.includes('--diagnostics')) await checkDiagnostics();
  else await checkLibrary();
} finally {
  await cleanup();
}
async function checkLibrary() {
  const first = await launch(),
    second = await launch();
  expect(path.resolve(first.state.runtimeDirectory)).not.toBe(
    path.resolve(second.state.runtimeDirectory),
  );
  console.log('Dwa uruchomienia tego samego EXE: różne katalogi programu i różne profile testowe.');
  await stop(second);
  expect(await exists(first.archive)).toBe(true);
  process.kill(first.state.processId, 0);
  await first.page.evaluate(() => window.przystanDesktop.library('spell'));
  await expect
    .poll(() => first.context.pages().some((p) => p.url().includes('view=library')))
    .toBe(true);
  const library = first.context.pages().find((p) => p.url().includes('view=library'));
  await expect(library.getByLabel('Szukaj w kompendium')).toBeVisible();
  await library.getByLabel('Szukaj w kompendium').fill('Fire Bolt');
  await expect(library.locator('.library-browser>aside')).toContainText('Fire Bolt');
  await library.getByRole('button', { name: 'Przedmioty', exact: true }).click();
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  const forge = library.getByRole('dialog', { name: 'Kuźnia przedmiotów' });
  await forge.getByRole('button', { name: 'Broń', exact: true }).click();
  await forge.getByRole('button', { name: 'Miecz dwuręczny', exact: true }).click();
  await forge.getByRole('button', { name: 'Kość', exact: true }).click();
  await forge.getByLabel('Nazwa broni').fill('Miecz testu przenośnego');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(forge).toHaveCount(0);
  await expect(library.locator('.library-browser>aside')).toContainText('Miecz testu przenośnego');
  console.log('Kuźnia zapisała miecz w bibliotece osobistej poza kampanią.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('bracers-defense');
  const bonus = forge.locator('[data-tile="effect-0"]');
  await expect(bonus.getByRole('button', { name: /Bez tarczy/ })).toBeVisible();
  await expect(bonus.getByRole('button', { name: /Bez pancerza/ })).toBeVisible();
  await bonus.getByLabel('Wartość premii').fill('3');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Karwasze testu przenośnego');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(forge).toHaveCount(0);
  await expect(library.locator('.library-browser>aside')).toContainText(
    'Karwasze testu przenośnego',
  );
  console.log('Kuźnia w EXE otworzyła oba warunki i zapisała zmodyfikowane karwasze.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('ogre-power');
  const score = forge.locator('[data-tile="effect-0"]');
  await expect(score.getByLabel('Wartość premii')).toHaveValue('19');
  await score.getByLabel('Dziedzina bloczka').selectOption('scoreAdd');
  await expect(score.getByLabel('Limit cechy')).toHaveValue('20');
  await expect(score.getByLabel('Wartość premii')).toHaveValue('2');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Rękawice próby siły');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(forge).toHaveCount(0);
  await expect(library.locator('.library-browser>aside')).toContainText('Rękawice próby siły');
  console.log('EXE zapisał rękawice po zmianie Siły z minimum 19 na +2 do 20.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('dwarvenkind');
  await expect(forge.getByLabel('Szansa o świcie')).toHaveValue('50');
  await expect(forge.getByLabel('Język przedmiotu')).toHaveValue('Dwarvish');
  await forge.getByLabel('Zasięg w stopach', { exact: true }).fill('90');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Pas nocnego strażnika');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(forge).toHaveCount(0);
  await expect(library.locator('.library-browser>aside')).toContainText('Pas nocnego strażnika');
  console.log('EXE wczytał pas krasnoludów i zapisał odmianę z widzeniem na 90 stóp.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('ring-regeneration');
  await expect(forge.getByLabel('Kość regeneracji')).toHaveValue('6');
  await expect(forge.getByLabel('Jednostka odrastania')).toHaveValue('days');
  await expect(forge.getByLabel('Stały czas odrastania')).toHaveValue('1');
  await expect(forge.getByLabel('Kość odrastania')).toHaveValue('6');
  await forge.getByLabel('Jednostka odrastania').selectOption('hours');
  await forge.getByLabel('Odstęp w minutach').fill('15');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Pierścień odnowy');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(forge).toHaveCount(0);
  await expect(library.locator('.library-browser>aside')).toContainText('Pierścień odnowy');
  console.log(
    'EXE zapisał pierścień regenerujący 1d6 HP co 15 minut z odrastaniem po 1d6 + 1 godzinach.',
  );
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('sword-sharpness');
  await expect(forge.getByLabel('Dodatkowy półmrok (stopy)')).toHaveValue('10');
  await forge.getByLabel('Jasne światło (stopy)').fill('25');
  await forge.getByLabel('Nazwa broni').fill('Miecz latarnika');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText('Miecz latarnika');
  console.log('EXE zapisał miecz ze światłem 25 + 10 stóp.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('staff-of-the-magi');
  await expect(forge.getByLabel('Zdolność 19', { exact: true })).toHaveValue(
    'protection-from-evil-and-good',
  );
  await forge.getByLabel('Ładunki za użycie').fill('4');
  await forge.getByLabel('Nazwa broni').fill('Kostur dziewiętnastu mocy');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText(
    'Kostur dziewiętnastu mocy',
  );
  console.log('EXE zapisał kostur z 19 mocami i zmienionym kosztem użycia.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('giant-slayer');
  await forge.getByLabel('Typy celu lub tagi').fill('dragon, giant');
  await forge.getByLabel('ST obrony', { exact: true }).fill('18');
  await forge.getByRole('button', { name: '+ Reguła', exact: true }).click();
  await forge.getByRole('combobox', { name: 'Wyzwalacz', exact: true }).selectOption('spend');
  await forge.getByLabel('Ładunki broni').fill('6');
  await forge.getByLabel('Odnowa o świcie').fill('1d4');
  await forge.getByLabel('Nazwa broni').fill('Łamacz olbrzymów');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText('Łamacz olbrzymów');
  console.log('EXE zapisał broń z obroną ST 18 i drugą regułą wydającą ładunki.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('broom-flying');
  await forge.getByLabel('Lot (stopy)', { exact: true }).fill('70');
  await forge.getByRole('button', { name: 'Udźwig i lina', exact: true }).click();
  await forge.getByLabel('Udźwig (lb)').fill('550');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Miotła zwiadowcy');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText('Miotła zwiadowcy');
  console.log('EXE zapisał miotłę z lotem 70 stóp i udźwigiem 550 lb.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('arrow-catcher');
  await forge.getByLabel('KP przeciw dystansowym').fill('4');
  await forge.getByRole('button', { name: 'Reakcje', exact: true }).click();
  await forge.getByLabel('Zasięg reakcji (stopy)').fill('15');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Tarcza strażnika');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText('Tarcza strażnika');
  console.log('EXE zapisał tarczę z premią +4 KP i przechwyceniem z 15 stóp.');
  await library.getByRole('button', { name: 'Kuźnia przedmiotów', exact: true }).click();
  await forge.getByLabel('Wzorzec z katalogu').selectOption('valhalla-silver');
  await forge.getByLabel('Odnowa po dniach').fill('4');
  await forge.getByLabel('Nazwa przedmiotu', { exact: true }).fill('Róg tylnej straży');
  await forge.getByRole('button', { name: 'Dodaj przedmiot do kompendium' }).click();
  await expect(library.locator('.library-browser>aside')).toContainText('Róg tylnej straży');
  console.log('EXE zapisał róg z odnową po 4 dniach.');
  for (const [tab, title, name] of [
    ['Rasy', 'Kuźnia ras', 'Płomyk'],
    ['Klasy i rozwój', 'Kuźnia klas i podklas', 'Wulkan'],
  ]) {
    await library.getByRole('button', { name: tab, exact: true }).click();
    await library.getByRole('button', { name: title, exact: true }).click();
    const lf = library.getByRole('dialog', { name: title });
    if (name === 'Wulkan') await lf.getByRole('button', { name: 'Podklasa', exact: true }).click();
    await lf.getByLabel('Nazwa wzorca').fill(name);
    if (name === 'Wulkan') {
      await lf.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
      await lf.locator('select').filter({ hasText: 'Radiance of the Dawn' }).selectOption('dawn');
      await lf.getByLabel('Liczba kości').fill('4');
      await lf.getByLabel('Zasięg w stopach').fill('45');
      await expect(lf.locator('main')).toContainText('4k10 · 45');
      console.log('EXE · bloczek domeny · 4k10 · 45 stóp');
      await lf.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
      await lf.locator('select').filter({ hasText: 'Projected Ward' }).selectOption('projectWard');
      await lf.getByLabel('Zasięg w stopach').fill('20');
      await expect(lf.locator('main')).toContainText('Projected Ward · 20');
      await expect(lf.locator('main')).toContainText('4k10 · 45');
      console.log('EXE · połączenie mocy domeny i szkoły · Projected Ward 20 stóp');
      for (const [key, dice] of [
        ['bend', '2k4'],
        ['hell', '2k10'],
        ['cutWords', '2k6'],
        ['moonShift', '2k8'],
        ['colossus', '2k12'],
        ['palm', '2k6'],
      ]) {
        await lf.getByRole('button', { name: 'Moc specjalna', exact: true }).click();
        await lf.locator('select').filter({ hasText: 'Bend Luck' }).selectOption(key);
        await lf.getByLabel('Liczba kości').fill('2');
        if (key === 'cutWords' || key === 'palm')
          await lf.getByRole('combobox', { name: 'Kość', exact: true }).selectOption('6');
        if (key === 'colossus')
          await lf.getByRole('combobox', { name: 'Kość', exact: true }).selectOption('12');
        await expect(lf.locator('main')).toContainText(dice);
        console.log('EXE · wariant mocy ' + key + ' · ' + dice);
      }
    }
    await lf.getByRole('button', { name: 'Odporność', exact: true }).click();
    await lf.getByRole('button', { name: 'Dodaj do kompendium', exact: true }).click();
    await expect(lf).toHaveCount(0);
    console.log('EXE zapisał wzorzec ' + name);
  }
  await library.getByRole('button', { name: 'Drugi ekran' }).click({ timeout: 8000 });
  await expect.poll(() => first.context.pages().some((p) => p.url().includes('pair='))).toBe(true);
  const panel = first.context.pages().find((p) => p.url().includes('pair='));
  await panel.getByRole('button', { name: /Rozmieść jednego/ }).click({ timeout: 15000 });
  await expect(library.locator('.placement-banner')).toBeVisible();
  console.log('EXE · wybór potwora w osobnym oknie dotarł na mapę.');
  await panel.close();
  await first.page.evaluate(() => window.przystanDesktop.back(true));
  await first.page.getByLabel('Zaproszenie do stołu', { exact: true }).fill('not a link');
  await first.page.getByRole('button', { name: 'Dołącz do stołu', exact: true }).click();
  await expect(first.page.getByRole('alert')).toContainText('Wklej cały link');
  await stop(first);
  console.log(
    'Zamknięcie drugiej instancji nie usuwa pierwszej: kompendium nadal się otwiera. Oba procesy i launchery zakończyły pracę.',
  );
}
async function cleanup() {
  for (const run of [...runs].reverse())
    if (!run.closed) {
      try {
        await stop(run);
      } catch {
        if (run.child.exitCode === null)
          await promisify(execFile)('taskkill', ['/PID', String(run.child.pid), '/T', '/F']).catch(
            () => {},
          );
        await run.browser?.close().catch(() => {});
      }
    }
}

async function checkUpgrade() {
  const live = process.argv.includes('--github');
  const source = live ? '0.12.2' : '0.12.0';
  const original = path.resolve(
    live ? 'release/Przystan-0.12.2-Przenosna.exe' : 'release/Przystan-0.12.0-VPN.exe',
  );
  const old = await launch(original, source);
  await old.page.evaluate(() => window.przystanDesktop.library('manager'));
  await expect
    .poll(() => old.context.pages().some((p) => p.url().includes('view=manager')), {
      timeout: 30000,
    })
    .toBe(true);
  const manager = old.context.pages().find((p) => p.url().includes('view=manager'));
  await manager
    .getByRole('button', { name: 'Utwórz postać', exact: true })
    .click({ timeout: 30000 });
  const builder = manager.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await builder.getByLabel('Imię w kreatorze').fill('Nora');
  await builder.getByRole('button', { name: /Wybory i cechy/ }).click();
  await builder.getByLabel('Prowadź przez zaklęcia, ASI i expertise').uncheck();
  await builder.getByRole('button', { name: /Podsumowanie/ }).click();
  await builder.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(builder).toBeHidden({ timeout: 15000 });
  await old.page.evaluate(() => window.przystanDesktop.back(true));
  const id = await old.page.evaluate(() =>
    window.przystanDesktop.create('Kampania sprzed aktualizacji'),
  );
  const before = await old.page.evaluate(() => window.przystanDesktop.state());
  expect(before.characters.some((c) => c.name.includes('Nora'))).toBe(true);
  await stop(old);
  console.log(source, '· saved Nora and campaign');
  const save = path.join(before.dataDirectory, 'campaigns', id, 'campaign.json');
  const readNora = async () =>
    JSON.parse(
      await readFile(path.join(before.dataDirectory, 'library', 'campaign.json'), 'utf8'),
    ).characters.find((c) => c.name === 'Nora');
  const nora = await readNora();
  expect(nora).toBeDefined();
  const saved = await readFile(save, 'utf8');
  const next =
    live || process.argv.includes('--swap')
      ? await exerciseSwap(old.directory, live ? original : null)
      : await launch(executable, version, old.directory);
  expect((await readFile(save, 'utf8')) === saved).toBe(true);
  expect(await readNora()).toEqual(nora);
  console.log('Campaign file byte-identical and full character unchanged');
  expect(next.state.profileId).toBe(before.profileId);
  expect(next.state.characters).toEqual(before.characters);
  expect(next.state.campaigns.some((c) => c.id === id)).toBe(true);
  await next.page.getByRole('button', { name: 'Sprawdź ponownie' }).click({ timeout: 10000 });
  await expect(next.page.getByRole('region', { name: 'Aktualizacje' })).toContainText(
    'Wersja aktualna',
    { timeout: 20000 },
  );
  await next.page.evaluate((id) => window.przystanDesktop.open(id), id);
  await expect
    .poll(() => next.context.pages().some((p) => p !== next.page && p.url().startsWith('http')), {
      timeout: 20000,
    })
    .toBe(true);
  const table = next.context.pages().find((p) => p !== next.page && p.url().startsWith('http'));
  await expect(table.getByTestId('connection-status')).toContainText('Stół połączony', {
    timeout: 20000,
  });
  await stop(next);
  console.log('Upgrade verified · same profile, Nora, playable campaign, GitHub check');
}

async function exerciseSwap(profile, live) {
  const folder = await mkdtemp(path.resolve('.test-data', 'Przystań z odstępem-'));
  const target = path.join(folder, 'Moja Przystań.exe');
  const template = live || path.resolve('.test-data/swap-restart/TestPortable.exe');
  await copyFile(template, target);
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const restartPort = probe.address().port;
  process.env.PRZYSTAN_TEST_RESTART_PORT = String(restartPort);
  if (!live) process.env.PRZYSTAN_TEST_ASSET = executable;
  const old = await launch(target, live ? '0.12.2' : '0.12.1', profile);
  await new Promise((resolve) => probe.close(resolve));
  const panel = old.page.getByRole('region', { name: 'Aktualizacje' });
  await panel.getByRole('button', { name: 'Sprawdź ponownie' }).click({ timeout: 15000 });
  console.log(live ? 'Checking public GitHub release' : 'Checking fixture');
  await panel.getByRole('button', { name: 'Aktualizuj do ' + version }).click({ timeout: 25000 });
  await expect
    .poll(
      async () => {
        if (old.child.exitCode !== null) return old.child.exitCode;
        const text = await panel.innerText({ timeout: 1000 }).catch(() => '');
        if (text.includes('Ponów pobieranie') || text.includes('Pokaż plik EXE')) return 1;
        return -1;
      },
      { timeout: 600000, intervals: [500, 1000, 2000] },
    )
    .not.toBe(-1);
  expect(old.child.exitCode).toBe(0);
  old.closed = true;
  console.log('Old launcher stopped. Waiting for automatic restart.');
  const endpoint = 'http://127.0.0.1:' + restartPort;
  await expect
    .poll(
      async () =>
        fetch(endpoint + '/json/version', { signal: AbortSignal.timeout(1500) })
          .then((r) => r.ok)
          .catch(() => false),
      { timeout: 100000, intervals: [1000] },
    )
    .toBe(true);
  const browser = await chromium.connectOverCDP(endpoint);
  const context = browser.contexts()[0];
  await expect
    .poll(() => context.pages().some((p) => p.url().includes('desktop=home')), { timeout: 30000 })
    .toBe(true);
  const page = context.pages().find((p) => p.url().includes('desktop=home'));
  await expect(page.getByRole('heading', { name: 'Dobry wieczór, podróżniku.' })).toBeVisible({
    timeout: 30000,
  });
  const state = await page.evaluate(() => window.przystanDesktop.state());
  const run = {
    browser,
    context,
    page,
    state,
    exit: new Promise((resolve) => browser.once('disconnected', () => resolve({ code: 0 }))),
    child: old.child,
  };
  runs.push(run);
  expect(state.version).toBe(version);
  expect(state.profileId).toBe(old.state.profileId);
  expect(state.processId).not.toBe(old.state.processId);
  const hash = async (p) =>
    createHash('sha256')
      .update(await readFile(p))
      .digest('hex');
  expect(await hash(target)).toBe(await hash(executable));
  const staging = (await readdir(folder)).find((p) => p.startsWith('.Przystan-'));
  expect(await hash(path.join(folder, staging, 'Przystan-poprzednia.exe'))).toBe(
    await hash(template),
  );
  expect(await exists(path.join(folder, staging, 'started'))).toBe(true);
  console.log('Original path, new SHA-256, backup, startup and profile matched');
  return run;
}
