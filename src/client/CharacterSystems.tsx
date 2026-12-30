import { oathCharges } from '../shared/oaths';
import { domainPower as classPower } from '../shared/domain-powers';
import { origins } from '../shared/origins';
import { DomainPanel } from './DomainPanel';
import { ClassMeter } from './ClassMeter';
import { useState } from 'react';
import { Sparkles, Plus, X, RefreshCw, Wind } from 'lucide-react';
import type { Character } from '../shared/characters';
import type { Session } from './useSession';
import { createId } from './id';
import { classLevel } from '../shared/rule-packs';
export function CharacterSystems({
  c,
  session,
  notify,
  compact = false,
}: {
  c: Character;
  session: Session;
  notify: (text: string) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [rest, setRest] = useState<'short' | 'long' | null>(null),
    [spend, setSpend] = useState<Record<string, number>>({}),
    [resourceAmount, setResourceAmount] = useState<Record<string, number>>({}),
    [portentTarget, setPortentTarget] = useState(c.id),
    [recovery, setRecovery] = useState<number[]>(Array(9).fill(0));
  const send = async (value: object) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request('character:manage', {
        requestId: createId(),
        characterId: c.id,
        revision: c.revision,
        ...value,
      });
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className={`character-systems ${compact ? 'compact-systems' : ''}`}
      aria-label={`Zasoby i odpoczynek: ${c.name}`}
    >
      <div className="systems-heading">
        <h2>
          <Sparkles size={15} /> Zasoby i zdolności
        </h2>
        {!compact && <span>Wspólne z kartą, mapą i zapisami</span>}
      </div>
      {!compact && <DomainPanel key={c.id} c={c} session={session} notify={notify} />}
      {Number(c.domainTargets.fatigue) > 0 && <p>Frenzy · wyczerpanie {c.domainTargets.fatigue}</p>}
      {c.rage.active && (
        <div className="rage-status">
          <strong>RAGE · aktywny</strong>
          <span>
            Atak na wroga: {c.rage.attacked ? 'tak' : 'nie'} · otrzymane obrażenia:{' '}
            {c.rage.damaged ? 'tak' : 'nie'}
          </span>
          <small>
            {classLevel(c, 'barbarian') >= 15
              ? 'Persistent Rage'
              : 'Brak obu warunków kończy Rage na końcu tury.'}
          </small>
        </div>
      )}
      {c.flight.active && (
        <p className="flight-status">
          <Wind size={14} /> Lot aktywny · szybkość według źródła lotu
        </p>
      )}
      {!!c.pactSlots.max && (
        <div className="pact-resource">
          <ClassMeter id="pact" c={c} />
          <small>Krótki odpoczynek</small>
        </div>
      )}
      {c.resources.map((resource) => (
        <div className={`resource-line ${resource.active ? 'active' : ''}`} key={resource.id}>
          <div>
            {['ki', 'superiority'].includes(resource.id) ? (
              <ClassMeter c={c} id={resource.id} />
            ) : (
              <strong>{resource.name}</strong>
            )}
            <small>
              {resource.recharge === 'short'
                ? 'Short rest'
                : resource.recharge === 'long'
                  ? 'Long rest'
                  : resource.recharge === 'dawn'
                    ? 'Świt'
                    : 'Bez odnowienia'}{' '}
              ·{' '}
              {resource.cost === 'free'
                ? 'bez akcji'
                : resource.cost === 'bonus'
                  ? 'bonus akcja'
                  : resource.cost === 'reaction'
                    ? 'reakcja'
                    : 'akcja'}
            </small>
            <span>{resource.description}</span>
            {!!resource.selections.length && (
              <details>
                <summary>Wybrane opcje · {resource.selections.length}</summary>
                {resource.selections.map((value) => (
                  <p key={value}>{value}</p>
                ))}
              </details>
            )}
          </div>
          {['ki', 'superiority'].includes(resource.id) ? (
            <span />
          ) : (
            <b>
              {resource.remaining}/{resource.max === 999 ? '∞' : resource.max}
            </b>
          )}
          {resource.id === 'bardic-inspiration' ||
          oathCharges.includes(resource.id) ||
          origins.some((p) => p.pool === resource.id) ? (
            <small>Moce klasowe</small>
          ) : resource.id === 'lucky' ? (
            <small>Przy rzucie</small>
          ) : ['arcane-recovery', 'natural-recovery'].includes(resource.id) ? (
            <details>
              <summary>Odzyskaj sloty</summary>
              <small>
                {session.snapshot?.combat.active
                  ? 'Zakończ walkę i odpocznij.'
                  : 'Po krótkim odpoczynku'}{' '}
                · {recovery.reduce((sum, n, i) => sum + n * (i + 1), 0)}/
                {Math.ceil(
                  (resource.id === 'natural-recovery'
                    ? (classPower(c, 'natureRest')?.rank ?? 0)
                    : classLevel(c, 'wizard')) / 2,
                )}{' '}
                kręgów
              </small>
              {c.slots.slice(0, 5).map((slot, i) => (
                <label key={i}>
                  Krąg {i + 1} ({slot.remaining}/{slot.max})
                  <input
                    aria-label={`${resource.name} krąg ${i + 1}`}
                    type="number"
                    min={0}
                    max={slot.max - slot.remaining}
                    value={recovery[i]}
                    onChange={(e) =>
                      setRecovery(recovery.map((v, n) => (n === i ? Number(e.target.value) : v)))
                    }
                  />
                </label>
              ))}
              <button
                disabled={
                  busy ||
                  !resource.remaining ||
                  (resource.id === 'natural-recovery' && !c.turnUses.naturalRecovery) ||
                  session.snapshot?.combat.active ||
                  !recovery.some(Boolean) ||
                  recovery.reduce((sum, n, i) => sum + n * (i + 1), 0) >
                    Math.ceil(
                      (resource.id === 'natural-recovery'
                        ? (classPower(c, 'natureRest')?.rank ?? 0)
                        : classLevel(c, 'wizard')) / 2,
                    )
                }
                onClick={async () => {
                  if (
                    await send({
                      kind: 'resource',
                      resourceId: resource.id,
                      recoverySlots: recovery,
                    })
                  )
                    setRecovery(Array(9).fill(0));
                }}
              >
                Odzyskaj po short rest
              </button>
            </details>
          ) : (
            <>
              <input
                aria-label={`Koszt zasobu ${resource.name}`}
                type="number"
                min={1}
                max={Math.max(1, resource.remaining)}
                value={resourceAmount[resource.id] ?? 1}
                onChange={(e) =>
                  setResourceAmount({ ...resourceAmount, [resource.id]: Number(e.target.value) })
                }
              />
              <button
                disabled={
                  busy || session.status !== 'online' || (!resource.active && !resource.remaining)
                }
                onClick={() =>
                  void send({
                    kind: 'resource',
                    resourceId: resource.id,
                    amount: resourceAmount[resource.id] ?? 1,
                  })
                }
              >
                {resource.active && ['rage', 'elemental-gift'].includes(resource.id)
                  ? 'Zakończ'
                  : 'Użyj'}
              </button>
            </>
          )}
        </div>
      ))}
      {c.progression &&
        ['invocations', 'maneuvers', 'metamagic'].map(
          (key) =>
            !!c.progression?.choices[key]?.length && (
              <details className="class-choices" key={key}>
                <summary>
                  {key === 'invocations'
                    ? 'Eldritch Invocations'
                    : key === 'maneuvers'
                      ? 'Wybrane manewry'
                      : 'Wybrana metamagia'}
                </summary>
                {c.progression.choices[key].map((value) => (
                  <p key={value}>{value}</p>
                ))}
                {key === 'invocations' && (
                  <small>
                    Efekty invocation rozlicza DM; Thirsting Blade uwzględnia liczbę ataków.
                  </small>
                )}
              </details>
            ),
        )}
      {!c.resources.length && !c.pactSlots.max && (
        <p className="field-note">
          Zdefiniuj klasy w kreatorze, aby otrzymać ich zasoby. Własne mechaniki można opisać w
          cechach.
        </p>
      )}
      {!!c.portents.length && (
        <div className="portent-panel">
          <strong>Portent · deklarujesz przed rzutem</strong>
          <select
            aria-label="Cel Portent"
            value={portentTarget}
            onChange={(e) => setPortentTarget(e.target.value)}
          >
            {session.snapshot!.scene.tokens.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div>
            {c.portents.map((value, i) => (
              <button
                key={i}
                disabled={busy}
                onClick={() => void send({ kind: 'portent', targetId: portentTarget, index: i })}
              >
                Użyj {value}
              </button>
            ))}
          </div>
        </div>
      )}
      {!compact && (
        <>
          <div className="rest-buttons">
            <button
              className="button secondary"
              onClick={() => {
                setSpend({});
                setRest('short');
              }}
            >
              <RefreshCw size={14} /> Short rest
            </button>
            <button className="button secondary" onClick={() => setRest('long')}>
              Long rest
            </button>
          </div>
          {rest && (
            <div className="rest-form" role="group" aria-label="Odpoczynek postaci">
              <header>
                <strong>
                  {rest === 'short'
                    ? 'Short rest · kości wytrzymałości'
                    : 'Long rest · pełne odnowienie'}
                </strong>
                <button aria-label="Anuluj odpoczynek" onClick={() => setRest(null)}>
                  <X size={14} />
                </button>
              </header>
              {rest === 'short' ? (
                <>
                  {c.hitDice.map((hd) => (
                    <label key={hd.classId}>
                      {hd.classId} · d{hd.sides} · {hd.remaining}/{hd.max}
                      <input
                        aria-label={`Wydaj kości ${hd.classId}`}
                        type="number"
                        min={0}
                        max={hd.remaining}
                        value={spend[hd.classId] ?? 0}
                        onChange={(e) =>
                          setSpend({ ...spend, [hd.classId]: Number(e.target.value) })
                        }
                      />
                    </label>
                  ))}
                  <p>Pact Magic i zasoby short rest odnowią się także bez wydawania kości.</p>
                </>
              ) : (
                <p>
                  Odzyskasz HP, sloty i zasoby long rest oraz połowę maksymalnych kości
                  wytrzymałości. Przedmioty odnawiane o świcie poczekają na zdarzenie świtu DM-a.
                </p>
              )}
              <button
                className="button primary"
                disabled={busy || session.snapshot!.combat.active}
                onClick={async () => {
                  if (await send({ kind: 'rest', rest, hitDiceSpend: spend })) {
                    setRest(null);
                    notify('Odpoczynek rozliczony.');
                  }
                }}
              >
                Zakończ {rest === 'short' ? 'short rest' : 'long rest'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
export function SummonsPanel({
  session,
  c,
  notify,
}: {
  session: Session;
  c: Character;
  notify: (text: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [draft, setDraft] = useState({
      name: 'Przywołaniec',
      hp: 10,
      ac: 12,
      speed: 30,
      attack: 4,
      damage: '1d6+2',
      mode: 'after-owner' as 'own' | 'after-owner',
      expiresOn: 'dismiss' as 'dismiss' | 'concentration' | 'long',
    });
  const pets = session.snapshot!.characters.filter(
    (p) => p.summon?.parentId === c.id && !p.familiar,
  );
  const send = async (value: object) => {
    setBusy(true);
    try {
      await session.request('character:manage', {
        requestId: createId(),
        characterId: c.id,
        ...value,
      });
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (c.summon)
    return (
      <p className="summon-owner">
        Summon postaci{' '}
        {session.snapshot!.characters.find((p) => p.id === c.summon!.parentId)?.name ?? 'gracza'} ·
        kontrola właściciela.
      </p>
    );
  return (
    <section className="summons-panel" aria-label={`Summony: ${c.name}`}>
      <div className="systems-heading">
        <h2>Summony i towarzysze</h2>
        <button className="text-button" disabled={busy} onClick={() => setOpen(!open)}>
          <Plus size={13} /> Przywołaj
        </button>
      </div>
      {pets.map((pet) => (
        <div className="summon-line" key={pet.id}>
          <div>
            <strong>{pet.name}</strong>
            <small>
              {pet.hp.current}/{pet.hp.max} HP ·{' '}
              {pet.summon!.initiativeMode === 'own' ? 'własna inicjatywa' : 'po właścicielu'}
            </small>
          </div>
          <button disabled={busy} onClick={() => void send({ kind: 'dismiss', targetId: pet.id })}>
            Odwołaj
          </button>
        </div>
      ))}
      {!pets.length && (
        <p className="field-note">
          Własny token, HP, karta i akcje. Gracz steruje swoimi summonami.
        </p>
      )}
      {open && (
        <form
          className="summon-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send({ kind: 'summon', summon: draft })) setOpen(false);
          }}
        >
          <label>
            Nazwa
            <input
              aria-label="Nazwa summona"
              required
              value={draft.name}
              maxLength={60}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <div className="summon-stat-grid">
            {(['hp', 'ac', 'speed', 'attack'] as const).map((key, i) => (
              <label key={key}>
                {['HP', 'KP', 'Ruch', 'Bonus ataku'][i]}
                <input
                  aria-label={`Summon ${key}`}
                  type="number"
                  min={key === 'attack' ? -20 : 1}
                  max={key === 'hp' ? 9999 : key === 'speed' ? 300 : 30}
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <label>
            Obrażenia
            <input
              aria-label="Obrażenia summona"
              value={draft.damage}
              onChange={(e) => setDraft({ ...draft, damage: e.target.value })}
            />
          </label>
          <label>
            Tura
            <select
              aria-label="Inicjatywa summona"
              value={draft.mode}
              onChange={(e) => setDraft({ ...draft, mode: e.target.value as typeof draft.mode })}
            >
              <option value="after-owner">Bezpośrednio po właścicielu</option>
              <option value="own">Własna inicjatywa</option>
            </select>
          </label>
          <label>
            Kiedy znika
            <select
              aria-label="Czas trwania summona"
              value={draft.expiresOn}
              onChange={(e) =>
                setDraft({ ...draft, expiresOn: e.target.value as typeof draft.expiresOn })
              }
            >
              <option value="dismiss">Po ręcznym odwołaniu</option>
              <option value="concentration">Po końcu koncentracji właściciela</option>
              <option value="long">Po long rest</option>
            </select>
          </label>
          <button className="button primary" disabled={busy}>
            Dodaj summona na mapę
          </button>
        </form>
      )}
    </section>
  );
}
