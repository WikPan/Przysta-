import { beastForms } from '../shared/beast-forms';
import { useEffect, useState } from 'react';
import { X, Link2, Zap, Skull, Shield, Eye, EyeOff } from 'lucide-react';
import type { Character } from '../shared/characters';
import { conditionNames, feetDistance } from '../shared/combat';
import { classLevel } from '../shared/rule-packs';
import { effectiveSpeed, movementBudget } from '../shared/effects';
import type { Session } from './useSession';
import { createId } from './id';
export function ActionInbox({
  session,
  notify,
}: {
  session: Session;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    dm = s.me.role === 'dm',
    [busy, setBusy] = useState(''),
    [reasons, setReasons] = useState<Record<string, string>>({}),
    [covers, setCovers] = useState<Record<string, number>>({});
  const pending = s.proposals ?? [],
    waiting = dm
      ? s.chat.filter(
          (e) =>
            e.action?.automatic &&
            e.action.waitingReactions &&
            e.action.targets?.some((t) => !t.applied),
        )
      : [];
  if (!pending.length && !waiting.length) return null;
  const send = async (kind: string, id: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await session.request('action:decision', {
        requestId: createId(),
        kind,
        id,
        reason: reasons[id] ?? '',
        cover: covers[id] ?? 0,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  return (
    <section className="action-inbox" aria-label="Zatwierdzanie działań">
      <header>
        <strong>{dm ? 'Decyzje DM-a' : 'Zgłoszone działania'}</strong>
        <span>{pending.length + waiting.length}</span>
      </header>
      {pending.map((p) => (
        <article key={p.id}>
          <small>{s.scene.tokens.find((t) => t.id === p.actorId)?.name}</small>
          <strong>{p.label}</strong>
          <p>
            {((p.input.targetIds as string[]) ?? [])
              .map((id) => s.scene.tokens.find((t) => t.id === id)?.name ?? 'Cel')
              .join(', ') || 'Działanie bez celu na mapie'}
          </p>
          {dm ? (
            <>
              <details>
                <summary>Osłona i powód odrzucenia</summary>
                <select
                  aria-label={`Osłona: ${p.label}`}
                  value={covers[p.id] ?? 0}
                  onChange={(e) => setCovers({ ...covers, [p.id]: Number(e.target.value) })}
                >
                  <option value={0}>Bez osłony</option>
                  <option value={2}>Half cover · +2 KP</option>
                  <option value={5}>Three-quarters cover · +5 KP</option>
                </select>
                <input
                  aria-label={`Powód odrzucenia: ${p.label}`}
                  placeholder="Powód odrzucenia (opcjonalnie)"
                  value={reasons[p.id] ?? ''}
                  onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })}
                />
              </details>
              <div>
                <button
                  aria-label="Akceptuj działanie"
                  className="button primary"
                  disabled={!!busy}
                  onClick={() => void send('approve', p.id)}
                >
                  Tak · wykonaj
                </button>
                <button
                  className="button secondary"
                  disabled={!!busy}
                  aria-label="Odrzuć"
                  onClick={() => void send('reject', p.id)}
                >
                  Nie
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="field-note">
                Czeka na DM-a. Akcja, sloty i przedmioty pozostają dostępne.
              </p>
              <button onClick={() => void send('cancel', p.id)} disabled={!!busy}>
                Wycofaj zgłoszenie
              </button>
            </>
          )}
        </article>
      ))}
      {waiting.map((e) => (
        <article key={e.id}>
          <small>OKNO REAKCJI / DECYZJA KOŃCOWA</small>
          <strong>{e.action!.label}</strong>
          <p>
            {e.roll ? `Wynik ataku: ${e.roll.result}. ` : ''}Daj graczom czas na reakcję, a
            następnie rozlicz skutek.
          </p>
          <button
            className="button primary"
            disabled={!!busy}
            onClick={() => void send('finish', e.id)}
          >
            Zakończ reakcje i rozlicz
          </button>
        </article>
      ))}
    </section>
  );
}
export function EffectStrip({
  session,
  character: c,
  notify,
}: {
  session: Session;
  character: Character;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    own = s.me.role === 'dm' || c.ownerId === s.me.id,
    concentrations = s.combat.concentrations.filter((e) => e.actorId === c.id),
    effects = s.combat.effects.filter((e) => e.actorId === c.id);
  const send = async (value: object) => {
    try {
      await session.request('combat:command', {
        requestId: createId(),
        revision: s.combat.revision,
        ...value,
      });
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <section className="effect-strip" aria-label={`Aktywne efekty: ${c.name}`}>
      {c.hp.current === 0 && c.lifeState !== 'dead' && (
        <p>
          Death saves: {c.deathSaves.successes} sukcesów / {c.deathSaves.failures} porażek ·{' '}
          {c.deathSaves.stable ? 'stabilny' : 'niestabilny'}
          {own && !s.combat.active && (
            <button onClick={() => void send({ kind: 'deathSave', actorId: c.id })}>
              Rzuć death save
            </button>
          )}
        </p>
      )}
      {c.undeadControl && (
        <p>
          Kontrola:{' '}
          {c.undeadControl.controlled
            ? `${Math.ceil(c.undeadControl.remainingMinutes)} minut`
            : 'utracona · DM przejmuje jednostkę'}
        </p>
      )}
      {own && c.resources.some((r) => r.id === 'wild-shape') && (
        <label>
          Wild Shape
          <select
            aria-label="Forma Wild Shape"
            value={c.wildShape?.formId ?? ''}
            onChange={(e) =>
              void session
                .request('character:manage', {
                  requestId: createId(),
                  kind: 'wildShape',
                  characterId: c.id,
                  revision: c.revision,
                  classId: e.target.value,
                })
                .catch((e) => notify(e.message))
            }
          >
            <option value="">Wybierz znaną formę…</option>
            {beastForms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · CR {f.cr}
              </option>
            ))}
            {c.wildShape && <option value="revert">Zakończ formę · bonus akcja</option>}
          </select>
        </label>
      )}
      {c.wildShape && (
        <p>
          {c.wildShape.name}: {c.wildShape.hp}/{c.wildShape.maxHP} HP formy ·{' '}
          {Math.ceil(c.wildShape.remainingMinutes)} min · HP bohatera {c.hp.current}/{c.hp.max}
        </p>
      )}
      <div className="effect-strip-head">
        <strong>Aktywne efekty</strong>
        {c.hp.temp > 0 && (
          <span className="temp-health">
            <Shield size={13} />+{c.hp.temp} tymczasowych HP
          </span>
        )}
        {c.lifeState === 'dead' && (
          <span className="dead-label">
            <Skull size={14} />
            Zmarła
          </span>
        )}
        {s.me.role === 'dm' && (
          <button
            className="text-button"
            onClick={() =>
              void send({ kind: 'lifeState', actorId: c.id, value: c.lifeState === 'dead' ? 0 : 1 })
            }
          >
            {c.lifeState === 'dead' ? 'Przywróć do życia' : 'Oznacz śmierć'}
          </button>
        )}
      </div>
      {concentrations.map((con) => (
        <div className="concentration-card" key={con.id}>
          <Link2 size={17} />
          <div>
            <strong>Koncentracja · {con.label}</strong>
            <small>
              {con.expiresRound !== null
                ? `${Math.max(0, con.expiresRound - s.combat.round)} rund pozostało`
                : (con.durationText ?? 'Czas poza walką rozlicza DM')}
              {con.area
                ? ` · obszar ${Math.round(con.area.x / s.scene.grid.size)}, ${Math.round(con.area.y / s.scene.grid.size)} · ${con.area.sizeFeet} stóp`
                : ''}
            </small>
            <span>
              {con.targetIds
                .map((id) => s.scene.tokens.find((t) => t.id === id)?.name ?? 'Cel poza sceną')
                .join(' · ')}
            </span>
          </div>
          {own && (
            <button
              aria-label={`Zakończ koncentrację: ${con.label}`}
              title="Zakończ koncentrację w dowolnym momencie"
              onClick={() => void send({ kind: 'concentrationEnd', actorId: c.id })}
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {!concentrations.length && c.concentration && (
        <div className="concentration-card">
          <Link2 size={15} />
          {c.concentration}
          <button onClick={() => void send({ kind: 'concentrationEnd', actorId: c.id })}>
            <X size={15} />
          </button>
        </div>
      )}
      {s.me.role === 'dm' && !s.combat.active && (
        <div className="effect-time-tools">
          <small>Upływ czasu świata</small>
          {[10, 60, 480].map((minutes) => (
            <button
              key={minutes}
              className="text-button"
              onClick={() =>
                void session
                  .request('character:manage', { requestId: createId(), kind: 'time', minutes })
                  .catch((e) => notify(e.message))
              }
            >
              +{minutes < 60 ? `${minutes} min` : `${minutes / 60} h`}
            </button>
          ))}
        </div>
      )}
      {own && effects.some((e) => e.condition === 'flying') && (
        <button
          className="text-button"
          onClick={() =>
            void session
              .request('character:save', {
                requestId: createId(),
                character: { ...c, flight: { ...c.flight, active: !c.flight.active } },
              })
              .catch((e) => notify(e.message))
          }
        >
          {c.flight.active ? 'Wyląduj' : 'Wzleć'} · Fly
        </button>
      )}
      <div className="effect-chips">
        {effects.map((e) => (
          <span
            key={e.id}
            className={`effect-chip condition-${e.condition}`}
            title={`${e.label}${e.expiresRound !== null ? ` · do rundy ${e.expiresRound}` : ''}`}
          >
            <b>
              {conditionNames[e.condition]}
              {e.condition === 'mageArmor' ? ' · 8 h' : ''}
            </b>
            {e.condition === 'haste' && <small>+2 KP · ×2 ruch · save DEX ↑</small>}
            {s.me.role === 'dm' && (
              <button
                aria-label={`Usuń efekt: ${e.label}`}
                onClick={() => void send({ kind: 'removeEffect', id: e.id })}
              >
                <X size={11} />
              </button>
            )}
          </span>
        ))}
      </div>
      {!effects.length && !concentrations.length && !c.concentration && (
        <p className="field-note">Brak aktywnych efektów i koncentracji.</p>
      )}
    </section>
  );
}
export function SpecialActions({
  session,
  character: c,
  notify,
}: {
  session: Session;
  character: Character;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    [cost, setCost] = useState<'action' | 'bonus' | 'haste'>('action'),
    [target, setTarget] = useState(''),
    [busy, setBusy] = useState(false),
    actor = s.combat.actors.find((a) => a.id === c.id),
    origin = s.scene.tokens.find((t) => t.id === c.id),
    cunning = classLevel(c, 'rogue') >= 2;
  useEffect(() => {
    setCost('action');
    setTarget('');
  }, [c.id]);
  useEffect(() => {
    setCost((current) =>
      (current === 'bonus' && !cunning) || (current === 'haste' && !actor?.hasteAction)
        ? 'action'
        : current,
    );
  }, [cunning, actor?.hasteAction]);
  const send = async (key: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request('character:action', {
        requestId: createId(),
        characterId: c.id,
        kind: 'special',
        key,
        mode: 'normal',
        targetIds: target ? [target] : [],
        specialCost: key === 'hex-move' ? 'bonus' : cost,
        combatRevision: s.combat.active ? s.combat.revision : undefined,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="special-actions">
      <summary>
        <Zap size={14} />
        Akcje specjalne <small>{cunning ? 'Cunning Action' : ''}</small>
      </summary>
      <div>
        <div className="special-action-budget">
          <span>
            Ruch {actor?.moved?.toFixed(0) ?? 0}/{movementBudget(c, s.combat)} stóp
          </span>
          <select
            aria-label="Koszt akcji specjalnej"
            value={cost}
            onChange={(e) => setCost(e.target.value as typeof cost)}
          >
            <option value="action">Akcja</option>
            {cunning && <option value="bonus">Bonus · Cunning Action</option>}
            {actor?.hasteAction && <option value="haste">Dodatkowa akcja Haste</option>}
          </select>
        </div>
        <div className="special-action-grid">
          {[
            ...(c.resources.some(
              (r) => r.id === 'superiority' && r.remaining && r.selections.includes('Rally'),
            )
              ? [['rally', 'Rally', 'THP · bonus akcja']]
              : []),
            ['stabilize', 'Stabilizuj', 'Medycyna DC 10'],
            ['dash', 'Dash', '+' + effectiveSpeed(c, s.combat) + ' ruchu'],
            ['disengage', 'Disengage', 'Bez OA'],
            ['hide', 'Hide', 'Skradanie'],
            ['dodge', 'Dodge', 'Obrona'],
            ['help', 'Help', 'Pomoc'],
            ['ready', 'Ready', 'Przygotuj'],
            ['search', 'Search', 'Percepcja'],
            ['grapple', 'Grapple', 'Pochwyć'],
            ['shove', 'Shove', 'Powal'],
            ['talk', 'Rozmowa', 'Perswazja'],
            ['use-object', 'Przedmiot', 'Interakcja'],
          ].map(([key, name, desc]) => (
            <button
              key={key}
              disabled={
                busy ||
                (cost === 'bonus' && !['dash', 'disengage', 'hide'].includes(key)) ||
                (cost === 'haste' && !['dash', 'disengage', 'hide', 'use-object'].includes(key))
              }
              onClick={() => void send(key)}
            >
              <strong>{name}</strong>
              <small>{desc}</small>
            </button>
          ))}
        </div>
        <select
          aria-label="Cel akcji specjalnej"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">Cel (Grapple / Shove / Hex)…</option>
          {s.scene.tokens
            .filter((t) => t.id !== c.id)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {origin ? ` · ${feetDistance(origin, t, s.scene.grid.size).toFixed(0)} stóp` : ''}
              </option>
            ))}
        </select>
        {s.combat.concentrations.some((co) => co.actorId === c.id && co.spellId === 'hex') && (
          <button disabled={busy || !target} onClick={() => void send('hex-move')}>
            Przenieś Hex · bonus akcja, bez slotu
          </button>
        )}
        <p className="field-note">
          DM zatwierdza zamiar. Warunki ukrycia, Help, Ready, rozmiar przy chwytach i nietypowe
          interakcje rozstrzyga prowadzący.
        </p>
      </div>
    </details>
  );
}
export function FamiliarControls({
  session,
  character: c,
  notify,
}: {
  session: Session;
  character: Character;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    familiars = s.characters.filter((p) => p.familiar?.parentId === c.id),
    [busy, setBusy] = useState(false);
  if (!familiars.length) return null;
  return (
    <section className="familiar-controls" aria-label="Familiary">
      {familiars.map((f) => (
        <div key={f.id}>
          <div>
            <strong>{f.name}</strong>
            <small>
              {f.hp.current}/{f.hp.max} HP · {f.familiar!.nature} ·{' '}
              {f.familiar!.dismissed ? 'schowany' : 'na mapie'}
            </small>
          </div>
          <button
            className="button secondary"
            disabled={busy || !f.hp.current}
            onClick={async () => {
              setBusy(true);
              try {
                await session.request('familiar:toggle', {
                  requestId: createId(),
                  id: f.id,
                  show: f.familiar!.dismissed,
                });
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {f.familiar!.dismissed ? <Eye size={14} /> : <EyeOff size={14} />}
            {f.familiar!.dismissed ? 'Wystaw token' : 'Schowaj token'}
          </button>
        </div>
      ))}
      <p className="field-note">
        Schowanie i powrót kosztują akcję właściciela. Po 0 HP ponownie rzuć Find Familiar.
      </p>
    </section>
  );
}

export function PersonalInbox({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const s = session.snapshot!,
    [busy, setBusy] = useState('');
  const requests = s.personalRequests ?? [];
  if (!requests.length) return null;
  const decide = async (id: string, accept: boolean) => {
    setBusy(id);
    try {
      await session.request('personal:decision', { requestId: createId(), id, accept });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  return (
    <section className="action-inbox" aria-label="Osobiste karty graczy">
      <header>
        <strong>
          {s.me.role === 'dm' ? 'Karty graczy do akceptacji' : 'Twoja karta czeka na DM-a'}
        </strong>
      </header>
      {requests.map((r) => (
        <article key={r.id}>
          <small>{s.people.find((p) => p.id === r.personId)?.name}</small>
          <strong>
            {r.character.name} · poziom {r.character.level}
          </strong>
          <p>
            {r.targetId ? 'Aktualizacja istniejącej karty' : 'Nowa karta z biblioteki gracza'} ·{' '}
            {r.character.className}
          </p>
          <details>
            <summary>Podgląd zgłoszonej karty</summary>
            <p>
              {r.character.ancestry} · HP {r.character.hp.max}
            </p>
            <p>
              {Object.entries(r.character.abilities)
                .map(([k, v]) => `${k.toUpperCase()} ${v}`)
                .join(' · ')}
            </p>
            <p>{r.character.spells.map((v) => v.name).join(', ')}</p>
          </details>
          {s.me.role === 'dm' && (
            <div>
              <button
                className="button primary"
                disabled={!!busy || s.combat.active}
                onClick={() => void decide(r.id, true)}
              >
                Tak · przyjmij kartę
              </button>
              <button
                className="button secondary"
                disabled={!!busy}
                onClick={() => void decide(r.id, false)}
              >
                Nie · odrzuć kartę
              </button>
              {s.combat.active && <p>Zakończ walkę przed aktualizacją karty.</p>}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
