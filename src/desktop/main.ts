import { acknowledgeStart, portableFile, prepareSwap } from './portable';
import { Updater } from './updates';
import { PersonalAutosave } from './autosave';
import {
  assertExportDestination,
  checkpoint,
  listBackups,
  localBackup,
  makeBackup,
  readBackupFile,
  restoreBackup,
  writeBackup,
} from './backups';
import { screen, app, BrowserWindow, dialog, ipcMain, shell, session, nativeImage } from 'electron';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import type { createApp } from '../server/app';
import type { DesktopStore } from './store';
import { DesktopNavigator } from './navigation';
import { desktopProfile } from './profile';
import type { PersonalSession } from './personal-session';
type Backend = typeof import('./backend');
type Server = Awaited<ReturnType<typeof createApp>>;
const root = path.resolve(__dirname, '../..');
const profile = desktopProfile(app.getPath('appData'), process.argv, process.env);
const test = profile.test;
// The previous portable launcher may still hold the old test socket during restart.
const restartPort = Number(process.env.PRZYSTAN_TEST_RESTART_PORT);
if (
  test &&
  process.argv.some((arg) => arg.startsWith('--przystan-restarted=')) &&
  app.commandLine.hasSwitch('remote-debugging-port') &&
  Number.isInteger(restartPort) &&
  restartPort >= 1024 &&
  restartPort <= 65535
) {
  app.commandLine.removeSwitch('remote-debugging-port');
  app.commandLine.appendSwitch('remote-debugging-port', String(restartPort));
}
const target = app.isPackaged ? portableFile() : undefined;
const updater = new Updater(
  app.getVersion(),
  target ? path.dirname(target) : app.getPath('downloads'),
);
let installing = false;
let swap: Awaited<ReturnType<typeof prepareSwap>> | undefined;
async function installUpdate() {
  await updater.wait();
  const file = updater.verified();
  if (!file || quitting) {
    installing = false;
    return;
  }
  updater.state = { phase: 'installing' };
  try {
    const finish = await prepareSwap(target!, file, test);
    if (quitting) {
      await finish(false);
      return;
    }
    swap = finish;
    app.quit();
  } catch {
    installing = false;
    updater.state = { phase: 'blocked' };
  }
}
app.setPath('userData', profile.directory);
app.setName('Przystan');
let backend: Backend,
  store: DesktopStore,
  library: Server,
  libraryOrigin = '',
  home: BrowserWindow | null = null,
  quitting = false,
  serial: Promise<unknown> = Promise.resolve();
const trusted = new Set<number>(),
  games = new Map<string, { server: Server; routeKey: string; origin: string }>(),
  windows = new Set<BrowserWindow>();
let navigator: DesktopNavigator;
type Guest = {
  session: PersonalSession;
  sourceId: string;
  targetId: string;
  revision: number;
  portraits: Map<string, string>;
  autosave: PersonalAutosave;
};
const guests = new Map<string, Guest>();
const backupWarnings = new Map<string, string>();
const preload = path.join(__dirname, 'preload.cjs');
const icon = path.join(root, 'build', 'icon.ico');
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Nie udało się wykonać działania.';
function safeWindow(url: string, local: boolean, title: string, partition?: string) {
  const win = new BrowserWindow({
    title,
    width: 1440,
    height: 960,
    minWidth: 820,
    minHeight: 640,
    show: false,
    backgroundColor: '#14171d',
    icon,
    webPreferences: {
      ...(local ? { preload } : {}),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      ...(partition ? { partition } : {}),
    },
  });
  if (new URL(url).searchParams.has('pair') && home && !home.isDestroyed()) {
    const current = screen.getDisplayMatching(home.getBounds());
    const other = screen.getAllDisplays().find((d) => d.id !== current.id);
    if (other && !test) {
      win.setBounds(other.workArea);
      win.maximize();
    }
  }
  windows.add(win);
  const contentsId = win.webContents.id;
  if (local) trusted.add(contentsId);
  win.setMenu(null);
  const origin = new URL(url).origin;
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false),
  );
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    try {
      const u = new URL(target);
      if (u.origin === origin && ['http:', 'https:'].includes(u.protocol)) {
        safeWindow(target, false, 'Przystań · dodatkowe okno', partition);
        return { action: 'deny' };
      }
      if (u.protocol === 'https:') void shell.openExternal(u.href);
    } catch {
      /* Ignore malformed links. */
    }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== origin) event.preventDefault();
  });
  win.webContents.on('will-redirect', (event, target) => {
    if (new URL(target).origin !== origin) event.preventDefault();
  });
  win.webContents.on('did-fail-load', (_e, code, _description, failed, main) => {
    if (!main || code === -3) return;
    void win.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent('<html lang="pl"><body style="background:#171b22;color:#e3e7ed;font:18px Segoe UI;padding:60px"><h1>Nie można połączyć się ze stołem</h1><p>Sprawdź, czy DM uruchomił stół i czy jesteście w tej samej sieci lub VPN.</p><p>Zamknij to okno i spróbuj ponownie z ekranu startowego Przystani.</p></body></html>')}`,
    );
    if (!test) win.show();
    console.error(`Nie udało się otworzyć stołu (${code}): ${new URL(failed).origin}`);
  });
  win.once('ready-to-show', () => {
    if (!test) win.show();
  });
  win.on('closed', () => {
    trusted.delete(contentsId);
    windows.delete(win);
  });
  void win.loadURL(url);
  return win;
}
const stopping = new WeakMap<Server, Promise<void>>();
function stopServer(server: Server) {
  const existing = stopping.get(server);
  if (existing) return existing;
  const done = (async () => {
    server.io.disconnectSockets(true);
    const dm = server.engine.state.identities.find((p) => p.role === 'dm')!;
    await server.engine.characterCommand(dm, randomUUID(), () => {});
    await server.close();
  })();
  stopping.set(server, done);
  return done;
}
async function listen(server: Server, host: string, port = 0) {
  try {
    await server.app.listen({ host, port });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EADDRINUSE' && port)
      await server.app.listen({ host, port: 0 });
    else throw e;
  }
  const addr = server.app.server.address();
  if (!addr || typeof addr === 'string') throw Error('Nie można uruchomić stołu.');
  return `http://127.0.0.1:${addr.port}`;
}
async function legacySource() {
  const candidates = [
    path.join(process.cwd(), 'data'),
    path.join(path.dirname(process.env.PORTABLE_EXECUTABLE_DIR ?? process.execPath), 'data'),
    path.join(root, 'data'),
  ];
  for (const p of candidates)
    if (
      existsSync(path.join(p, 'campaign.json')) &&
      path.resolve(p) !== path.resolve(store.libraryDirectory)
    )
      return p;
  return null;
}
async function getState() {
  return {
    version: app.getVersion(),
    ...(test ? { runtimeDirectory: path.dirname(process.execPath), processId: process.pid } : {}),
    profileId: store.index.profileId,
    navigation: navigator?.state(),
    dataDirectory: store.root,
    legacyAvailable: !!(await legacySource()),
    campaigns: store.index.campaigns.map((c) => ({
      ...c,
      running: games.has(c.id),
      backupWarning: backupWarnings.get(c.id),
    })),
    tokens: store.index.tokens.map((t) => ({ ...t, url: `${libraryOrigin}${t.url}` })),
    characters: library.engine.state.characters
      .filter((c) => !c.summon)
      .map((c) => ({
        id: c.id,
        name: [c.name, c.surname].filter(Boolean).join(' '),
        level: c.level,
        className: c.className,
      })),
  };
}
async function openCampaign(id: string) {
  const active = games.get(id);
  if (active) {
    const dm = active.server.engine.state.identities.find((p) => p.role === 'dm')!;
    await store.copyAssets(store.libraryDirectory, store.directory(id));
    await active.server.engine.characterCommand(dm, randomUUID(), (s) =>
      backend.mergeLibrary(s, library.engine.state),
    );
    active.server.broadcast();
    await navigator.open({
      key: active.routeKey,
      url: `${active.origin}/?join=${encodeURIComponent(dm.credential)}`,
      title: store.index.campaigns.find((c) => c.id === id)!.name,
      kind: 'table',
      local: true,
      partition: `persist:table-${id}`,
    });
    return;
  }
  if (!store.index.campaigns.some((c) => c.id === id)) throw Error('Nie ma takiej kampanii.');
  const server = await backend.createApp({
    directory: store.directory(id),
    root,
    name: store.index.campaigns.find((c) => c.id === id)!.name,
  });
  let origin: string;
  try {
    origin = await listen(server, '0.0.0.0', 3210);
  } catch (e) {
    await server.close();
    throw e;
  }
  const dm = server.engine.state.identities.find((p) => p.role === 'dm')!;
  try {
    await store.copyAssets(store.libraryDirectory, store.directory(id));
    await server.engine.characterCommand(dm, randomUUID(), (s) =>
      backend.mergeLibrary(s, library.engine.state),
    );
    await store.opened(id);
    try {
      await checkpoint(store, id, server.engine.state);
      backupWarnings.delete(id);
    } catch (e) {
      backupWarnings.set(id, `Nie utworzono automatycznej kopii: ${errorText(e)}`);
    }
  } catch (e) {
    await server.close();
    throw e;
  }
  const record = store.index.campaigns.find((c) => c.id === id)!;
  const routeKey = `table:${id}`;
  games.set(id, { server, routeKey, origin });
  await navigator.open({
    key: routeKey,
    url: `${origin}/?join=${encodeURIComponent(dm.credential)}`,
    title: record.name,
    kind: 'table',
    local: true,
    partition: `persist:table-${id}`,
  });
}
async function saveGuest(guest: Guest, remote: import('../shared/characters').Character) {
  const local = library.engine.state.characters.find((c) => c.id === guest.targetId);
  if (!local) throw Error('Brakuje lokalnej karty. Nie zamykaj sesji przed odzyskaniem zapisu.');
  let portrait = remote.portrait;
  if (portrait?.startsWith('/')) {
    const cached = guest.portraits.get(portrait);
    if (cached) portrait = cached;
    else
      try {
        const response = await fetch(new URL(portrait, guest.session.url), {
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
        });
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png'))
          throw Error();
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > 262500) throw Error();
        const converted = `data:image/png;base64,${buffer.toString('base64')}`;
        guest.portraits.set(portrait, converted);
        portrait = converted;
      } catch {
        portrait = local.portrait;
      }
  }
  const dm = library.engine.state.identities.find((p) => p.role === 'dm')!;
  const savedId = await library.engine.characterCommand(dm, randomUUID(), (s, _d20, die) =>
    backend.storeReturnedCharacter(
      s,
      dm,
      {
        ...remote,
        portrait,
        ...(guest.targetId !== guest.sourceId
          ? { name: `${remote.name.slice(0, 44)} — kopia z sesji` }
          : {}),
      },
      guest.targetId,
      guest.revision,
      die,
    ),
  );
  if (typeof savedId !== 'string') throw Error('Brak potwierdzenia zapisu karty.');
  guest.targetId = savedId;
  guest.revision = library.engine.state.characters.find((c) => c.id === savedId)!.revision;
  library.broadcast();
}
async function leaveGuest(key: string) {
  const guest = guests.get(key);
  if (!guest) return;
  try {
    await guest.session.refresh();
  } catch {
    navigator.notify('Połączenie przerwane · zapisuję ostatni odebrany stan karty');
  }
  guest.autosave.changed();
  await guest.autosave.flush();
  guest.autosave.stop();
  guest.session.close();
  guests.delete(key);
}

async function withCampaign<T>(id: string, action: (server: Server) => Promise<T>) {
  if (!store.index.campaigns.some((c) => c.id === id)) throw Error('Nie ma takiej kampanii.');
  const active = games.get(id);
  if (active) return action(active.server);
  const server = await backend.createApp({ directory: store.directory(id), root });
  try {
    return await action(server);
  } finally {
    await server.close();
  }
}
async function dispatch(command: string, args: unknown[]) {
  const text = (n: number) => {
    if (typeof args[n] !== 'string' || (args[n] as string).length > 2000)
      throw Error('Nieprawidłowe dane.');
    return args[n] as string;
  };
  if (command === 'state') return getState();
  if (command === 'test:quit') {
    if (!test) throw Error('To polecenie jest dostępne tylko w izolowanym teście.');
    setImmediate(() => app.quit());
    return;
  }
  if (command === 'back') return navigator.back(args[0] === true);
  if (command === 'owners')
    return withCampaign(text(0), async (server) =>
      server.engine.state.identities
        .filter((p) => !p.disabled)
        .map((p) => ({
          id: p.id,
          name: p.role === 'dm' ? 'DM' : p.name,
        })),
    );
  if (command === 'create') {
    const id = await store.create(text(0));
    await openCampaign(id);
    return id;
  }
  if (command === 'open') return openCampaign(text(0));
  if (command === 'join') {
    const url = backend.normalizeInvitation(text(0)),
      sourceId = text(1),
      character = library.engine.state.characters.find((c) => c.id === sourceId && !c.summon);
    if (sourceId && !character) throw Error('Nie ma takiej postaci w Twojej bibliotece.');
    const link = character
      ? {
          profileId: store.index.profileId,
          sourceId: character.id,
          sourceRevision: character.revision,
        }
      : null;
    const key = `guest:${randomUUID()}`;
    let guest: Guest;
    const personal = new backend.PersonalSession(
      url,
      link,
      (value) => navigator.notify(value),
      () => guest?.autosave.changed(),
    );
    guest = {
      session: personal,
      sourceId,
      targetId: sourceId,
      revision: character?.revision ?? 0,
      portraits: new Map(),
      autosave: new PersonalAutosave(
        () => personal.character(),
        (remote) => saveGuest(guest, remote),
        (message) => navigator.notify(message),
      ),
    };
    try {
      await personal.connect();
      if (character) {
        const copy = structuredClone(character);
        if (copy.portrait?.startsWith('/assets/portraits/'))
          copy.portrait = await store.portraitData(copy.portrait);
        await personal.submit(copy);
      }
      guests.set(key, guest);
      guest.autosave.changed();
      await navigator.open({
        key,
        url,
        title: 'Stół znajomych',
        kind: 'guest',
        local: false,
        partition: `persist:guest-${new URL(url).host.replace(/[^a-z0-9]/gi, '-')}`,
      });
      navigator.notify(
        character ? 'Karta czeka na akceptację DM-a' : 'Połączono bez osobistej karty',
      );
    } catch (e) {
      guest.autosave.stop();
      personal.close();
      guests.delete(key);
      throw e;
    }
    return;
  }
  if (command === 'library') {
    const kind = text(0);
    if (!['spell', 'item', 'creature', 'map', 'manager'].includes(kind))
      throw Error('Nieznana część biblioteki.');
    await navigator.open({
      key: `library:${kind}`,
      url: `${libraryOrigin}/?view=${kind === 'manager' ? 'manager' : 'library'}&kind=${kind}`,
      title: kind === 'manager' ? 'Moje postacie' : 'Moja biblioteka',
      kind: 'library',
      local: true,
      partition: 'persist:personal-library',
    });
    return;
  }
  if (command === 'backup:list') return listBackups(store, text(0));
  if (command === 'backup:create')
    return withCampaign(text(0), async (server) => {
      const dm = server.engine.state.identities.find((p) => p.role === 'dm')!;
      await server.engine.characterCommand(dm, randomUUID(), () => {});
      await checkpoint(store, text(0), server.engine.state);
      backupWarnings.delete(text(0));
      return listBackups(store, text(0));
    });
  if (command === 'backup:export') {
    const id = text(0),
      record = store.index.campaigns.find((c) => c.id === id);
    if (!record) throw Error('Nie ma takiej kampanii.');
    const result = await dialog.showSaveDialog(home!, {
      title: 'Eksportuj kopię kampanii',
      defaultPath: `Przystan-${record.name.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60)}.przystan.json`,
      filters: [{ name: 'Kopia kampanii Przystani', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return false;
    await assertExportDestination(store, result.filePath);
    await withCampaign(id, async (server) => {
      const dm = server.engine.state.identities.find((p) => p.role === 'dm')!;
      await server.engine.characterCommand(dm, randomUUID(), () => {});
      await writeBackup(
        result.filePath!,
        await makeBackup(server.engine.state, store.directory(id), record.name),
      );
    });
    return true;
  }
  if (command === 'backup:restore')
    return restoreBackup(store, await localBackup(store, text(0), text(1)));
  if (command === 'backup:import') {
    const result = await dialog.showOpenDialog(home!, {
      title: 'Przywróć kopię kampanii',
      filters: [{ name: 'Kopia kampanii Przystani', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled) return null;
    try {
      return await restoreBackup(store, await readBackupFile(result.filePaths[0]));
    } catch (e) {
      throw Error(
        `Nie można przywrócić kopii: ${errorText(e)} Oryginalne stoły pozostają bez zmian.`,
      );
    }
  }
  if (command === 'folder') {
    await shell.openPath(store.root);
    return;
  }
  if (command === 'import') {
    let source = await legacySource();
    if (!source) {
      const result = await dialog.showOpenDialog(home!, {
        title: 'Wybierz zapis poprzedniego stołu',
        filters: [{ name: 'Zapis kampanii Przystani', extensions: ['json'] }],
        properties: ['openFile'],
      });
      if (result.canceled) return null;
      if (path.basename(result.filePaths[0]) !== 'campaign.json')
        throw Error('Wybierz plik campaign.json z folderu data.');
      source = path.dirname(result.filePaths[0]);
    }
    try {
      if ((await stat(path.join(source, 'campaign.json'))).size > 100_000_000)
        throw Error('Zapis jest za duży.');
      return await store.importCampaign(source);
    } catch (e) {
      throw Error(`Nie można zaimportować stołu: ${errorText(e)} Oryginał pozostaje bez zmian.`);
    }
  }
  if (command === 'tokens') {
    const result = await dialog.showOpenDialog(home!, {
      title: 'Dodaj własne tokeny',
      filters: [{ name: 'Obrazy', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
      properties: ['openFile', 'multiSelections'],
    });
    if (result.canceled) return;
    for (const filename of result.filePaths) {
      if ((await stat(filename)).size > 10_000_000) throw Error('Token może mieć do 10 MB.');
      let image = nativeImage.createFromPath(filename);
      if (image.isEmpty()) throw Error('Nie można odczytać obrazu.');
      const size = image.getSize(),
        side = Math.min(size.width, size.height);
      image = image
        .crop({
          x: Math.floor((size.width - side) / 2),
          y: Math.floor((size.height - side) / 2),
          width: side,
          height: side,
        })
        .resize({ width: 384, height: 384 });
      let png = image.toPNG(),
        sidePixels = 384;
      while (png.length > 240000 && sidePixels > 80) {
        sidePixels = Math.floor(sidePixels * 0.75);
        image = image.resize({ width: sidePixels, height: sidePixels });
        png = image.toPNG();
      }
      await store.addToken(path.basename(filename, path.extname(filename)), png);
    }
    return;
  }
  if (command === 'tokenData') return store.tokenData(text(0));
  if (command === 'collect') {
    const id = text(0);
    return withCampaign(id, async (server) => {
      await store.copyAssets(store.directory(id), store.libraryDirectory);
      const dm = library.engine.state.identities.find((p) => p.role === 'dm')!;
      const count = await library.engine.characterCommand(dm, randomUUID(), (s) =>
        backend.mergeLibrary(s, server.engine.state),
      );
      library.broadcast();
      return count;
    });
  }
  if (command === 'copyCharacter') {
    const id = text(0),
      cid = text(1),
      owner = text(2);
    const character = library.engine.state.characters.find((c) => c.id === cid);
    if (!character || character.summon) throw Error('Nie ma takiej postaci w bibliotece.');
    await store.copyAssets(store.libraryDirectory, store.directory(id));
    return withCampaign(id, async (server) => {
      const who = server.engine.state.identities.find((p) => p.id === owner);
      if (!who) throw Error('Wybierz właściciela postaci.');
      const dm = server.engine.state.identities.find((p) => p.role === 'dm')!;
      await server.engine.characterCommand(dm, randomUUID(), (s, _d20, die) =>
        backend.manageCharacter(
          s,
          who,
          backend.manageSchema.parse({ requestId: randomUUID(), kind: 'import', character }),
          die,
        ),
      );
      server.broadcast();
    });
  }
  throw Error('Nieznane działanie.');
}
if (!test && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    home?.show();
    home?.focus();
  });
  void app
    .whenReady()
    .then(async () => {
      backend = (await import(
        pathToFileURL(path.join(__dirname, '../server/backend.mjs')).href
      )) as Backend;
      store = new backend.DesktopStore(path.join(app.getPath('userData'), 'tables'));
      await store.initialize();
      library = await backend.createApp({
        directory: store.libraryDirectory,
        root,
        name: 'Moja biblioteka',
        personalLibrary: true,
      });
      libraryOrigin = await listen(library, '127.0.0.1');
      session.defaultSession.setPermissionRequestHandler((_c, _p, callback) => callback(false));
      ipcMain.handle('desktop:command', (event, command, ...args) => {
        if (quitting) throw Error('Aplikacja zapisuje dane i kończy pracę.');
        if (!trusted.has(event.sender.id) || event.senderFrame !== event.sender.mainFrame)
          throw Error('To okno nie ma dostępu do plików aplikacji.');
        if (command === 'update') {
          if (event.sender !== home?.webContents) throw Error('Tylko w oknie startowym.');
          const [action] = args;
          if (action === 'check') return updater.start();
          if (
            action === 'download' &&
            !installing &&
            ['available', 'failed'].includes(updater.state.phase)
          ) {
            if (
              target &&
              (games.size || guests.size) &&
              dialog.showMessageBoxSync(home!, {
                type: 'question',
                title: 'Aktualizacja Przystani',
                message: 'Aktualizacja zapisze dane i zakończy sesję. Kontynuować?',
                buttons: ['Anuluj', 'Aktualizuj'],
                defaultId: 0,
                cancelId: 0,
              }) !== 1
            )
              return updater.state;
            updater.start(true);
            if (target) {
              installing = true;
              void installUpdate();
            }
          }
          const file = updater.reveal();
          if (action === 'show' && file) shell.showItemInFolder(file);
          return updater.state;
        }
        if (installing && !['state', 'back', 'tokenData'].includes(command))
          throw Error('Trwa aktualizacja Przystani.');
        const result = serial.then(() => dispatch(command, args));
        serial = result.catch(() => {});
        return result;
      });
      if (!test) updater.start();
      else updater.state = { phase: 'offline' };
      home = safeWindow(
        `${libraryOrigin}/?desktop=home`,
        true,
        'Przystań · Twój stół RPG',
        'persist:personal-library',
      );
      navigator = new DesktopNavigator(
        home,
        preload,
        trusted,
        (url, partition) => {
          safeWindow(url, false, 'Przystań · dodatkowe okno', partition);
        },
        leaveGuest,
      );
      if (target) home.once('ready-to-show', () => acknowledgeStart(target));
      home.on('close', (event) => {
        if (
          !quitting &&
          games.size &&
          dialog.showMessageBoxSync(home!, {
            type: 'question',
            title: 'Zamknąć Przystań?',
            message: 'Masz uruchomiony stół. Zamknięcie aplikacji zakończy jego sesję.',
            buttons: ['Wróć do aplikacji', 'Zamknij aplikację'],
            defaultId: 0,
            cancelId: 0,
          }) === 0
        ) {
          event.preventDefault();
          return;
        }
        if (!quitting) {
          event.preventDefault();
          app.quit();
        }
      });
    })
    .catch((e) => {
      if (test) console.error(`Nie można uruchomić profilu testowego: ${errorText(e)}`);
      else
        dialog.showErrorBox(
          'Nie można uruchomić Przystani',
          `${errorText(e)}\nDane pozostają w folderze aplikacji. Spróbuj uruchomić program ponownie.`,
        );
      app.exit(1);
    });
  app.on('before-quit', (event) => {
    if (quitting) return;
    event.preventDefault();
    quitting = true;
    void Promise.allSettled([serial, updater.close()])
      .catch(() => {})
      .then(async () => {
        for (const key of guests.keys()) await leaveGuest(key);
        navigator?.close();
        return Promise.allSettled([
          ...[...games.entries()].map(async ([id, g]) => {
            await stopServer(g.server);
            try {
              await checkpoint(store, id, g.server.engine.state);
            } catch (e) {
              if (swap) throw e;
              console.error(`Nie zapisano końcowej kopii kampanii: ${errorText(e)}`);
            }
          }),
          ...(library ? [stopServer(library)] : []),
        ]);
      })
      .then(async (results) => {
        if (swap) {
          const ok = results.every((r) => r.status === 'fulfilled');
          try {
            await swap(ok);
            if (!ok) throw Error('Zapis nie powiódł się.');
          } catch {
            dialog.showErrorBox(
              'Przerwano aktualizację',
              'Nie udało się potwierdzić zapisu lub uruchomić aktualizatora. Uruchom ponownie dotychczasową wersję.',
            );
          }
        }
        app.exit(0);
      })
      .catch((e) => {
        quitting = false;
        if (swap) {
          void swap(false).catch(() => {});
          swap = undefined;
          installing = false;
          updater.state = { phase: 'blocked' };
        }
        dialog.showErrorBox('Nie udało się zapisać karty', errorText(e));
      });
  });
  app.on('window-all-closed', () => app.quit());
}
