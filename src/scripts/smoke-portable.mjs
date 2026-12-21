import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:net';
import { chromium, expect } from '@playwright/test';
await mkdir('.test-data', { recursive: true });
const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const executable = path.resolve(`release/Przystan-${version}-Przenosna.exe`),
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
async function launch() {
  const directory = await mkdtemp(path.resolve('.test-data', 'portable-smoke-'));
  const probe = createServer();
  await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const env = { ...process.env, PRZYSTAN_DESKTOP_TEST: '1', PRZYSTAN_DATA_DIR: directory };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(executable, ['--przystan-test-profile', `--remote-debugging-port=${port}`], {
    env,
    windowsHide: true,
    stdio: 'ignore',
  });
  const run = {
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
  expect(run.state.version).toBe(version);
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
  expect(() => process.kill(run.state.processId, 0)).toThrow();
}
try {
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
  await first.page.evaluate(() => window.przystanDesktop.back(true));
  await first.page.getByLabel('Zaproszenie do stołu', { exact: true }).fill('not a link');
  await first.page.getByRole('button', { name: 'Dołącz do stołu', exact: true }).click();
  await expect(first.page.getByRole('alert')).toContainText('Wklej cały link');
  await stop(first);
  console.log(
    'Zamknięcie drugiej instancji nie usuwa pierwszej: kompendium nadal się otwiera. Oba procesy i launchery zakończyły pracę.',
  );
} finally {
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
