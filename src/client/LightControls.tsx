import { WardActions } from './WardControls';
import { TravelActions } from './TravelControls';
import { StrikeActions } from './StrikeControls';
import { DoseActions } from './DoseControls';
import { reactors } from '../shared/charge-reactions';
import { useState } from 'react';
import { Sun } from 'lucide-react';
import type { Session } from './useSession';
import { createId } from './id';
import type { Character } from '../shared/characters';
import { activeBenefitItems } from '../shared/character-extras';
import { lightRule, itemLit, lightText, lightCosts } from '../shared/item-light';
export function LightControls({
  session,
  c,
  notify,
}: {
  session: Session;
  c: Character;
  notify: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  async function activate(
    kind: string,
    itemId = '',
    targetId = '',
    zonePoint?: { x: number; y: number },
  ) {
    setBusy(true);
    try {
      await session.request('character:manage', {
        requestId: createId(),
        kind,
        itemId,
        targetId,
        zonePoint,
        characterId: c.id,
        revision: c.revision,
      });
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (c.plane)
    return (
      <div>
        Plan · {c.plane.name}
        {session.snapshot?.me.role === 'dm' && (
          <button type="button" disabled={busy} onClick={() => activate('returnPlane')}>
            Przywróć na mapę
          </button>
        )}
      </div>
    );
  return (
    <>
      <WardActions session={session} c={c} notify={notify} />
      <TravelActions key={c.id} session={session} c={c} notify={notify} />
      {session.snapshot?.combat.concentrations
        .filter((k) => k.actorId === c.id && k.area && k.moveZoneFeet)
        .map((k) => (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            key={k.id}
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('zone-pick', {
                  detail: (p: { x: number; y: number }) =>
                    void activate('directPower', '', k.id, p),
                }),
              );
              notify('Kliknij nowe położenie strefy na mapie. Esc anuluje ruch.');
            }}
          >
            Przesuń · {k.label} · akcja · {k.moveZoneFeet} stóp
          </button>
        ))}
      <StrikeActions session={session} c={c} notify={notify} />
      <DoseActions c={c} session={session} notify={notify} />
      {c.inventory
        .filter((i) => i.planted)
        .map((i) => (
          <button
            type="button"
            key={i.id}
            disabled={busy}
            onClick={() => activate('directPower', i.id)}
          >
            Odzyskaj {i.name} · drzewo {i.planted!.x}, {i.planted!.y}
          </button>
        ))}
      {c.modifiers.some((m) => m.id === 'effect:wind-walk') && (
        <button type="button" disabled={busy} onClick={() => activate('directPower')}>
          Powrót z chmury · 1 min
        </button>
      )}
      {session.snapshot?.combat.concentrations.some(
        (k) => k.actorId === c.id && k.spellId === 'flaming-sphere',
      ) && (
        <select
          disabled={busy}
          value=""
          onChange={(e) => activate('directPower', '', e.target.value)}
        >
          <option value="" disabled>
            Taranuj kulą · bonus · 30 stóp
          </option>
          {session.snapshot.scene.tokens
            .filter((t) => t.visible)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
      )}
      {reactors(c).map(({ item, burst, pool, absorption }) => (
        <div key={item.id}>
          {absorption && (
            <small>
              Absorpcja · reakcja · {pool.remaining}/{pool.max}
            </small>
          )}
          {burst && (
            <button
              type="button"
              className="button secondary item-light"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Rozbić ' +
                      item.name +
                      '? Przedmiot zostanie zniszczony. Eksplozja w promieniu ' +
                      burst.radius +
                      ' stóp. Ryzykujesz ' +
                      burst.multiplier * 8 * pool.remaining +
                      ' obrażeń.',
                  )
                )
                  void activate('detonate', item.id);
              }}
            >
              Rozbij · {item.name} · {burst.radius} stóp
            </button>
          )}
        </div>
      ))}
      {activeBenefitItems(c).map((i) => {
        const light = lightRule(c, i);
        if (!light) return null;
        const on = itemLit(c, i);
        return (
          <button
            key={i.id}
            type="button"
            className="button secondary item-light"
            aria-pressed={on}
            title={lightText(light)}
            disabled={busy || light.cost === 'always'}
            onClick={async () => {
              setBusy(true);
              try {
                await session.request('character:manage', {
                  requestId: createId(),
                  kind: 'light',
                  revision: c.revision,
                  characterId: c.id,
                  itemId: i.id,
                });
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Sun size={16} />
            <span>
              {light.cost === 'always' ? 'Świeci' : on ? 'Zgaś' : 'Zapal'} · {i.name}
              <small>
                {light.bright} + {light.dim} stóp · {lightCosts[light.cost]}
                {light.minutes
                  ? ' · ' + Math.ceil((i.burnLeft ?? light.minutes * 10) / 10) + ' min'
                  : ''}
              </small>
            </span>
          </button>
        );
      })}
    </>
  );
}
