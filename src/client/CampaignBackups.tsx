import { useState } from 'react';
import { Archive, Download, History, Upload, X } from 'lucide-react';
import type { DesktopBridge, DesktopBackup } from '../shared/desktop';
export function CampaignBackups({
  api,
  id,
  name,
  busy,
  run,
}: {
  api: DesktopBridge;
  id: string;
  name: string;
  busy: boolean;
  run: (action: () => Promise<unknown>, message?: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    [records, setRecords] = useState<DesktopBackup[]>([]);
  const load = () => api.backups(id).then(setRecords);
  return (
    <div className="campaign-backups">
      <button
        className="desktop-quiet"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            await load();
            setOpen(!open);
          })
        }
        aria-expanded={open}
        aria-label={`Kopie zapasowe ${name}`}
      >
        <Archive size={15} /> Kopie
      </button>
      {open && (
        <section className="campaign-backup-panel" aria-label={`Kopie kampanii ${name}`}>
          <header>
            <div>
              <h3>Kopie zapasowe</h3>
              <p>{name}</p>
            </div>
            <button
              className="desktop-quiet"
              aria-label="Zamknij kopie"
              onClick={() => setOpen(false)}
            >
              <X size={15} />
            </button>
          </header>
          <p>
            Mapa, portrety i cały stan stołu. Przywracanie tworzy osobną kampanię z nowymi
            zaproszeniami. Zachowujemy 10 ostatnich kopii lokalnych.
          </p>
          <div className="backup-actions">
            <button
              className="desktop-quiet"
              disabled={busy}
              onClick={() =>
                void run(async () => setRecords(await api.backup(id)), 'Utworzono kopię kampanii.')
              }
            >
              <Archive size={15} /> Utwórz kopię
            </button>
            <button
              className="desktop-quiet"
              disabled={busy}
              onClick={() =>
                void run(() => api.exportBackup(id), 'Kopia kampanii została wyeksportowana.')
              }
            >
              <Download size={15} /> Eksportuj do pliku
            </button>
          </div>
          <small>
            Eksport zawiera prywatne karty i dane kampanii. Import kopii znajdziesz obok listy
            stołów.
          </small>
          {!records.length && <p>Brak kopii. Utwórz pierwszą przed testem połączeń.</p>}
          <ul>
            {records.map((record) => (
              <li key={record.id}>
                <History size={15} />
                <span>
                  {new Date(record.createdAt).toLocaleString('pl-PL')}
                  <small>{(record.bytes / 1024 / 1024).toFixed(1)} MB</small>
                </span>
                <button
                  className="desktop-quiet"
                  disabled={busy}
                  aria-label={`Przywróć kopię ${record.id}`}
                  onClick={() =>
                    void run(async () => {
                      await api.restoreBackup(id, record.id);
                      setOpen(false);
                    }, 'Przywrócono jako osobny stół. Oryginał zachowany.')
                  }
                >
                  Przywróć jako nowy stół
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
export function ImportCampaignBackup({
  api,
  busy,
  run,
}: {
  api: DesktopBridge;
  busy: boolean;
  run: (action: () => Promise<unknown>, message?: string) => Promise<void>;
}) {
  return (
    <button
      className="desktop-quiet"
      disabled={busy}
      onClick={() => void run(() => api.importBackup(), 'Przywrócono kopię jako osobny stół.')}
    >
      <Upload size={15} /> Przywróć kopię z pliku
    </button>
  );
}
