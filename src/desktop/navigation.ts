import { BrowserWindow, WebContentsView } from 'electron';
import type { DesktopNavigation } from '../shared/desktop';
type Route = {
  key: string;
  url: string;
  title: string;
  kind: DesktopNavigation['kind'];
  local: boolean;
  partition: string;
};
export class DesktopNavigator {
  private routes = new Map<string, { route: Route; view: WebContentsView }>();
  private history: string[] = [];
  private status = '';
  constructor(
    private window: BrowserWindow,
    private preload: string,
    private trusted: Set<number>,
    private popup: (url: string, partition: string) => void,
    private leave: (key: string) => Promise<void>,
  ) {
    window.on('resize', () => this.layout());
  }
  state(): DesktopNavigation {
    const route = this.routes.get(this.history.at(-1) ?? '')?.route;
    return {
      active: !!route,
      kind: route?.kind ?? 'home',
      title: route?.title ?? 'Start',
      status: this.status,
    };
  }
  private publish() {
    if (!this.window.isDestroyed())
      this.window.webContents.send('desktop:navigation', this.state());
  }
  private layout() {
    const [width, height] = this.window.getContentSize();
    for (const { view } of this.routes.values())
      view.setBounds({ x: 0, y: 48, width, height: Math.max(1, height - 48) });
  }
  async open(route: Route) {
    let entry = this.routes.get(route.key);
    if (!entry) {
      const view = new WebContentsView({
        webPreferences: {
          ...(route.local ? { preload: this.preload } : {}),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
          partition: route.partition,
        },
      });
      entry = { route, view };
      this.routes.set(route.key, entry);
      const contents = view.webContents,
        id = contents.id,
        origin = new URL(route.url).origin;
      if (route.local) this.trusted.add(id);
      contents.once('destroyed', () => this.trusted.delete(id));
      contents.session.setPermissionRequestHandler((_w, _p, callback) => callback(false));
      contents.setWindowOpenHandler(({ url }) => {
        try {
          if (new URL(url).origin === origin) this.popup(url, route.partition);
        } catch {}
        return { action: 'deny' };
      });
      contents.on('will-navigate', (e, url) => {
        if (new URL(url).origin !== origin) e.preventDefault();
      });
      contents.on('will-redirect', (e, url) => {
        if (new URL(url).origin !== origin) e.preventDefault();
      });
      this.window.contentView.addChildView(view);
      view.setVisible(false);
      try {
        await contents.loadURL(route.url);
      } catch (e) {
        this.routes.delete(route.key);
        this.window.contentView.removeChildView(view);
        contents.close();
        throw Error('Nie można otworzyć widoku. Sprawdź połączenie ze stołem.');
      }
    }
    if (this.history.at(-1) !== route.key) this.history.push(route.key);
    this.status = '';
    this.display();
  }
  async back(all = false) {
    const key = this.history.at(-1);
    if (key) {
      await this.leave(key);
      if (key.startsWith('guest:')) {
        const entry = this.routes.get(key);
        if (entry) {
          this.window.contentView.removeChildView(entry.view);
          entry.view.webContents.close();
          this.routes.delete(key);
        }
      }
    }
    if (all) {
      for (const other of [...this.history].reverse()) if (other !== key) await this.leave(other);
      this.history = [];
    } else this.history.pop();
    this.history = this.history.filter((k) => this.routes.has(k));
    this.status = '';
    this.display();
  }
  private display() {
    const active = this.history.at(-1);
    for (const [key, { view }] of this.routes) view.setVisible(key === active);
    this.layout();
    this.routes.get(active ?? '')?.view.webContents.focus();
    this.publish();
  }
  notify(status: string) {
    this.status = status;
    this.publish();
  }
  close() {
    for (const { view } of this.routes.values())
      if (!view.webContents.isDestroyed()) view.webContents.close();
    this.routes.clear();
  }
}
