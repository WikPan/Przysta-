import {Media} from './Media';
import { startCreatureDrag } from './companion';
import { useState } from 'react';
import { Map, ArrowUpRight } from 'lucide-react';
import { CreaturePalette, type CreatureEntry } from './CreaturePalette';
import type { Session } from './useSession';
export function SideLibrary({
  session,
  place,
  applyMap,
  open,
}: {
  session: Session;
  place: (entry: CreatureEntry, repeat: boolean) => void;
  applyMap: (entry: CreatureEntry) => void;
  open: () => void;
}) {
  const [kind, setKind] = useState('creature'),
    s = session.snapshot!,
    maps = (s.compendium ?? []).filter((e) => e.kind === 'map' && e.ownerId === s.me.id);
  return (
    <section className="side-library" aria-label="Podręczne kompendium DM-a">
      <div className="segmented">
        <button className={kind === 'creature' ? 'active' : ''} onClick={() => setKind('creature')}>
          Potwory
        </button>
        <button className={kind === 'map' ? 'active' : ''} onClick={() => setKind('map')}>
          Mapy
        </button>
      </div>
      {kind === 'creature' ? (
        <CreaturePalette embedded session={session} place={place} close={() => setKind('map')} />
      ) : (
        <>
          <p>
            Przeciągnij mapę na stół albo kliknij, aby zmienić scenę. Zmiana jest dostępna poza
            walką.
          </p>
          {maps.map((e) => (
            <button
              key={e.id}
              className="map-template"
              draggable
              onDragStart={(event) => {
                startCreatureDrag(event.dataTransfer, e);
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => applyMap(e)}
            >
              {typeof e.data.mapUrl === 'string' ? (
                <Media src={e.data.mapUrl} alt="" />
              ) : (
                <Map size={24} />
              )}
              <span>{e.name}</span>
            </button>
          ))}
          {!maps.length && <p>Dodaj mapy w swoim kompendium.</p>}
        </>
      )}
      <button className="text-button" onClick={open}>
        <ArrowUpRight size={14} /> Otwórz pełne kompendium
      </button>
    </section>
  );
}
