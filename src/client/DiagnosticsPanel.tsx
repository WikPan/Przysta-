import { Activity, Cpu, Database, Radio, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Session } from './useSession';
import type { Diagnostics } from '../shared/diagnostics';
import './diagnostics.css';

const format = (ms: number | null) =>
  ms === null ? '—' : ms.toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' ms';
function bytes(n: number) {
  const i = n >= 1048576 ? 2 : n >= 1024 ? 1 : 0;
  return (
    (n / 1024 ** i).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) +
    ' ' +
    ['B', 'KiB', 'MiB'][i]
  );
}
export function DiagnosticsPanel({ session }: { session: Session }) {
  const [report, set] = useState<Diagnostics>(),
    [error, fail] = useState(false);
  const { request, status } = session;
  useEffect(() => {
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const data = await request<Diagnostics>('session:diagnostics', {});
        if (!stopped) {
          set(data);
          fail(false);
        }
      } catch {
        if (!stopped) fail(true);
      } finally {
        if (!stopped) timer = setTimeout(refresh, 2000);
      }
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [request, status]);
  if (!report)
    return (
      <p role="status">{error ? 'Brak połączenia z serwerem. Ponawiam…' : 'Pobieram pomiary…'}</p>
    );
  const { seats, timings } = report;
  return (
    <section className="network-report">
      <header>
        <span>
          <Activity size={15} />
          {error ? 'Ostatni odczyt · ponawiam…' : 'Na żywo · co 2 s'}
        </span>
        <b>
          {seats.filter((s) => s.online).length} przy stole · Połączenia{' '}
          {seats.reduce((n, s) => n + s.windows, 0)}
        </b>
      </header>
      <div className="network-clocks">
        {(
          [
            ['compute', 'Obliczenia', Cpu],
            ['save', 'Zapis kampanii', Database],
            ['queue', 'Kolejka', Timer],
            ['broadcast', 'Rozsyłanie', Radio],
          ] as const
        ).map(([k, label, Icon]) => {
          const t = timings[k];
          return (
            <article key={k}>
              <span>
                <Icon size={15} />
                {label}
              </span>
              <strong>{t.count ? format(t.mean) : '—'}</strong>
              <small>
                {t.count
                  ? 'P95 ' + format(t.p95) + ' · ostatnio ' + format(t.last)
                  : 'Brak pomiarów'}
              </small>
            </article>
          );
        })}
      </div>
      <p>
        Średnia z maks. 100 ostatnich pomiarów. P95 to czas, w którym mieści się 95% wyników.
        Rozsyłanie obejmuje przygotowanie danych i zlecenie wysyłki.
      </p>
      <div className="network-scroll">
        <table aria-label="Połączenia uczestników">
          <thead>
            <tr>
              {[
                'Uczestnik',
                'Ping',
                'Wahania',
                'Brak odpowiedzi',
                'Rozłączenia',
                'Do MG',
                'Od MG',
                'Łącznie',
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {seats.map((s) => (
              <tr key={s.id}>
                <th>
                  <i className={s.online ? 'connected' : ''} />
                  {s.name}
                  <small>{s.online ? s.windows + ' poł.' : 'Offline'}</small>
                </th>
                <td className={s.ping === null ? '' : s.ping > 150 ? 'slow' : 'quick'}>
                  {format(s.ping)}
                </td>
                <td>{format(s.jitter)}</td>
                <td>{s.probes ? s.misses + ' / ' + s.probes : '—'}</td>
                <td>{s.disconnects}</td>
                <td>{bytes(s.rxRate)}/s</td>
                <td>{bytes(s.txRate)}/s</td>
                <td>{bytes(s.rx + s.tx)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Ping z ostatniej udanej próby. Wahania pokazują średnią zmianę pingu w tym samym połączeniu.
        Brak odpowiedzi po 3 s liczymy w ostatnich 30 próbach. Rozłączenie oznacza utratę ostatniego
        połączenia osoby, również przy wyjściu.
      </p>
      <p>
        Transfer Socket.IO ze wszystkich okien, średnio przez 5 s i łącznie od startu serwera. Bez
        plików HTTP i narzutu VPN.
      </p>
    </section>
  );
}
