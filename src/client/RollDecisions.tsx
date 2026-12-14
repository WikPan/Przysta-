import { useState } from 'react';
import type { Session } from './useSession';
import { createId } from './id';
export function RollDecisions({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const s = session.snapshot!,
    pending = s.chat.filter(
      (e) =>
        e.roll?.review?.status === 'pending' &&
        (s.me.role === 'dm' ||
          s.characters.some((c) => c.id === e.roll?.review?.actorId && c.ownerId === s.me.id)),
    ),
    [busy, setBusy] = useState(false);
  const send = async (entryId: string, kind: string, index = 0) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request('dice:review', { requestId: createId(), entryId, kind, index });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!pending.length) return null;
  return (
    <section className="roll-decisions" aria-label="Decyzje o rzutach">
      <header>
        <strong>Wyniki do zatwierdzenia</strong>
        <span>{pending.length}</span>
      </header>
      {pending.map((entry) => {
        const roll = entry.roll!,
          review = roll.review!,
          c = s.characters.find((c) => c.id === review.actorId),
          can = !!c && (s.me.role === 'dm' || c.ownerId === s.me.id),
          lucky = c?.resources.find((r) => r.id === 'lucky');
        return (
          <article key={entry.id}>
            <small>
              {c?.name ?? s.scene.tokens.find((t) => t.id === review.actorId)?.name ?? entry.author}{' '}
              · {roll.label ?? entry.text}
            </small>
            <strong>{roll.result}</strong>
            <span>{review.replacement ?? roll.formula}</span>
            {can ? (
              <>
                <div className="candidate-dice">
                  {review.candidates.map((value, i) => (
                    <button
                      key={i}
                      disabled={busy || !review.luckyUsed}
                      aria-label={`Zachowaj kość ${i + 1}: ${value}`}
                      className={review.natural === value ? 'chosen' : ''}
                      onClick={() => void send(entry.id, 'choose', i)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <div className="decision-buttons">
                  {!!c?.resources.some((r) => r.id === 'indomitable' && r.remaining) &&
                    ((review.checkId &&
                      s.combat.checks.some(
                        (ch) => ch.id === review.checkId && ch.success === false,
                      )) ||
                      (review.deathSave &&
                        review.natural !== 20 &&
                        (review.natural === 1 || roll.result < 10))) && (
                      <button
                        disabled={
                          busy || review.indomitableUsed || review.luckyUsed || !!review.replacement
                        }
                        onClick={() => void send(entry.id, 'indomitable')}
                      >
                        Indomitable · przerzuć save
                      </button>
                    )}
                  <button disabled={busy} onClick={() => void send(entry.id, 'accept')}>
                    Przyjmij wynik
                  </button>
                  {!!lucky && (
                    <button
                      disabled={
                        busy ||
                        !lucky.remaining ||
                        review.luckyUsed ||
                        !!review.indomitableUsed ||
                        !!review.replacement
                      }
                      onClick={() => void send(entry.id, 'lucky')}
                    >
                      Lucky · {lucky.remaining}/{lucky.max}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p>Czeka na decyzję gracza / DM-a.</p>
            )}
          </article>
        );
      })}
    </section>
  );
}
