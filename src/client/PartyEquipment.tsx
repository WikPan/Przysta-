import type { Snapshot } from '../shared/model';
import { itemActive } from '../shared/character-extras';
export function PartyEquipment({ snapshot }: { snapshot: Snapshot }) {
  return (
    <details className="party-equipment">
      <summary>Ekwipunek i dostrojenie</summary>
      {snapshot.characters
        .filter((c) => !c.summon && !c.familiar)
        .map((c) => {
          const attuned = c.inventory.filter(
            (i) => i.requiresAttunement && i.attuned && i.quantity > 0,
          );
          const equipment = c.inventory.filter((i) => i.quantity > 0 && (i.equipped || i.attuned));
          return (
            <article key={c.id}>
              <header>
                <strong>{c.name}</strong>
                <b>{attuned.length}/3</b>
              </header>
              <small>{snapshot.people.find((p) => p.id === c.ownerId)?.name ?? 'Prowadzący'}</small>
              {equipment.length ? (
                <ul>
                  {equipment.map((i) => (
                    <li key={i.id}>
                      <span>{i.name}</span>
                      <small>
                        {i.attuned ? 'Dostrojony · ' : ''}
                        {itemActive(i)
                          ? 'Aktywny'
                          : i.equipped
                            ? 'Brak dostrojenia'
                            : 'Niewyposażony'}
                        {i.charges ? ` · ${i.charges.remaining}/${i.charges.max}` : ''}
                        {i.spellStoring
                          ? ` · ${i.spellStoring.spells.reduce((n, s) => n + s.slotLevel, 0)}/${i.spellStoring.capacity} kręgów`
                          : ''}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Brak wyposażonych lub dostrojonych przedmiotów.</p>
              )}
            </article>
          );
        })}
    </details>
  );
}
