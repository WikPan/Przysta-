import { useState, useEffect, useRef } from 'react';
import { Feather, Move, RotateCcw, Focus, Skull, Scaling, FlaskConical } from 'lucide-react';
import type { Token } from '../shared/model';
import type { Session } from './useSession';
import type { Character } from '../shared/characters';
import { materialsFor } from '../shared/character-extras';
import { createId } from './id';
import './table-tools.css';

const sizes = {
  tiny: 'Tiny',
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  huge: 'Huge',
  gargantuan: 'Gargantuan',
};
export function FormControls({
  token,
  card,
  session,
  notify,
}: {
  token: Token;
  card: Character;
  session: Session;
  notify: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [height, setHeight] = useState(String(token.altitude ?? 0));
  useEffect(() => setHeight(String(token.altitude ?? 0)), [token.altitude, token.flying]);
  const update = async (value: object) => {
    setBusy(true);
    try {
      await session.request('token:form', { tokenId: token.id, requestId: createId(), ...value });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const master = session.snapshot!.scene.tokens.find((t) => t.id === card.summon?.parentId);
  return (
    <section className="token-form" aria-label="Lot i rozmiar">
      <strong>{token.name}</strong>
      {token.flying && (
        <form
          className="flight-height"
          onSubmit={(e) => {
            e.preventDefault();
            void update({ altitude: Number(height) });
          }}
        >
          <label>
            Wysokość (stopy)
            <input
              type="number"
              required
              min={0}
              max={5000}
              step={1}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </label>
          <button disabled={busy}>Ustaw</button>
        </form>
      )}
      {card.summon && (
        <small>
          <Skull size={14} /> {master?.name ?? 'Przywołanie'}{' '}
          {card.undeadControl?.controlled &&
            (card.undeadControl.permanent
              ? ' · trwała kontrola'
              : ' · ' + Math.ceil(card.undeadControl.remainingMinutes / 60) + ' h kontroli')}
        </small>
      )}
      {card.concentration && (
        <small>
          <Focus size={14} /> Koncentracja · {card.concentration}
        </small>
      )}
      <div>
        <button
          type="button"
          aria-label="Lot naturalny"
          aria-pressed={!!token.naturalFlight}
          disabled={busy}
          onClick={() => void update({ naturalFlight: !token.naturalFlight })}
        >
          <Feather size={15} />
          {token.naturalFlight ? 'Lecę' : 'Lot'}
        </button>
        <label>
          <Scaling size={15} />
          <select
            aria-label="Rozmiar na mapie"
            disabled={busy}
            value={token.declaredSize ?? ''}
            onChange={(e) => void update({ declaredSize: e.target.value || null })}
          >
            <option value="">Karta · {sizes[card.size]}</option>
            {Object.entries(sizes).map(([v, name]) => (
              <option key={v} value={v}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <small>
        {card.flight.active ? 'Aktywny lot z karty. ' : ''}Lot naturalny omija teren. Rozmiar bazowy
        zmienia obrys pionka. Uzgodnij z DM.
      </small>
    </section>
  );
}

export function Pouch({ card }: { card: Character }) {
  const components = card.inventory.filter((i) => i.location === 'components' && i.quantity > 0);
  const spells = card.spells.filter((s) => s.materials.length);
  return (
    <section className="pouch-summary" aria-label="Zapas składników">
      <strong>
        <FlaskConical size={17} />{' '}
        {card.componentMode === 'pouch'
          ? 'Sakwa'
          : card.componentMode === 'focus'
            ? 'Fokus'
            : 'Składniki'}{' '}
        · {components.reduce((n, i) => n + i.quantity, 0)} szt.
      </strong>
      <small>
        {card.componentMode === 'pouch' || card.componentMode === 'focus'
          ? 'Zwykłe składniki M są zapewnione. '
          : 'Sprawdź wymagania M. '}
        Kosztowne składniki, narzędzia i zapasy sprawdzamy osobno.
      </small>
      {spells.map((sp) => {
        const check = materialsFor(card, sp, sp.level);
        return (
          <div key={sp.id} className={check.possible ? 'ready' : 'missing'}>
            <b>{sp.name}</b>
            <span>
              {!check.possible
                ? check.missing.join(' · ')
                : check.maxCasts === null
                  ? 'Gotowe'
                  : 'Pozostało użyć · ' + check.maxCasts}
            </span>
          </div>
        );
      })}
    </section>
  );
}

export function PanelGrip() {
  const handle = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const panel = () =>
    handle.current!.closest<HTMLElement>('.quick-dock,.combat-checks,.cast-composer')!;
  const reset = () => {
    const p = panel();
    for (const k of ['left', 'right', 'top', 'bottom', 'width', 'height'])
      p.style.removeProperty(k);
  };
  function move(x: number, y: number) {
    const p = panel(),
      parent = p.offsetParent as HTMLElement;
    if (!parent) return;
    const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
    Object.assign(p.style, {
      right: 'auto',
      bottom: 'auto',
      left: clamp(x, parent.clientWidth - p.offsetWidth) + 'px',
      top: clamp(y, parent.clientHeight - p.offsetHeight) + 'px',
    });
  }
  useEffect(() => {
    const p = panel();
    const root = p.offsetParent;
    if (!root) return;
    const observer = new ResizeObserver(() => {
      if (p.style.left) move(p.offsetLeft, p.offsetTop);
    });
    observer.observe(root);
    observer.observe(p);
    return () => observer.disconnect();
  }, []);
  return (
    <span className="panel-grip">
      <button
        ref={handle}
        type="button"
        aria-label="Przesuń okno"
        title="Przeciągnij lub użyj strzałek. Zmień rozmiar za prawy dolny róg."
        onPointerDown={(e) => {
          const p = panel();
          drag.current = { x: e.clientX - p.offsetLeft, y: e.clientY - p.offsetTop };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current) move(e.clientX - drag.current.x, e.clientY - drag.current.y);
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (!e.key.startsWith('Arrow')) return;
          e.preventDefault();
          const p = panel();
          move(
            p.offsetLeft + (e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0),
            p.offsetTop + (e.key === 'ArrowDown' ? 16 : e.key === 'ArrowUp' ? -16 : 0),
          );
        }}
      >
        <Move size={15} />
      </button>
      <button
        type="button"
        aria-label="Przywróć układ okna"
        title="Przywróć układ okna"
        onClick={reset}
      >
        <RotateCcw size={14} />
      </button>
    </span>
  );
}
