import { grantedInvocations } from '../shared/hit-traits';
import { ArcaneRecoveryPanel } from './ArcaneRecoveryPanel';
import { useState } from 'react';
import { BookOpen, Sparkles, Sword, WandSparkles, PanelRightClose, RotateCcw } from 'lucide-react';
import type { Character } from '../shared/characters';
import { metamagicNames, type Metamagic } from '../shared/magic';
import type { Session } from './useSession';
import { CharacterSystems } from './CharacterSystems';
import './equipment-overview.css';

export function ClassAbilityRibbon({
  c,
  session,
  notify,
  meta,
  chooseMeta,
  maneuver,
  chooseManeuver,
  repelling,
  chooseRepelling,
}: {
  c: Character;
  session: Session;
  notify: (message: string) => void;
  meta: Metamagic;
  chooseMeta: (value: Metamagic) => void;
  maneuver: string;
  chooseManeuver: (value: string) => void;
  repelling: boolean;
  chooseRepelling: (value: boolean) => void;
}) {
  const [open, setOpen] = useState(false),
    [recoveryOpen, setRecoveryOpen] = useState(false);
  const sorcery = c.resources.find((r) => r.id === 'sorcery-points');
  const superiority = c.resources.find((r) => r.id === 'superiority');
  const invocations = grantedInvocations(c);
  return (
    <aside
      className={`ability-ribbon ${open ? 'is-open' : ''}`}
      aria-label="Panel zdolności klasowych"
    >
      {c.resources.some((r) => r.id === 'arcane-recovery') && (
        <button
          className="button secondary ability-tab recovery-tab"
          aria-expanded={recoveryOpen}
          onClick={() => {
            setRecoveryOpen(!recoveryOpen);
            setOpen(false);
          }}
          title="Arcane Recovery — wybierz odzyskiwane kręgi"
        >
          <BookOpen size={18} />
          <RotateCcw size={13} /> Arcane Recovery{' '}
          <small>{c.resources.find((r) => r.id === 'arcane-recovery')?.remaining}/1</small>
        </button>
      )}
      {recoveryOpen && (
        <ArcaneRecoveryPanel
          c={c}
          session={session}
          notify={notify}
          close={() => setRecoveryOpen(false)}
        />
      )}
      <button
        className="button secondary ability-tab"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setRecoveryOpen(false);
        }}
      >
        {open ? <PanelRightClose size={16} /> : <Sparkles size={16} />} Zdolności
        {(meta !== 'none' || maneuver !== 'none' || repelling) && (
          <span className="ability-indicator" />
        )}
      </button>
      {open && (
        <div className="ability-drawer">
          <header>
            <strong>Zdolności postaci</strong>
            <small>Wybór modyfikatora nie wydaje zasobu. Koszt rozlicza zatwierdzona akcja.</small>
          </header>
          {c.progression?.classes.map((cl) => (
            <div className="ability-class-label" key={cl.classId}>
              {cl.classId} · {cl.level}
              {cl.subclassId ? ` · ${cl.subclassId}` : ''}
            </div>
          ))}
          {!!sorcery?.selections.length && (
            <details open>
              <summary>
                <WandSparkles size={16} /> Metamagia · {sorcery.remaining}/{sorcery.max} SP
              </summary>
              <p>
                Włącz opcję, a spellbook podświetli zgodne zaklęcia. Koszt zależy od wybranego
                kręgu.
              </p>
              {(Object.keys(metamagicNames) as Exclude<Metamagic, 'none'>[])
                .filter((key) => sorcery.selections.includes(metamagicNames[key]))
                .map((key) => (
                  <button
                    key={key}
                    className="ability-option"
                    aria-pressed={meta === key}
                    onClick={() => chooseMeta(meta === key ? 'none' : key)}
                  >
                    {metamagicNames[key]}
                    <small>
                      {key === 'twinned'
                        ? '1 SP / krąg (min. 1)'
                        : key === 'quickened'
                          ? '2 SP'
                          : key === 'heightened'
                            ? '3 SP'
                            : '1 SP'}
                    </small>
                  </button>
                ))}
            </details>
          )}
          {!!superiority?.selections.length && (
            <details open>
              <summary>
                <Sword size={16} /> Manewry · {superiority.remaining}/{superiority.max}
              </summary>
              {superiority.selections.map((name) => (
                <button
                  key={name}
                  className="ability-option"
                  aria-pressed={maneuver === name}
                  disabled={
                    ![
                      'Precision Attack',
                      'Trip Attack',
                      'Menacing Attack',
                      'Disarming Attack',
                      'Pushing Attack',
                    ].includes(name)
                  }
                  onClick={() => chooseManeuver(maneuver === name ? 'none' : name)}
                >
                  {name}
                  <small>1 kość przewagi</small>
                </button>
              ))}
              <small>
                Wybrany manewr pojawi się w oknie ataku; pozostałe wymagają rozliczenia z DM.
              </small>
            </details>
          )}
          {!!invocations.length && (
            <details open>
              <summary>
                <Sparkles size={16} /> Eldritch Invocations
              </summary>
              {invocations.map((name) =>
                name === 'Repelling Blast' ? (
                  <button
                    className="ability-option"
                    key={name}
                    aria-pressed={repelling}
                    onClick={() => chooseRepelling(!repelling)}
                  >
                    {name}
                    <small>Domyślnie wszystkie promienie; zmienisz przed rzutem.</small>
                  </button>
                ) : (
                  <span className="ability-passive" key={name}>
                    {name}
                    <small>
                      {['Agonizing Blast', 'Eldritch Spear', 'Thirsting Blade'].includes(name)
                        ? 'Automatycznie według warunków'
                        : 'Sprawdź opis zdolności i dostępne akcje'}
                    </small>
                  </span>
                ),
              )}
            </details>
          )}
          <details>
            <summary>
              <BookOpen size={16} /> Zasoby, regeneracja i odpoczynek
            </summary>
            <CharacterSystems c={c} session={session} notify={notify} compact />
          </details>
        </div>
      )}
    </aside>
  );
}
