import { rollFaces, rollArithmetic } from '../shared/roll-presentation';
import { useEffect, useRef, useState } from 'react';
import { Dices, X } from 'lucide-react';
import type { Session } from './useSession';
import { createId } from './id';
import type { ChatEntry } from '../shared/model';
import { usePreferences } from './Preferences';
export function DiceConsole({
  session,
  notify,
}: {
  session: Session;
  notify: (value: string) => void;
}) {
  const [expression, setExpression] = useState('3d6'),
    [count, setCount] = useState(1),
    [busy, setBusy] = useState(false);
  const roll = async (value: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request('dice:custom', { requestId: createId(), expression: value });
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="dice-console">
      <div className="dice-console-top">
        <span>
          <Dices size={13} /> Dowolne kości
        </span>
        <input
          aria-label="Liczba kości"
          type="number"
          min={1}
          max={100}
          value={count}
          onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value))))}
        />
      </div>
      <div className="dice-types">
        {[4, 6, 8, 10, 12, 20, 100].map((sides) => (
          <button
            key={sides}
            className={`die-${sides}`}
            aria-label={`Rzuć ${count}d${sides}`}
            disabled={busy || session.status !== 'online'}
            onClick={() => {
              setExpression(`${count}d${sides}`);
              void roll(`${count}d${sides}`);
            }}
          >
            d{sides}
          </button>
        ))}
      </div>
      <form
        className="dice-expression"
        onSubmit={(e) => {
          e.preventDefault();
          void roll(expression);
        }}
      >
        <input
          aria-label="Formuła rzutu"
          placeholder="3d6 + 2"
          maxLength={100}
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
        />
        <button type="submit" disabled={busy || session.status !== 'online'}>
          Rzuć
        </button>
      </form>
    </div>
  );
}
function MiniRoll({
  entry,
  session,
  remaining,
  dismiss,
}: {
  entry: ChatEntry;
  session: Session;
  remaining: number;
  dismiss: () => void;
}) {
  const r = entry.roll!,
    faces = rollFaces(entry);
  return (
    <aside
      className="roll-animation mini-roll"
      role="status"
      aria-label="Wynik rzutu"
      data-entry={entry.id}
    >
      <header>
        <span>
          {session.snapshot?.scene.tokens.find((t) => t.id === r.review?.actorId)?.name ??
            entry.author}
        </span>
        <small>{remaining > 0 ? `+${remaining} w kolejce` : 'Rzut kością'}</small>
        <button className="icon-button" aria-label="Ukryj animację rzutu" onClick={dismiss}>
          <X size={13} />
        </button>
      </header>
      <strong className="mini-roll-title">{r.label ?? entry.text}</strong>
      <div className="mini-roll-body">
        <div className="mini-roll-dice" aria-label="Wyniki poszczególnych kości">
          {faces.slice(0, 4).map((face, i) => (
            <span
              className={`mini-die die-${face.sides} ${face.kept ? '' : 'discarded'}`}
              data-damage={face.type}
              key={i}
              title={`${face.negative ? 'Odejmowane · ' : ''}d${face.sides}: ${face.value}${face.kept ? '' : ' · odrzucona'}`}
            >
              <svg viewBox="0 0 64 68" aria-hidden="true">
                <path d="M32 2 59 17 59 50 32 66 5 50 5 17Z" />
                <path
                  className="die-facets"
                  d="m32 2-17 43h34L32 2M5 17l10 28L5 50m54-33L49 45l10 5M32 66 15 45m17 21 17-21"
                />
              </svg>
              <b>{face.value}</b>
              <small>d{face.sides}</small>
            </span>
          ))}
          {faces.length > 4 && (
            <small className="extra-dice">
              +{faces.length - 4} kości
              <br />
              szczegóły w rzutach
            </small>
          )}
        </div>
        <div className="mini-roll-total">
          <small>Suma</small>
          <b>{r.result}</b>
        </div>
      </div>
      <footer>
        <span>
          {r.mode === 'normal'
            ? 'Normalnie'
            : r.mode === 'advantage'
              ? 'Advantage'
              : 'Disadvantage'}
        </span>
        <b>{rollArithmetic(entry)}</b>
      </footer>
    </aside>
  );
}
export function RollAnimation({ session }: { session: Session }) {
  const { value: preferences } = usePreferences();
  const [queue, setQueue] = useState<ChatEntry[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const snapshot = session.snapshot;
  useEffect(() => {
    if (!snapshot) {
      seen.current = null;
      setQueue([]);
      return;
    }
    const rolls = snapshot.chat.filter((entry) => entry.roll);
    if (!seen.current) {
      seen.current = new Set(rolls.map((entry) => entry.id));
      return;
    }
    const fresh = rolls.filter((entry) => !seen.current!.has(entry.id));
    seen.current = new Set(rolls.map((entry) => entry.id));
    if (!preferences.animations) {
      setQueue([]);
      return;
    }
    const isVisible = (entry: ChatEntry) =>
      preferences.otherRolls ||
      entry.author === snapshot.me.name ||
      snapshot.characters.some(
        (c) =>
          c.ownerId === snapshot.me.id &&
          (c.id === entry.roll?.review?.actorId || c.name === entry.author),
      );
    const visible = fresh.filter((entry) => {
      const id = entry.roll?.review?.actorId ?? entry.actors?.[0];
      const token = snapshot.scene.tokens.find((t) => t.id === id);
      return (
        isVisible(entry) &&
        !(
          token?.kind === 'creature' &&
          !token.summoned &&
          (token.ownerId === null ||
            snapshot.people.some((p) => p.role === 'dm' && p.id === token.ownerId))
        )
      );
    });
    setQueue((prior) => {
      const retained = prior
        .filter(isVisible)
        .map((entry) => rolls.find((r) => r.id === entry.id) ?? entry);
      if (
        !visible.length &&
        retained.length === prior.length &&
        retained.every((entry, i) => entry === prior[i])
      )
        return prior;
      return retained.length
        ? [retained[0], ...retained.slice(1).concat(visible).slice(-7)]
        : visible.slice(-8);
    });
  }, [snapshot?.chat, snapshot?.me.id, !!snapshot, preferences.animations, preferences.otherRolls]);
  const active = queue[0];
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setQueue((prior) => prior.slice(1)), 3800);
    return () => clearTimeout(timer);
  }, [active?.id]);
  if (!active || !preferences.animations) return null;
  return (
    <MiniRoll
      key={active.id}
      entry={active}
      session={session}
      remaining={queue.length - 1}
      dismiss={() => setQueue((prior) => prior.slice(1))}
    />
  );
}
