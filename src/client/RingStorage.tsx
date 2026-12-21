import { useState } from 'react';
import type { Character } from '../shared/characters';
import type { InventoryItem } from '../shared/character-extras';

export type StoreRing = (
  itemId: string,
  spellId: string,
  slotLevel: number,
  source: 'spellcasting' | 'pact',
  casterId?: string,
) => Promise<unknown>;
export function RingStorage({
  item,
  character,
  characters = [character],
  busy,
  onCast,
  onStore,
}: {
  item: InventoryItem;
  character: Character;
  characters?: Character[];
  busy: boolean;
  onCast?: (spellId: string, itemId: string) => void;
  onStore?: StoreRing;
}) {
  const [casterId, setCasterId] = useState(character.id),
    [spellId, setSpellId] = useState(''),
    [level, setLevel] = useState(1),
    [source, setSource] = useState<'spellcasting' | 'pact'>('spellcasting'),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const caster = characters.find((c) => c.id === casterId) ?? character;
  const spells = caster.spells.filter((s) => s.prepared && s.level >= 1 && s.level <= item.spellStoring!.capacity);
  const selected = spells.find((s) => s.id === spellId),
    used = item.spellStoring!.spells.reduce((sum, s) => sum + s.slotLevel, 0);
  const active =
    item.equipped &&
    item.location === 'equipment' &&
    item.quantity > 0 &&
    (!item.requiresAttunement || item.attuned);
  return (
    <section className="ring-storage" aria-label={`Zaklęcia: ${item.name}`}>
      <header>
        <strong>Magazyn czarów</strong>
        <b>{used}/{item.spellStoring!.capacity} kręgów</b>
      </header>
      {item.spellStoring!.spells.map((entry) => (
        <div className="stored-spell" key={entry.id}>
          <span>
            <strong>{entry.name}</strong>
            <small>
              Krąg {entry.slotLevel} · DC {entry.saveDC} · atak {entry.attackBonus >= 0 ? '+' : ''}
              {entry.attackBonus}
              <br />
              Zapisano przez: {entry.casterName}
            </small>
          </span>
          <button
            className="button secondary"
            disabled={busy || !active}
            onClick={() => onCast?.(`stored:${entry.id}`, item.id)}
          >
            Rzuć {entry.name} z pierścienia
          </button>
        </div>
      ))}
      {!item.spellStoring!.spells.length && (
        <p>Magazyn jest pusty. Nie odnawia czarów podczas odpoczynku.</p>
      )}
      {!active && (
        <small>
          Do rzucania wyposaż i dostrój przedmiot. Załadować można również niedostrojony przedmiot.
        </small>
      )}
      {onStore && (
        <details>
          <summary>Zapisz zaklęcie · poza walką</summary>
          <div className="ring-load-form">
            {characters.length > 1 && (
              <label>
                Rzucający
                <select
                  aria-label={`Rzucający do ${item.name}`}
                  value={casterId}
                  onChange={(e) => {
                    setCasterId(e.target.value);
                    setSpellId('');
                  }}
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Zaklęcie
              <select
                aria-label={`Zaklęcie do ${item.name}`}
                value={spellId}
                onChange={(e) => {
                  setSpellId(e.target.value);
                  setLevel(spells.find((s) => s.id === e.target.value)?.level ?? 1);
                }}
              >
                <option value="">Wybierz przygotowany czar…</option>
                {spells.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · krąg {s.level}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Slot
              <select
                aria-label={`Krąg do ${item.name}`}
                value={source === 'pact' ? caster.pactSlots.level : level}
                disabled={source === 'pact'}
                onChange={(e) => setLevel(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5]
                  .filter((n) => n >= (selected?.level ?? 1) && n + used <= item.spellStoring!.capacity)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n}. krąg · {caster.slots[n - 1]?.remaining ?? 0} slotów
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Źródło
              <select value={source} onChange={(e) => setSource(e.target.value as typeof source)}>
                <option value="spellcasting">Spellcasting</option>
                {caster.pactSlots.max > 0 && (
                  <option value="pact">Pact Magic · {caster.pactSlots.level}. krąg</option>
                )}
              </select>
            </label>
            <button
              className="button secondary"
              disabled={busy || loading || !selected || used + (source === 'pact' ? caster.pactSlots.level : level) > item.spellStoring!.capacity}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  await onStore(
                    item.id,
                    spellId,
                    source === 'pact' ? caster.pactSlots.level : level,
                    source,
                    caster.id,
                  );
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setLoading(false);
                }
              }}
            >
              Zapisz · zużyj slot i składniki
            </button>
            <small>
              Czar zostaje zapisany bez wywoływania skutku. Pojemność i dostępne zasoby sprawdzi
              gospodarz.
            </small>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
