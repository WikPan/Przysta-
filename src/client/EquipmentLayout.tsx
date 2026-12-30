import {Media} from './Media';
import { ItemSigil } from './ArcaneSigil';
import { UserRound, Shield, Sword, Gem, Backpack } from 'lucide-react';
import { carryingLoad } from '../shared/equipment';
import { inventoryItemSchema, itemActive, armorParts } from '../shared/character-extras';
import './equipment-overview.css';
import type { Character } from '../shared/characters';
import { equipmentSlots, type InventoryItem, effectiveBonuses } from '../shared/character-extras';
export function ItemWearFields({
  item,
  change,
}: {
  item: InventoryItem;
  change: (i: InventoryItem) => void;
}) {
  return (
    <div className="wear-fields">
      <label>
        Miejsce wyposażenia
        <select
          aria-label="Miejsce wyposażenia"
          value={item.slot ?? ''}
          onChange={(e) =>
            change({ ...item, slot: (e.target.value || undefined) as InventoryItem['slot'] })
          }
        >
          <option value="">Dowolne / w plecaku</option>
          {equipmentSlots.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="check-line">
        <input
          type="checkbox"
          checked={item.requiresAttunement ?? false}
          onChange={(e) =>
            change({ ...item, requiresAttunement: e.target.checked, attuned: false })
          }
        />
        Wymaga dostrojenia
      </label>
    </div>
  );
}
export function EquipmentLayout({
  character: c,
  save,
  busy,
}: {
  character: Character;
  save: (c: Character) => Promise<boolean>;
  busy: boolean;
}) {
  const wearables = [
    ...c.inventory,
    ...c.weapons
      .filter((w) => !c.inventory.some((i) => i.id === w.id))
      .map((w) =>
        inventoryItemSchema.parse({
          id: w.id,
          name: w.name,
          category: 'weapon',
          location: 'equipment',
          quantity: 1,
          equipped: w.equipped,
          weight: 0,
        }),
      ),
  ];
  const load = carryingLoad(c);
  const rings = c.inventory.filter(
    (i) =>
      i.slot?.startsWith('ring-') && i.equipped && i.quantity > 0 && i.location === 'equipment',
  );
  const attuned = c.inventory.filter((i) => i.requiresAttunement && i.attuned && i.quantity > 0);
  return (
    <section className="equipment-layout" aria-label="Założone wyposażenie">
      <header>
        <h3>Założone wyposażenie</h3>
        <strong>Dostrojenie {attuned.length}/3</strong>
      </header>
      <div className="equipment-load" role="group" aria-label="Obciążenie postaci">
        <span>
          <Backpack size={16} /> Ładunek{' '}
          <b>
            {load.weight.toFixed(1)} / {load.capacity} lb
          </b>
        </span>
        <meter
          min={0}
          max={Math.max(1, load.capacity)}
          value={Math.min(load.weight, Math.max(1, load.capacity))}
        />
        <small>
          {load.overloaded ? 'Przekroczony udźwig — ustal ruch z DM.' : 'Podstawowy udźwig'} ·
          pchanie / ciągnięcie / podnoszenie: {load.pushDragLift} lb. Bez wariantu obciążenia i
          ciężaru monet.
        </small>
      </div>
      <div className="equipment-paperdoll overview-paperdoll">
        <div className="equipment-avatar">
          {c.portrait ? (
            <Media src={c.portrait} alt="Portret postaci" />
          ) : (
            <UserRound size={100} strokeWidth={0.8} />
          )}
          <strong>{c.name}</strong>
          <span>Na postaci</span>
        </div>
        <div className="equipment-slot-grid">
          {equipmentSlots
            .filter(([slot]) => !slot.startsWith('ring-'))
            .map(([slot, name]) => {
              const current = wearables.find(
                (i) =>
                  i.slot === slot &&
                  i.equipped &&
                  !i.stowedAt &&
                  i.quantity > 0 &&
                  i.location === 'equipment',
              );
              return (
                <label key={slot}>
                  <span>
                    {['main-hand', 'off-hand'].includes(slot) ? (
                      <Sword size={14} />
                    ) : (
                      <Shield size={14} />
                    )}{' '}
                    {name}
                  </span>
                  <select
                    aria-label={`Wyposażenie: ${name}`}
                    disabled={busy}
                    value={current?.id ?? ''}
                    onChange={(e) =>
                      void save({
                        ...c,
                        inventory: (wearables.some(
                          (w) => w.id === e.target.value && !c.inventory.some((i) => i.id === w.id),
                        )
                          ? [...c.inventory, wearables.find((w) => w.id === e.target.value)!]
                          : c.inventory
                        ).map((i) =>
                          i.id === e.target.value
                            ? {
                                ...i,
                                slot,
                                equipped: true,
                                stowedAt: undefined,
                                location: 'equipment',
                              }
                            : i.slot === slot
                              ? { ...i, equipped: false }
                              : i,
                        ),
                      })
                    }
                  >
                    <option value="">Puste</option>
                    {wearables
                      .filter(
                        (i) =>
                          i.quantity > 0 &&
                          !['potion', 'component', 'ammunition'].includes(i.category ?? ''),
                      )
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                  </select>
                  {current && (
                    <small className={itemActive(current) ? 'gear-active' : ''}>
                      {itemActive(current)
                        ? 'Założony · aktywny'
                        : 'Nieaktywny · wymaga dostrojenia'}
                      {current.armorProfile ? ` · bazowa KP ${current.armorProfile.base}` : ''}
                    </small>
                  )}
                </label>
              );
            })}
        </div>
      </div>
      <section className="equipment-rings" aria-label="Pierścienie">
        <h4>
          <Gem size={16} /> Pierścienie{' '}
          <small>Bez limitu dwóch miejsc; dostrojenie nadal maks. 3.</small>
        </h4>
        {rings.map((item) => (
          <div key={item.id}>
            <span>
              <ItemSigil item={item} />
              {item.name}
              <small>{itemActive(item) ? 'Aktywny' : 'Wymaga dostrojenia'}</small>
            </span>
            <button
              className="text-button"
              disabled={busy}
              onClick={() =>
                void save({
                  ...c,
                  inventory: c.inventory.map((i) =>
                    i.id === item.id ? { ...i, equipped: false } : i,
                  ),
                })
              }
            >
              Zdejmij {item.name}
            </button>
          </div>
        ))}
        <select
          aria-label="Załóż kolejny pierścień"
          disabled={busy}
          value=""
          onChange={(e) => {
            if (e.target.value)
              void save({
                ...c,
                inventory: c.inventory.map((i) =>
                  i.id === e.target.value
                    ? {
                        ...i,
                        slot: 'ring-left',
                        equipped: true,
                        stowedAt: undefined,
                        location: 'equipment',
                      }
                    : i,
                ),
              });
          }}
        >
          <option value="">Załóż pierścień…</option>
          {c.inventory
            .filter(
              (i) =>
                i.quantity > 0 &&
                !rings.some((r) => r.id === i.id) &&
                (i.slot?.startsWith('ring-') ||
                  i.tags?.includes('ring') ||
                  /ring|pierścień/i.test(i.name)),
            )
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
        </select>
      </section>
      {c.weapons.some((w) => !c.inventory.some((i) => i.id === w.id)) && (
        <p className="field-note">
          Broń z karty:{' '}
          {c.weapons
            .filter((w) => !c.inventory.some((i) => i.id === w.id))
            .map((w) => w.name)
            .join(', ')}
          . Wybierz ją w polu ręki, aby połączyć z ekwipunkiem; uzupełnij jej masę w edytorze
          przedmiotu.
        </p>
      )}
      <details className="equipment-stowed">
        <summary>
          <Sword size={16} /> Broń przy pasie i na plecach
        </summary>
        <p>
          Schowana broń pozostaje w ekwipunku, lecz nie jest gotowa do ataku ani nie daje bonusów
          wyposażenia. Wybierz rękę powyżej, aby ją dobyć.
        </p>
        {c.inventory
          .filter(
            (i) =>
              i.quantity > 0 && (i.category === 'weapon' || c.weapons.some((w) => w.id === i.id)),
          )
          .map((item) => (
            <label key={item.id}>
              {item.name}
              <select
                aria-label={`Przechowywanie: ${item.name}`}
                disabled={busy}
                value={item.equipped ? 'ready' : (item.stowedAt ?? 'backpack')}
                onChange={(e) => {
                  const where = e.target.value;
                  if (where === 'ready') return;
                  void save({
                    ...c,
                    inventory: c.inventory.map((i) =>
                      i.id === item.id
                        ? {
                            ...i,
                            equipped: false,
                            location: where === 'backpack' ? 'backpack' : 'equipment',
                            stowedAt: where === 'backpack' ? undefined : (where as 'belt' | 'back'),
                          }
                        : i,
                    ),
                  });
                }}
              >
                <option value="ready" disabled>
                  Gotowa / założona
                </option>
                <option value="belt">Przy pasie</option>
                <option value="back">Na plecach</option>
                <option value="backpack">W plecaku</option>
              </select>
            </label>
          ))}
      </details>
      <div className="attunement-list">
        {c.inventory
          .filter((i) => i.requiresAttunement && i.quantity > 0)
          .map((i) => (
            <label key={i.id}>
              <input
                type="checkbox"
                checked={i.attuned}
                disabled={busy || (!i.attuned && attuned.length >= 3)}
                onChange={(e) =>
                  void save({
                    ...c,
                    inventory: c.inventory.map((v) =>
                      v.id === i.id ? { ...v, attuned: e.target.checked } : v,
                    ),
                  })
                }
              />
              {i.name}
              <small>
                {i.attuned
                  ? itemActive(i)
                    ? 'Dostrojony i założony'
                    : 'Dostrojony · w plecaku'
                  : 'Wymaga dostrojenia'}
              </small>
            </label>
          ))}
      </div>
      <p className="field-note">
        Bonusy wymagające dostrojenia działają po dostrojeniu i założeniu. Limit: trzy przedmioty.
      </p>
      <details className="equipment-ac">
        <summary>Skąd pochodzi klasa pancerza?</summary>
        {armorParts(c).map((part, index) => (
          <div key={index}>
            {part.label}: {part.value}
          </div>
        ))}
      </details>
      <div className="equipment-bonuses">
        {effectiveBonuses(c)
          .filter((b) => b.source !== 'Własny bonus')
          .map((b, i) => (
            <span key={i}>
              {b.source}: {b.label} {b.value >= 0 ? '+' : ''}
              {b.value}
            </span>
          ))}
      </div>
    </section>
  );
}
