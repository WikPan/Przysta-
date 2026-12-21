import './mind-rings.css';
import { spellTagNames } from '../shared/spell-tags';
import { mentalKinds, type MentalKind } from '../shared/mind-ward';
import { useState } from 'react';
import type { Character } from '../shared/characters';
import { itemActive, type InventoryItem } from '../shared/character-extras';
import type { Session } from './useSession';
import { createId } from './id';
export function MindRingControls({
  c,
  item,
  session,
  notify,
}: {
  c: Character;
  item: InventoryItem;
  session: Session;
  notify: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [sender, setSender] = useState(''),
    [kind, setKind] = useState<MentalKind>('mind-reading');
  if (!item.features.some((f) => f.enabled && f.mindShielding)) return null;
  const active = itemActive(item) && c.lifeState !== 'dead' && !c.wildShape;
  const act = async (ringMode: string, more: object = {}) => {
    setBusy(true);
    try {
      await session.request('character:manage', {
        requestId: createId(),
        kind: 'mindRing',
        characterId: c.id,
        itemId: item.id,
        ringMode,
        ...more,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="mind-ring-controls">
      <summary>
        Osłona umysłu · pierścień {item.mindState?.invisible ? 'niewidoczny' : 'widoczny'}
      </summary>
      <p>
        Chroni przed magicznym odczytem myśli, wykrywaniem kłamstw, charakteru i typu istoty. Nie
        daje odporności na obrażenia psychiczne ani zauroczenie.
      </p>
      <button disabled={busy || !active} onClick={() => void act('invisible')}>
        Ukryj / pokaż pierścień · akcja
      </button>
      <label>
        Nadawca telepatii
        <select
          aria-label="Nadawca telepatii"
          value={sender}
          onChange={(e) => setSender(e.target.value)}
        >
          <option value="">Wybierz jednostkę</option>
          {session.snapshot!.scene.tokens.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button secondary"
        disabled={busy || !active || !sender}
        onClick={() =>
          void act('consent', {
            targetId: sender,
            allowed: !item.mindState?.allowedSenders.includes(sender),
          })
        }
      >
        {item.mindState?.allowedSenders.includes(sender) ? 'Cofnij zgodę' : 'Zezwól na telepatię'}
      </button>
      {session.snapshot!.me.role === 'dm' && (
        <label>
          Próba oddziaływania
          <select
            aria-label="Próba oddziaływania na umysł"
            value={kind}
            onChange={(e) => setKind(e.target.value as MentalKind)}
          >
            {mentalKinds.map((k) => (
              <option key={k} value={k}>
                {spellTagNames[k] ?? k}
              </option>
            ))}
          </select>
          <button
            className="button secondary"
            disabled={busy || !active || (kind === 'telepathy' && !sender)}
            onClick={() => void act('probe', { mentalKind: kind, targetId: sender })}
          >
            Sprawdź osłonę · wynik w dzienniku
          </button>
        </label>
      )}
      <p>
        Dusza: {item.mindState?.soul?.name ?? 'brak'}. Zajętego pierścienia nie można nadpisać; jego
        dusza może kontaktować się z noszącym mimo braku zgody.
      </p>
      {item.mindState?.soul &&
        (session.snapshot!.me.role === 'dm' ||
          item.mindState.soul.ownerId === session.snapshot!.me.id) && (
          <button disabled={busy} onClick={() => void act('depart')}>
            Dusza odchodzi w zaświaty
          </button>
        )}
    </details>
  );
}
