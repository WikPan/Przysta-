import { abilityScore, bonusTotal } from '../shared/character-extras.js';
import { useState } from 'react';
import { FlaskConical, Footprints, PackageOpen, ArrowUpRight } from 'lucide-react';
import type { Character } from '../shared/characters';
import type { CastIntent } from '../shared/combat';
import type { Session } from './useSession';
import { SpecialActions } from './EncounterTools';
import { createId } from './id';
export function QuickUtilities({
  c,
  session,
  notify,
  onIntent,
}: {
  c: Character;
  session: Session;
  notify: (m: string) => void;
  onIntent: (i: CastIntent) => void;
}) {
  const [tab, setTab] = useState('actions'),
    [busy, setBusy] = useState(false),
    s = session.snapshot!;
  const send = async (value: object) => {
    setBusy(true);
    try {
      await session.request('character:action', {
        requestId: createId(),
        characterId: c.id,
        mode: 'normal',
        ...value,
        combatRevision: s.combat.active ? s.combat.revision : undefined,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const potions = c.inventory.filter(
      (i) =>
        !i.inactiveDose &&
        i.quantity > 0 &&
        (i.category === 'potion' || i.tags?.includes('potion') || i.consumable),
    ),
    throws = c.inventory.filter((i) => i.quantity > 0 && i.tags?.includes('improvised'));
  return (
    <section className="quick-utilities" aria-label="Akcje dodatkowe postaci">
      <nav className="segmented" aria-label="Rodzaj akcji dodatkowej">
        {[
          ['actions', 'Akcje', Footprints],
          ['potions', 'Mikstury', FlaskConical],
          ['throw', 'Rzut przedmiotem', PackageOpen],
        ].map(([key, title, Icon]) => (
          <button
            key={String(key)}
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(String(key))}
          >
            {typeof Icon !== 'string' && <Icon size={14} />}
            <span>{String(title)}</span>
          </button>
        ))}
      </nav>
      {tab === 'actions' && (
        <>
          <SpecialActions intent={onIntent} session={session} character={c} notify={notify} />
          <div className="jump-card">
            <ArrowUpRight size={19} />
            <div>
              <b>Skok w dal</b>
              <small>
                Z miejsca:{' '}
                {((abilityScore(c, 'str') * Math.max(1, bonusTotal(c, 'jumpMultiplier'))) / 2) *
                  (s.combat.actors.find((a) => a.id === c.id)?.windStep ? 2 : 1)}{' '}
                stóp · z rozbiegu:{' '}
                {abilityScore(c, 'str') *
                  Math.max(1, bonusTotal(c, 'jumpMultiplier')) *
                  (s.combat.actors.find((a) => a.id === c.id)?.windStep ? 2 : 1)}{' '}
                stóp
              </small>
              <p>
                Skok zużywa ruch. Rozbieg wymaga wcześniejszych 10 stóp. Przeszkody i lądowanie
                ocenia DM.
              </p>
            </div>
            <div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void send({ kind: 'special', key: 'jump', standing: true })}
              >
                Z miejsca
              </button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void send({ kind: 'special', key: 'jump', standing: false })}
              >
                Z rozbiegu
              </button>
              {c.jumpMode && (
                <button
                  className="text-button"
                  onClick={() => void send({ kind: 'special', key: 'jump-cancel' })}
                >
                  Anuluj skok
                </button>
              )}
            </div>
            {c.jumpMode && (
              <p role="status">
                Przeciągnij token na miejsce lądowania. Silnik sprawdzi dystans i pozostały ruch.
              </p>
            )}
          </div>
        </>
      )}
      {tab === 'potions' && (
        <div className="utility-items">
          {potions.map((i) => (
            <article key={i.id}>
              <FlaskConical size={18} />
              <div>
                <b>{i.name}</b>
                <small>
                  {i.quantity} szt. ·{' '}
                  {i.consumable?.rounds
                    ? i.consumable.rounds + ' rund'
                    : (i.consumable?.expression ?? 'Szczególny efekt: DM')}{' '}
                  ·{' '}
                  {i.consumable?.cost === 'bonus'
                    ? 'bonus akcja'
                    : i.consumable?.cost === 'free'
                      ? 'bez akcji'
                      : 'akcja'}
                </small>
              </div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void send({ kind: 'item', key: i.id })}
              >
                Użyj {i.name}
              </button>
            </article>
          ))}
          {!potions.length && (
            <p className="empty-panel">
              W plecaku nie ma mikstur ani przedmiotów użytkowych. Dodaj je w ekwipunku lub kup w
              sklepie.
            </p>
          )}
        </div>
      )}
      {tab === 'throw' && (
        <div className="utility-items">
          {throws.map((i) => (
            <article key={i.id}>
              <PackageOpen size={18} />
              <div>
                <b>{i.name}</b>
                <small>
                  {i.quantity} szt. · STR · {i.tags?.includes('handaxe') ? '1d6' : '1d4'} · 20/60
                  stóp · atak
                </small>
              </div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  onIntent({
                    kind: 'weapon',
                    key: `improvised:${i.id}`,
                    characterId: c.id,
                    improvisedItemId: i.id,
                  })
                }
              >
                Rzuć {i.name}
              </button>
            </article>
          ))}
          {!throws.length && (
            <p className="empty-panel">
              Oznacz wybrany przedmiot tagiem „improvised” w edytorze ekwipunku. Przydatność
              przedmiotu do rzutu zatwierdza DM.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
