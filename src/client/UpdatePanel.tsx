import { useEffect, useState } from 'react';
import { Download, FolderOpen, RefreshCw } from 'lucide-react';
import type { UpdateStatus } from '../shared/desktop';
export function UpdatePanel() {
  const [status, set] = useState<UpdateStatus>({ phase: 'checking' });
  const { phase, version, percent } = status;
  const active = phase === 'checking' || phase === 'downloading' || phase === 'installing';
  useEffect(() => {
    let alive = true;
    const poll = () =>
      window
        .przystanDesktop!.update('status')
        .then((v) => {
          if (alive) set(v);
        })
        .catch(() => {
          if (alive) set({ phase: 'offline' });
        });
    void poll();
    const timer = active ? setInterval(poll, 500) : undefined;
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [active]);
  const action =
    phase === 'ready' || phase === 'blocked'
      ? 'show'
      : phase === 'available' || phase === 'failed'
        ? 'download'
        : 'check';
  const Icon = action === 'show' ? FolderOpen : action === 'download' ? Download : RefreshCw;
  const label = {
    checking: 'Sprawdzam GitHub…',
    offline: 'Sprawdź ponownie',
    current: 'Sprawdź aktualizacje',
    available: 'Aktualizuj do ' + version,
    installing: 'Ponowne uruchamianie…',
    blocked: 'Pokaż plik EXE',
    downloading: 'Pobieranie · ' + percent + '%',
    failed: 'Ponów pobieranie',
    ready: 'Pokaż plik EXE',
  }[phase];
  const note = {
    checking: '',
    offline: 'Nie udało się sprawdzić wersji.',
    current: 'Wersja aktualna',
    available: 'Po aktualizacji gra uruchomi się ponownie.',
    installing: 'Zapisuję dane i sprawdzam plik.',
    blocked: 'Nie udało się przygotować automatycznej podmiany. Zamknij grę i uruchom pobrany EXE.',
    downloading: 'Przystań ' + version,
    failed: 'Sprawdź połączenie, wolne miejsce i dostęp do folderu gry.',
    ready: 'Plik zweryfikowany. Zamknij grę i uruchom nowy EXE. Zapisy zostają na komputerze.',
  }[phase];
  return (
    <section className="desktop-update" aria-label="Aktualizacje">
      <span role="status">{note}</span>
      {phase === 'downloading' && <progress value={percent} max={100} />}
      <button
        disabled={active}
        onClick={() =>
          void window
            .przystanDesktop!.update(action)
            .then(set)
            .catch(() => set({ phase: 'offline' }))
        }
      >
        <Icon size={15} />
        {label}
      </button>
    </section>
  );
}
