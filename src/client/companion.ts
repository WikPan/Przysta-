import { createId } from './id';
import type { CastIntent } from '../shared/combat';
import type { CreatureEntry } from './CreaturePalette';

const query = new URLSearchParams(globalThis.location?.search);
const linked = query.get('detached') === '1' && query.has('pair');
const reload = performance.getEntriesByType('navigation')[0] as
  PerformanceNavigationTiming | undefined;
const pair = linked
  ? query.get('pair')!
  : (reload?.type === 'reload' && sessionStorage.getItem('przystan:map')) || createId();
if (!linked && globalThis.location) sessionStorage.setItem('przystan:map', pair);
export type Selection =
  { kind: 'cast'; intent: CastIntent } | { kind: 'place'; id: string; repeat: boolean };
const channel = () => new BroadcastChannel('przystan:map:' + pair);

// Electron creates isolated BrowserWindows, so opener and cloned tab storage are not guaranteed.
// Exchange the seat once, over a separate random channel. No invitation in history or referrers.
export function openPanel(
  view: string,
  character: string | null,
  credential: string,
  notify: (s: string) => void,
  ready: () => void,
  kind?: string,
) {
  if (typeof BroadcastChannel === 'undefined') {
    notify('Ta przeglądarka nie obsługuje połączenia okien.');
    return;
  }
  const url = new URL('/', location.origin),
    ticket = createId();
  url.searchParams.set('detached', '1');
  url.searchParams.set('pair', pair);
  url.searchParams.set('view', view);
  if (character) url.searchParams.set('character', character);
  if (kind) url.searchParams.set('kind', kind);
  url.hash = 'panel=' + ticket;
  const handshake = new BroadcastChannel('przystan:panel:' + ticket);
  const timer = setTimeout(() => {
    handshake.close();
    notify('Brak odpowiedzi drugiego okna. Sprawdź, czy przeglądarka zezwala na wyskakujące okna.');
  }, 15000);
  handshake.onmessage = ({ data }) => {
    if (data !== 'ready') return;
    handshake.postMessage({ credential });
    clearTimeout(timer);
    handshake.close();
    ready();
  };
  window.open(url.toString(), '_blank', 'popup,width=1120,height=900');
}
let pending: Promise<string> | undefined;
export function panelSeat() {
  if (!linked) return;
  const ticket = new URLSearchParams(location.hash.slice(1)).get('panel');
  if (!ticket) return pending;
  history.replaceState(null, '', location.pathname + location.search);
  pending = new Promise<string>((resolve) => {
    const port = new BroadcastChannel('przystan:panel:' + ticket);
    const timer = setTimeout(() => {
      port.close();
      resolve('');
    }, 14000);
    port.onmessage = ({ data }) => {
      if (typeof data?.credential === 'string') {
        clearTimeout(timer);
        port.close();
        resolve(data.credential);
      }
    };
    port.postMessage('ready');
  });
  return pending;
}
export function listenToPanel(me: string, accept: (value: Selection) => boolean) {
  if (linked || typeof BroadcastChannel === 'undefined') return;
  const port = channel();
  port.onmessage = ({ data }) => {
    if (data?.seat !== me || !data.selection || typeof data.id !== 'string') return;
    port.postMessage({ ack: data.id, ok: accept(data.selection) });
  };
  return () => port.close();
}
export function sendToMap(seat: string, selection: Selection, notify: (s: string) => void) {
  if (!linked || typeof BroadcastChannel === 'undefined') {
    notify('Otwórz to okno ponownie z mapy stołu.');
    return;
  }
  const port = channel(),
    id = createId();
  const timer = setTimeout(() => {
    port.close();
    notify('Mapa nie odpowiada. Otwórz panel ponownie z głównego okna.');
  }, 3000);
  port.onmessage = ({ data }) => {
    if (data?.ack !== id) return;
    clearTimeout(timer);
    port.close();
    notify(
      !data.ok
        ? 'Mapa nie przyjęła wyboru. Sprawdź połączenie i uprawnienia.'
        : selection.kind === 'place'
          ? 'Wskaż pole w oknie mapy.'
          : 'Wybierz cel i potwierdź akcję w oknie mapy.',
    );
  };
  port.postMessage({ seat, id, selection });
}
export function startCreatureDrag(transfer: DataTransfer, entry: CreatureEntry) {
  transfer.effectAllowed = 'copy';
  transfer.setData('application/x-przystan-creature', JSON.stringify({ pair, id: entry.id }));
}
export const droppedId = (data: { pair?: string; id?: string }) =>
  data?.pair === pair ? data.id : undefined;
