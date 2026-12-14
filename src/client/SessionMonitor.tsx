import { Users, Wifi, WifiOff, Shield } from 'lucide-react';
import { Inspect } from './Inspect';
import type { Snapshot } from '../shared/model';

export function SessionMonitor({ snapshot }: { snapshot: Snapshot }) {
  const people = snapshot.people,
    online = people.filter((p) => p.online);
  return (
    <Inspect
      className="session-monitor"
      label="Monitor połączeń"
      content={
        <div className="session-presence">
          <h3>Uczestnicy sesji</h3>
          <p>
            {online.length} / {people.length} połączonych ·{' '}
            {online.filter((p) => p.role === 'player').length} graczy
          </p>
          <ul>
            {people.map((p) => (
              <li key={p.id}>
                <span className={`presence ${p.online ? 'online' : ''}`} />
                <div>
                  <strong>
                    {p.name}
                    {p.id === snapshot.me.id && <small> · Ty</small>}
                  </strong>
                  <small>
                    {p.role === 'dm' ? (
                      <>
                        <Shield size={10} /> Prowadzący
                      </>
                    ) : (
                      'Gracz'
                    )}
                  </small>
                </div>
                <span className="presence-status">
                  {p.online ? <Wifi size={13} /> : <WifiOff size={13} />}
                  {p.online ? 'Online' : 'Offline'}
                  {p.online && p.latencyMs !== undefined && <small>~{p.latencyMs} ms</small>}
                </span>
              </li>
            ))}
          </ul>
          <small>
            Opóźnienie mierzone na żywo. Kilka okien tej samej osoby to nadal jeden uczestnik.
          </small>
        </div>
      }
    >
      <Users size={15} />
      <span>{online.length}</span>
      <span className="monitor-caption">Przy stole</span>
    </Inspect>
  );
}
