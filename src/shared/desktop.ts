export type DesktopNavigation = {
  active: boolean;
  kind: 'home' | 'library' | 'table' | 'guest';
  title: string;
  status: string;
};
export type DesktopCampaign = {
  backupWarning?: string;
  id: string;
  name: string;
  createdAt: string;
  lastOpened: string | null;
  running: boolean;
};
export type DesktopToken = { id: string; name: string; url: string };
export type DesktopState = {
  version: string;
  runtimeDirectory?: string;
  processId?: number;
  profileId: string;
  navigation?: DesktopNavigation;
  dataDirectory: string;
  legacyAvailable: boolean;
  campaigns: DesktopCampaign[];
  tokens: DesktopToken[];
  characters: { id: string; name: string; className: string; level: number }[];
};
export type DesktopBackup = { id: string; createdAt: string; bytes: number };
export type UpdateStatus = {
  phase:
    | 'checking'
    | 'available'
    | 'offline'
    | 'current'
    | 'downloading'
    | 'ready'
    | 'failed'
    | 'installing'
    | 'blocked';
  version?: string;
  percent?: number;
};
export type DesktopBridge = {
  update: (action: 'status' | 'check' | 'download' | 'show') => Promise<UpdateStatus>;
  backups: (id: string) => Promise<DesktopBackup[]>;
  backup: (id: string) => Promise<DesktopBackup[]>;
  exportBackup: (id: string) => Promise<boolean>;
  restoreBackup: (id: string, backupId: string) => Promise<string>;
  importBackup: () => Promise<string | null>;
  state: () => Promise<DesktopState>;
  finishTest: () => Promise<void>;
  owners: (id: string) => Promise<{ id: string; name: string }[]>;
  create: (name: string) => Promise<string>;
  open: (id: string) => Promise<void>;
  back: (home?: boolean) => Promise<void>;
  onNavigation: (listener: (value: DesktopNavigation) => void) => () => void;
  join: (invitation: string, characterId?: string) => Promise<void>;
  library: (category: string) => Promise<void>;
  importCampaign: () => Promise<string | null>;
  importTokens: () => Promise<void>;
  tokenData: (id: string) => Promise<string>;
  collect: (id: string) => Promise<number>;
  copyCharacter: (campaignId: string, characterId: string, ownerId: string) => Promise<void>;
  folder: () => Promise<void>;
};
declare global {
  interface Window {
    przystanDesktop?: DesktopBridge;
  }
}
