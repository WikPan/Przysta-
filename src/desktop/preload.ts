import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge } from '../shared/desktop';
const invoke = (command: string, ...args: unknown[]) =>
  ipcRenderer.invoke('desktop:command', command, ...args);
const api: DesktopBridge = {
  update: (action) => invoke('update', action),
  backups: (id) => invoke('backup:list', id),
  backup: (id) => invoke('backup:create', id),
  exportBackup: (id) => invoke('backup:export', id),
  restoreBackup: (id, backupId) => invoke('backup:restore', id, backupId),
  importBackup: () => invoke('backup:import'),
  state: () => invoke('state'),
  finishTest: () => invoke('test:quit'),
  back: (home) => invoke('back', !!home),
  onNavigation: (listener) => {
    const handler = (_event: unknown, value: import('../shared/desktop').DesktopNavigation) =>
      listener(value);
    ipcRenderer.on('desktop:navigation', handler);
    return () => ipcRenderer.removeListener('desktop:navigation', handler);
  },
  owners: (id) => invoke('owners', id),
  create: (name) => invoke('create', name),
  open: (id) => invoke('open', id),
  join: (url, characterId) => invoke('join', url, characterId ?? ''),
  library: (kind) => invoke('library', kind),
  importCampaign: () => invoke('import'),
  importTokens: () => invoke('tokens'),
  tokenData: (id) => invoke('tokenData', id),
  collect: (id) => invoke('collect', id),
  copyCharacter: (id, c, owner) => invoke('copyCharacter', id, c, owner),
  folder: () => invoke('folder'),
};
contextBridge.exposeInMainWorld('przystanDesktop', api);
