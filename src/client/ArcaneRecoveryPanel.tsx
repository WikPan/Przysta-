import { useState } from 'react';
import { BookOpen, RotateCcw, X } from 'lucide-react';
import type { Character } from '../shared/characters';
import type { Session } from './useSession';
import { createId } from './id';
export function ArcaneRecoveryPanel({
  c,
  session,
  notify,
  close,
}: {
  c: Character;
  session: Session;
  notify: (text: string) => void;
  close: () => void;
}) {
  const [slots, setSlots] = useState<number[]>(Array(9).fill(0)),
    [busy, setBusy] = useState(false);
  const pool = c.resources.find((r) => r.id === 'arcane-recovery'),
    limit = Math.ceil(
      (c.progression?.classes.find((cl) => cl.classId === 'wizard')?.level ?? c.level) / 2,
    ),
    cost = slots.reduce((n, count, i) => n + count * (i + 1), 0);
  return (
    <section className="ability-drawer recovery-drawer" aria-label="Odzyskiwanie magii">
      <header>
        <strong>
          <BookOpen size={18} />
          <RotateCcw size={14} /> Arcane Recovery
        </strong>
        <button className="icon-button" aria-label="Zamknij Arcane Recovery" onClick={close}>
          <X size={16} />
        </button>
      </header>
      <p>
        Po krótkim odpoczynku odzyskaj sloty o łącznej sumie kręgów do <b>{limit}</b>. Nie można
        odzyskiwać kręgów 6–9. Jedno użycie na dzień.
      </p>
      <div className="recovery-slot-grid">
        {c.slots.slice(0, 5).map(
          (slot, i) =>
            slot.max > 0 && (
              <label key={i}>
                Krąg {i + 1}
                <small>
                  Dostępne {slot.remaining}/{slot.max}
                </small>
                <input
                  type="number"
                  aria-label={`Odzyskaj sloty kręgu ${i + 1}`}
                  min={0}
                  max={slot.max - slot.remaining}
                  value={slots[i]}
                  onChange={(e) =>
                    setSlots(
                      slots.map((n, j) =>
                        j === i
                          ? Math.max(
                              0,
                              Math.min(slot.max - slot.remaining, Number(e.target.value) || 0),
                            )
                          : n,
                      ),
                    )
                  }
                />
              </label>
            ),
        )}
      </div>
      <p>
        Wybrano {cost}/{limit} kręgów · użycia {pool?.remaining ?? 0}/{pool?.max ?? 1}
      </p>
      <button
        className="button primary wide"
        disabled={
          busy ||
          !pool?.remaining ||
          cost === 0 ||
          cost > limit ||
          session.snapshot!.combat.active ||
          session.status !== 'online'
        }
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          try {
            await session.request('character:manage', {
              requestId: createId(),
              characterId: c.id,
              revision: c.revision,
              kind: 'resource',
              resourceId: 'arcane-recovery',
              recoverySlots: slots,
            });
            notify('Arcane Recovery: sloty odzyskane.');
            close();
          } catch (e) {
            notify((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Odzyskaj zaznaczone sloty
      </button>
      {session.snapshot!.combat.active && (
        <small>Odzyskiwanie jest dostępne poza walką, po short rest.</small>
      )}
    </section>
  );
}
