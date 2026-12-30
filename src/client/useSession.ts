import { receiveSnapshots } from '../shared/snapshot-stream';
import { panelSeat } from './companion';
import {
  connectionProblem,
  SESSION_PROTOCOL,
  type ConnectionProblem,
} from '../shared/connection-diagnostics';
import type { MapPing } from '../shared/table-tools';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { cacheCharacters } from './LocalCharacters';
import type { Ack, Preview, Snapshot } from '../shared/model';

export type Status = 'loading' | 'joining' | 'online' | 'offline' | 'invalid';
export function useSession() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [credential, setCredential] = useState('');
  const [addresses, setAddresses] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState<ConnectionProblem | null>(null);
  const [ping, setPing] = useState<number | null>(null);
  const socket = useRef<Socket | null>(null);
  const ready = useRef(false);
  const pings = useRef(new Map<string, MapPing>());
  const previews = useRef(new Map<string, Preview>());

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      const seat = panelSeat();
      if (seat) {
        const value = await seat;
        if (cancelled) return;
        if (!value) {
          setStatus('invalid');
          setError('Nie udało się połączyć okien. Otwórz panel ponownie z mapy.');
          return;
        }
        setCredential(value);
        setStatus('joining');
        return;
      }
      const supplied =
        new URLSearchParams(location.search).get('join') ??
        sessionStorage.getItem('przystan:credential');
      if (supplied) {
        setCredential(supplied);
        setStatus('joining');
        return;
      }
      if (sessionStorage.getItem('przystan:invitation-invalid')) {
        const problem = connectionProblem(Error('invitation'), location.origin);
        setStatus('invalid');
        setProblem(problem);
        setError(problem.message);
        return;
      }
      try {
        const response = await fetch('/api/local-session');
        if (response.ok) {
          const local = await response.json();
          if (!cancelled) {
            setCredential(local.credential);
            setAddresses(local.addresses);
            setStatus('joining');
          }
        } else if (!cancelled) setStatus('invalid');
      } catch {
        if (!cancelled) {
          setStatus('invalid');
          const problem = connectionProblem(Error('network'), location.origin);
          setProblem(problem);
          setError(problem.message);
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!credential) return;
    const connection = io({
      auth: { credential, delta: 1, protocol: SESSION_PROTOCOL },
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnectionDelay: 700,
    });
    socket.current = connection;
    const handleSnapshot = (next: Snapshot) => {
      if (socket.current !== connection) return;
      setSnapshot(next);
      cacheCharacters(next);
      setStatus('online');
      ready.current = true;
      setError('');
      setProblem(null);
      sessionStorage.removeItem('przystan:invitation-invalid');
      sessionStorage.setItem('przystan:credential', credential);
      const current = new URL(location.href);
      if (current.searchParams.has('join')) {
        current.searchParams.delete('join');
        history.replaceState(null, '', current.pathname + current.search + current.hash);
      }
      for (const [id] of previews.current)
        if (!next.scene.tokens.some((token) => token.id === id)) previews.current.delete(id);
    };
    receiveSnapshots(connection, handleSnapshot);
    connection.on('session:probe', (acknowledge: () => void) => {
      if (typeof acknowledge === 'function') acknowledge();
    });
    connection.on('session:presence', (people: Snapshot['people']) => {
      setSnapshot((previous) => (previous ? { ...previous, people } : previous));
    });
    connection.on('scene:ping', (ping: MapPing) => {
      pings.current.set(ping.id, { ...ping, at: Date.now() });
      while (pings.current.size > 12) pings.current.delete(pings.current.keys().next().value!);
    });
    connection.on('token:preview', (preview: Preview) => {
      const previous = previews.current.get(preview.tokenId);
      if (!previous || previous.dragId !== preview.dragId || previous.seq < preview.seq)
        previews.current.set(preview.tokenId, preview);
    });
    connection.on('token:clear', ({ tokenId }: { tokenId: string }) =>
      previews.current.delete(tokenId),
    );
    connection.on('connect', () => {
      ready.current = false;
      previews.current.clear();
      setStatus('joining');
    });
    let revoked = false;
    connection.on('session:revoked', () => {
      revoked = true;
      ready.current = false;
      previews.current.clear();
      setSnapshot(null);
      setStatus('invalid');
      const problem = connectionProblem(Error('revoked'), location.origin);
      setProblem(problem);
      setError(problem.message);
      sessionStorage.setItem('przystan:invitation-invalid', '1');
      sessionStorage.removeItem('przystan:credential');
      connection.disconnect();
    });
    connection.on('disconnect', () => {
      if (revoked) return;
      ready.current = false;
      previews.current.clear();
      setStatus('offline');
      setPing(null);
      const problem = connectionProblem(Error('network'), location.origin);
      setProblem(problem);
      setError(problem.message);
    });
    connection.on('connect_error', (reason: Error) => {
      ready.current = false;
      const problem = connectionProblem(reason, location.origin);
      setProblem(problem);
      setError(problem.message);
      if (problem.terminal) {
        setStatus('invalid');
        setSnapshot(null);
        sessionStorage.setItem('przystan:invitation-invalid', '1');
        sessionStorage.removeItem('przystan:credential');
        connection.disconnect();
      } else setStatus('offline');
    });
    connection.connect();
    const timer = window.setInterval(() => {
      if (!connection.connected || !ready.current) return;
      const started = performance.now();
      connection.timeout(3000).emit('session:ping', {}, (failed: Error | null) => {
        if (!failed) setPing(Math.round(performance.now() - started));
      });
    }, 4000);
    return () => {
      ready.current = false;
      clearInterval(timer);
      connection.removeAllListeners();
      connection.disconnect();
      if (socket.current === connection) socket.current = null;
    };
  }, [credential]);

  useEffect(() => {
    if (snapshot?.me.role !== 'dm' || addresses.length) return;
    let cancelled = false;
    void fetch('/api/local-session')
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        if (!cancelled) setAddresses(result.addresses);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [snapshot?.me.role, addresses.length]);

  const request = useCallback(
    <T>(event: string, input: unknown): Promise<T> =>
      new Promise((resolve, reject) => {
        const connection = socket.current;
        if (!connection?.connected || !ready.current)
          return reject(new Error('Poczekaj na połączenie z gospodarzem.'));
        connection.timeout(5000).emit(event, input, (timeout: Error | null, result: Ack<T>) => {
          if (timeout)
            return reject(
              new Error('Brak potwierdzenia gospodarza. Sprawdź aktualny stan przed ponowieniem.'),
            );
          if (!result?.ok)
            return reject(
              new Error(
                result && 'error' in result ? result.error : 'Nie udało się wykonać działania.',
              ),
            );
          resolve(result.data);
        });
      }),
    [],
  );
  const preview = useCallback((input: Preview | Omit<Preview, 'by'>) => {
    if (socket.current?.connected && ready.current)
      socket.current.volatile.emit('token:preview', input);
  }, []);
  const sync = useCallback(async () => {
    try {
      const next = await request<Snapshot>('session:sync', {});
      previews.current.clear();
      setSnapshot(next);
      cacheCharacters(next);
    } catch {
      /* reconnection supplies an authoritative snapshot */
    }
  }, [request]);
  const join = (value: string) => {
    setError('');
    setProblem(null);
    setStatus('joining');
    if (value === credential) socket.current?.connect();
    else setCredential(value.trim());
  };
  return {
    snapshot,
    status,
    error,
    problem,
    ping,
    credential,
    addresses,
    previews,
    pings,
    request,
    preview,
    sync,
    join,
  };
}

export type Session = ReturnType<typeof useSession>;
