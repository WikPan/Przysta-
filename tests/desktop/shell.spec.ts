import {
  test,
  expect,
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { io } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:net';
import type { DesktopState } from '../../src/shared/desktop';
let application: ElectronApplication | undefined;
test.afterEach(async () => {
  await application?.close();
  application = undefined;
});
async function launch(directory: string) {
  const env: Record<string, string> = {
    ...process.env,
    PRZYSTAN_DESKTOP_TEST: '1',
    PRZYSTAN_DATA_DIR: directory,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  application = await electron.launch({
    ...(process.env.PRZYSTAN_EXE
      ? {
          executablePath: path.resolve(process.env.PRZYSTAN_EXE),
          args: ['--przystan-test-profile'],
        }
      : { args: ['.', '--przystan-test-profile'] }),
    env,
    timeout: 60000,
  });
  const page = await application.firstWindow();
  await expect(page.getByRole('heading', { name: 'Dobry wieczór, podróżniku.' })).toBeVisible();
  return page;
}
async function ready(page: Page) {
  await expect(page.getByTestId('connection-status')).toContainText('Stół połączony');
}
async function view(predicate: (page: Page) => boolean) {
  await expect.poll(() => application!.context().pages().some(predicate)).toBe(true);
  return application!.context().pages().find(predicate)!;
}
async function singleWindow() {
  expect(
    await application!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
  ).toBe(1);
}
test('one window retains the table, builds a personal hero, transfers it with DM approval and saves it locally', async () => {
  test.setTimeout(240000);
  await mkdir('.test-data', { recursive: true });
  await mkdir('artifacts', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'desktop-e2e-'));
  let home = await launch(directory);
  const errors: string[] = [];
  home.on('pageerror', (e) => errors.push(e.message));
  const initial = await home.evaluate(() => window.przystanDesktop!.state());
  await home.getByRole('button', { name: 'Moje postacie', exact: true }).click();
  await home.getByRole('button', { name: 'Twórz i rozwijaj postacie', exact: true }).click();
  const library = await view((p) => p.url().includes('view=manager'));
  library.on('pageerror', (e) => errors.push(e.message));
  await ready(library);
  await singleWindow();
  await library.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  const builder = library.getByRole('dialog', { name: 'Kreator postaci', exact: true });
  await builder.getByLabel('Imię w kreatorze').fill('Nora');
  await builder
    .getByLabel('Portret postaci', { exact: true })
    .setInputFiles(path.resolve('build/icon.png'));
  await expect(builder.getByLabel('Gracz', { exact: true })).toHaveCount(0);
  await expect(builder.getByLabel('Podgląd tworzonej postaci')).toContainText('Nora');
  await builder.getByLabel('Rasa w kreatorze', { exact: true }).selectOption('gnome');
  await builder.getByLabel('Podrasa w kreatorze').selectOption('forest');
  await builder.getByRole('button', { name: /Wybory i cechy/ }).click();
  await builder.getByLabel('Prowadź przez zaklęcia, ASI i expertise').uncheck();
  await library.screenshot({ path: 'artifacts/desktop-kreator-04.png' });
  await builder.getByRole('button', { name: /Podsumowanie/ }).click();
  await builder.getByRole('button', { name: 'Utwórz postać', exact: true }).click();
  await expect(builder).toBeHidden();
  await home.getByRole('button', { name: 'Wstecz', exact: true }).click();
  await expect(home.locator('.desktop-character-list')).toContainText('Nora');
  await home.getByRole('button', { name: 'Moje stoły', exact: true }).click();
  await home.getByRole('button', { name: 'Nowy stół', exact: true }).click();
  await home.getByLabel('Nazwa kampanii', { exact: true }).fill('Przygoda desktopowa');
  await home.getByRole('button', { name: 'Stwórz i otwórz stół', exact: true }).click();
  let table = await view(
    (p) => p.url().startsWith('http') && new URL(p.url()).origin !== new URL(home.url()).origin,
  );
  await ready(table);
  await singleWindow();
  const tableUrl = new URL(table.url());
  await table.getByRole('button', { name: 'Zaproś graczy', exact: true }).click();
  await table.getByLabel('Nazwa nowego gracza', { exact: true }).fill('Wiktor');
  await table.getByRole('button', { name: 'Dodaj gracza', exact: true }).click();
  await table.getByLabel('Adres komputera gospodarza').fill('127.0.0.1');
  const link = await table.getByLabel('Zaproszenie Wiktor', { exact: true }).inputValue();
  await home.getByRole('button', { name: 'Ekran startowy', exact: true }).click();
  await home.getByLabel('Osobista postać do sesji').selectOption({ label: 'Nora · poziom 1' });
  await home.getByLabel('Zaproszenie do stołu', { exact: true }).fill(link);
  await home.getByRole('button', { name: 'Dołącz do stołu', exact: true }).click();
  const guest = await view((p) => p !== table && p.url().startsWith(tableUrl.origin + '/'));
  await ready(guest);
  await singleWindow();
  expect(await guest.evaluate(() => typeof window.przystanDesktop)).toBe('undefined');
  expect(await guest.evaluate(() => typeof (window as any).require)).toBe('undefined');
  const dm = io(tableUrl.origin, {
    auth: { credential: await table.evaluate(() => sessionStorage.getItem('przystan:credential')) },
    transports: ['websocket'],
  });
  try {
    await new Promise<void>((resolve, reject) => {
      dm.once('session:snapshot', () => resolve());
      dm.once('connect_error', reject);
    });
    let ack = await dm.timeout(5000).emitWithAck('session:sync', {});
    expect(ack.ok).toBe(true);
    expect(ack.data.personalRequests).toHaveLength(1);
    const request = ack.data.personalRequests[0];
    expect(
      (
        await dm.timeout(5000).emitWithAck('personal:decision', {
          requestId: randomUUID(),
          id: request.id,
          accept: true,
        })
      ).ok,
    ).toBe(true);
    await expect(guest.locator('.token-row').filter({ hasText: 'Nora' })).toBeVisible();
    ack = await dm.timeout(5000).emitWithAck('session:sync', {});
    const card = ack.data.characters.find(
      (c: any) => c.personalLink?.sourceId === request.link.sourceId,
    );
    expect(card.ownerId).toBe(ack.data.people.find((p: any) => p.name === 'Wiktor').id);
    expect(
      card.features.find((f: any) => f.id === 'build-gnome-cunning').magicSaveAbilities,
    ).toEqual(['int', 'wis', 'cha']);
    expect(
      (
        await dm.timeout(5000).emitWithAck('character:save', {
          requestId: randomUUID(),
          character: { ...card, notes: 'Zapis z sesji' },
        })
      ).ok,
    ).toBe(true);
    await expect
      .poll(
        async () =>
          JSON.parse(
            await readFile(path.join(directory, 'tables', 'library', 'campaign.json'), 'utf8'),
          ).characters.find((c: any) => c.name === 'Nora')?.notes,
      )
      .toBe('Zapis z sesji');
    await home.getByRole('button', { name: 'Wstecz', exact: true }).click();
    await expect(home.getByRole('heading', { name: 'Dobry wieczór, podróżniku.' })).toBeVisible();
    const saved = JSON.parse(
      await readFile(path.join(directory, 'tables', 'library', 'campaign.json'), 'utf8'),
    ).characters.find((c: any) => c.name === 'Nora');
    expect(saved.notes).toBe('Zapis z sesji');
    expect(saved.ownerId).toBe('dm');
    expect(saved.portrait).toMatch(/^data:image\/png;base64,/);
  } finally {
    dm.disconnect();
  }
  const campaigns = await home.evaluate(() => window.przystanDesktop!.state());
  const campaign = campaigns.campaigns[0];
  await home.getByRole('button', { name: `Kopie zapasowe ${campaign.name}`, exact: true }).click();
  const backupsPanel = home.getByRole('region', { name: `Kopie kampanii ${campaign.name}` });
  await backupsPanel.getByRole('button', { name: 'Utwórz kopię', exact: true }).click();
  const records = await home.evaluate((id) => window.przystanDesktop!.backups(id), campaign.id);
  expect(records.length).toBeGreaterThan(0);
  await backupsPanel
    .getByRole('button', { name: `Przywróć kopię ${records[0].id}`, exact: true })
    .click();
  await expect(
    home.getByText('Przywrócono jako osobny stół. Oryginał zachowany.', { exact: true }),
  ).toBeVisible();
  const afterRestore = await home.evaluate(() => window.przystanDesktop!.state());
  expect(afterRestore.campaigns).toHaveLength(2);
  expect(afterRestore.campaigns.some((c) => c.name.includes('przywrócona'))).toBe(true);
  await home.getByRole('button', { name: 'Wróć do stołu', exact: true }).click();
  await singleWindow();
  await ready(table);
  await expect(table.locator('.token-row').filter({ hasText: 'Nora' })).toBeVisible();
  await home.getByRole('button', { name: 'Ekran startowy', exact: true }).click();
  expect(errors).toEqual([]);
  await application!.close();
  application = undefined;
  home = await launch(directory);
  expect((await home.evaluate(() => window.przystanDesktop!.state())).profileId).toBe(
    initial.profileId,
  );
  await expect(home.locator('.desktop-table-list')).toContainText('Przygoda desktopowa');
});

test('packaged shell reports a useful error for a bad invitation', async () => {
  await mkdir('.test-data', { recursive: true });
  const directory = await mkdtemp(path.resolve('.test-data', 'desktop-join-'));
  const home = await launch(directory);
  await home.getByLabel('Zaproszenie do stołu', { exact: true }).fill('not a link');
  await home.getByRole('button', { name: 'Dołącz do stołu', exact: true }).click();
  await expect(home.getByRole('alert')).toContainText('Wklej cały link');
  const state = await home.evaluate(() => window.przystanDesktop!.state() as Promise<DesktopState>);
  expect(state.campaigns).toEqual([]);
});
test('a busy default port does not prevent opening a new table', async () => {
  const blocker = createServer();
  let reserved = false;
  await new Promise<void>((resolve, reject) => {
    blocker.once('error', (e: NodeJS.ErrnoException) =>
      e.code === 'EADDRINUSE' ? resolve() : reject(e),
    );
    blocker.listen(3210, '0.0.0.0', () => {
      reserved = true;
      resolve();
    });
  });
  try {
    await mkdir('.test-data', { recursive: true });
    const directory = await mkdtemp(path.resolve('.test-data', 'desktop-port-'));
    const home = await launch(directory);
    await home.getByRole('button', { name: 'Nowy stół', exact: true }).click();
    await home.getByLabel('Nazwa kampanii', { exact: true }).fill('Wolny port');
    await home.getByRole('button', { name: 'Stwórz i otwórz stół', exact: true }).click();
    const table = await view(
      (p) => p.url().startsWith('http') && new URL(p.url()).origin !== new URL(home.url()).origin,
    );
    await ready(table);
    expect(new URL(table.url()).port).not.toBe('3210');
  } finally {
    await application?.close();
    application = undefined;
    if (reserved) await new Promise<void>((resolve) => blocker.close(() => resolve()));
  }
});
