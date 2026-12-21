import { ArcaneSigil } from './ArcaneSigil';
import { ancestryCasting } from '../shared/ancestry';
import { QuickUtilities } from './QuickUtilities';
import { PanelGrip } from './TableTools';
import { invocationFor } from '../shared/invocation-spells';
import { useEffect, useState } from 'react';
import { BookOpen, X, Zap } from 'lucide-react';
import { attackBonus, signed, spellAttack } from '../shared/characters';
import type { RollMode } from '../shared/model';
import type { Session } from './useSession';
import { createId } from './id';
import type { CastIntent } from '../shared/combat';
import { materialsFor } from '../shared/character-extras';

export function QuickActionDock({
  session,
  selected,
  close,
  manage,
  notify,
  onIntent,
}: {
  session: Session;
  selected: string | null;
  close: () => void;
  manage: (id: string) => void;
  notify: (text: string) => void;
  onIntent: (value: CastIntent) => void;
}) {
  const chars = session.snapshot!.characters;
  const [chosen, setChosen] = useState(selected ?? '');
  useEffect(() => {
    setChosen(selected ?? '');
  }, [selected]);
  const c = chars.find((c) => c.id === chosen) ?? chars[0];
  const [section, setSection] = useState('pinned');
  const [mode, setMode] = useState<RollMode>('normal');
  const [slots, setSlots] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const send = async (event: string, args: object) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request(event, { ...args, requestId: createId() });
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const disabled = busy || session.status !== 'online';
  return (
    <section className="quick-dock" aria-label="Okno szybkich akcji">
      <div className="quick-dock-heading">
        <Zap size={16} />
        <strong>Szybkie akcje</strong>
        <PanelGrip />
        <button className="icon-button" aria-label="Zamknij szybkie akcje" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {c ? (
        <>
          <select
            aria-label="Postać w szybkich akcjach"
            value={c.id}
            onChange={(e) => setChosen(e.target.value)}
          >
            {chars.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="sheet-modes" role="group" aria-label="Tryb szybkich akcji">
            {(['normal', 'advantage', 'disadvantage'] as const).map((m) => (
              <button key={m} className={m === mode ? 'active' : ''} onClick={() => setMode(m)}>
                {m === 'normal' ? 'Normalnie' : m === 'advantage' ? 'Advantage' : 'Disadvantage'}
              </button>
            ))}
          </div>
          <nav className="quick-section-tabs segmented" aria-label="Zakładki szybkich akcji">
            <button
              className={section === 'pinned' ? 'active' : ''}
              onClick={() => setSection('pinned')}
            >
              Przypięte
            </button>
            <button
              className={section === 'other' ? 'active' : ''}
              onClick={() => setSection('other')}
            >
              Akcje i przedmioty
            </button>
          </nav>
          {section === 'other' && (
            <QuickUtilities c={c} session={session} notify={notify} onIntent={onIntent} />
          )}
          {section === 'pinned' && (
            <>
              {c.weapons
                .filter((w) => c.pinned.includes(`weapon:${w.id}`))
                .map((w) => (
                  <div className="quick-action" key={w.id}>
                    <ArcaneSigil
                      identity={w.id}
                      motif={/kostur|staff/i.test(w.name) ? 'staff' : w.ranged ? 'arrow' : 'sword'}
                      label={w.name}
                      tag="gold"
                    />
                    <div>
                      <strong>{w.name}</strong>
                      <small>
                        Atak {signed(attackBonus(c, w))} · {w.range}
                      </small>
                    </div>
                    <button
                      className="button secondary"
                      disabled={disabled || !w.equipped}
                      onClick={() =>
                        onIntent({
                          characterId: c.id,
                          kind: 'weapon',
                          key: w.id,
                          mode,
                        })
                      }
                    >
                      Atakuj
                    </button>
                  </div>
                ))}
              {c.spells
                .filter((s) => c.pinned.includes(`spell:${s.id}`))
                .map((s) => {
                  const level = s.level ? Math.max(s.level, slots[s.id] ?? s.level) : 0;
                  const remaining =
                    s.id.endsWith(':ancestry') && ancestryCasting(c, s.id)?.daily
                      ? (c.resources.find(
                          (r) => r.id === `ancestry:${ancestryCasting(c, s.id)!.id}`,
                        )?.remaining ?? 0)
                      : invocationFor(c, s.id)
                        ? Infinity
                        : level
                          ? c.slots[level - 1].remaining
                          : Infinity;
                  return (
                    <div className="quick-action" key={s.id}>
                      <BookOpen size={15} />
                      <div>
                        <strong>{s.name}</strong>
                        <small>
                          {s.castingTime} ·{' '}
                          {s.kind === 'attack'
                            ? `atak ${signed(spellAttack(c))}`
                            : s.level
                              ? `poziom ${s.level}`
                              : 'cantrip'}
                        </small>
                      </div>
                      <button
                        className="button secondary"
                        disabled={
                          disabled ||
                          (!s.prepared && s.level > 0) ||
                          (!remaining &&
                            !(c.pactSlots.remaining && c.pactSlots.level >= s.level)) ||
                          !materialsFor(
                            c,
                            invocationFor(c, s.id)?.[3]
                              ? { ...s, materials: [], components: '' }
                              : s,
                            level,
                          ).possible
                        }
                        onClick={() =>
                          onIntent({
                            characterId: c.id,
                            kind: 'spell',
                            key: s.id,
                            slotLevel: level,
                            mode,
                          })
                        }
                      >
                        Rzuć
                      </button>
                      {s.level > 0 && (
                        <select
                          aria-label={`Szybki slot ${s.name}`}
                          value={level}
                          onChange={(e) =>
                            setSlots((v) => ({ ...v, [s.id]: Number(e.target.value) }))
                          }
                        >
                          {c.slots.map((slot, i) =>
                            i + 1 >= s.level && (slot.max > 0 || i + 1 === s.level) ? (
                              <option value={i + 1} key={i}>
                                Slot {i + 1} · pozostało {slot.remaining}/{slot.max}
                              </option>
                            ) : null,
                          )}
                        </select>
                      )}
                    </div>
                  );
                })}
              {session
                .snapshot!.chat.filter((e) => e.action?.characterId === c.id && !e.action.resolved)
                .slice(-2)
                .map((e) => (
                  <button
                    key={e.id}
                    className="chat-damage"
                    disabled={disabled}
                    onClick={() =>
                      void send('character:damage', { characterId: c.id, entryId: e.id })
                    }
                  >
                    Obrażenia: {e.action!.label}
                    {e.action!.critical ? ' · krytyk' : ''}
                  </button>
                ))}
            </>
          )}
          <p className="field-note">Trafienie i skutki potwierdź z DM-em.</p>
          <button className="text-button" onClick={() => manage(c.id)}>
            Zarządzaj przypiętymi akcjami →
          </button>
        </>
      ) : (
        <>
          <p className="field-note">Stwórz kartę postaci, aby przypinać akcje.</p>
          <button className="text-button" onClick={() => manage('')}>
            Otwórz karty postaci →
          </button>
        </>
      )}
    </section>
  );
}
