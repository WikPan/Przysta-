import { startCreatureDrag } from './companion';
import { useState } from 'react';
import { X, MousePointer2, Copy, PawPrint } from 'lucide-react';
import { creatureCatalog } from '../shared/creature-catalog';
import type { Campaign } from '../shared/model';
import type { Session } from './useSession';
export type CreatureEntry = Campaign['compendium'][number];
export function CreaturePalette({
  session,
  place,
  close,
  embedded = false,
}: {
  session: Session;
  place: (entry: CreatureEntry, repeat: boolean) => void;
  close: () => void;
  embedded?: boolean;
}) {
  const [query, setQuery] = useState(''),
    [scope, setScope] = useState('own'),
    [repeat, setRepeat] = useState(false),
    s = session.snapshot!;
  const values = [
    ...(scope === 'all' ? creatureCatalog : []),
    ...(s.compendium ?? []).filter(
      (e) => e.kind === 'creature' && (scope === 'all' || e.ownerId === s.me.id),
    ),
  ].filter((e) => e.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className="creature-palette" aria-label="Paleta przeciwników">
      <header>
        <PawPrint size={17} />
        <strong>Przeciwnicy na mapę</strong>
        {!embedded && (
          <button className="icon-button" aria-label="Zamknij paletę przeciwników" onClick={close}>
            <X size={15} />
          </button>
        )}
      </header>
      <input
        aria-label="Szukaj przeciwnika na mapę"
        placeholder="Kobold, goblin, własny potwór…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="segmented">
        <button className={scope === 'own' ? 'active' : ''} onClick={() => setScope('own')}>
          Moje kompendium
        </button>
        <button className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>
          Wszystkie szablony
        </button>
      </div>
      <div className="segmented">
        <button className={!repeat ? 'active' : ''} onClick={() => setRepeat(false)}>
          <MousePointer2 size={12} /> Jeden
        </button>
        <button className={repeat ? 'active' : ''} onClick={() => setRepeat(true)}>
          <Copy size={12} /> Wiele
        </button>
      </div>
      <p>Przeciągnij na mapę lub wybierz wzorzec i kliknij pole. Esc kończy rozmieszczanie.</p>
      <div className="creature-palette-list">
        {values.map((e) => (
          <button
            key={e.id}
            draggable
            onDragStart={(event) => {
              startCreatureDrag(event.dataTransfer, e);
              event.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => place(e, repeat)}
          >
            <span className="creature-stamp">
              <PawPrint size={17} />
            </span>
            <span>
              <b>{e.name}</b>
              <small>
                {String(e.data.hp)} HP · KP {String(e.data.ac)} ·{' '}
                {e.ownerId === s.me.id ? 'prywatny wzorzec' : 'biblioteka'}
              </small>
            </span>
            <span>↗</span>
          </button>
        ))}
      </div>
      {!values.length && (
        <p>
          Twoje wzorce zapiszesz w Kompendium → Przeciwnicy. Gotowe przykłady są w „Wszystkie
          szablony”.
        </p>
      )}
    </section>
  );
}
