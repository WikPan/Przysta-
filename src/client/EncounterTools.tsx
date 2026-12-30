import { domainPower as formPower } from '../shared/domain-powers';
import { elementals, greaterBeasts } from '../shared/beast-forms';
import { DoseUse } from './DoseControls';
import { itemActive, type InventoryItem } from '../shared/character-extras';
import { itemPowers, itemSpell, itemChargeCost } from '../shared/magic-items';
import type { SigilMotif } from '../shared/iconography';
import { ArcaneSigil } from './ArcaneSigil';
import { beastForms } from '../shared/beast-forms';
import { useEffect, useState } from 'react';
import { X, Link2, Zap, Skull, Shield, Eye, EyeOff } from 'lucide-react';
import type { Character } from '../shared/characters';
import { conditionNames, feetDistance } from '../shared/combat';
import { classLevel } from '../shared/rule-packs';
import { effectiveSpeed, movementBudget } from '../shared/effects';
import { RelicActions } from './RelicControls';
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
            ? c.undeadControl.permanent
              ? 'bez limitu'
              : `${Math.ceil(c.undeadControl.remainingMinutes)} minut`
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
            {formPower(c, 'elements') &&
              elementals.map((f) => (
                <option
                  key={f.id}
                  value={f.id}
                  disabled={(c.resources.find((r) => r.id === 'wild-shape')?.remaining ?? 0) < 2}
                >
                  {f.name} · 2 użycia
                </option>
              ))}
            {[
              ...beastForms,
              ...greaterBeasts.filter((f) => (formPower(c, 'moonForms')?.rank ?? 0) >= 3 * f.cr),
            ].map((f) => (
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
          {[10, 60, 480, 1440, 10080].map((minutes) => (
            <button
              key={minutes}
              className="text-button"
              onClick={() =>
                void session
                  .request('character:manage', { requestId: createId(), kind: 'time', minutes })
                  .catch((e) => notify(e.message))
              }
            >
              +
              {minutes >= 1440
                ? minutes / 1440 + ' d'
                : minutes < 60
                  ? `${minutes} min`
                  : `${minutes / 60} h`}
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
  combatBar,
  intent,
  session,
  character: c,
  notify,
}: {
  session: Session;
  character: Character;
  notify: (s: string) => void;
  combatBar?: boolean;
  intent?: (v: import('../shared/combat').CastIntent) => void;
}) {
  const s = session.snapshot!,
    [cost, setCost] = useState<'action' | 'bonus' | 'haste'>('action'),
    [target, setTarget] = useState(''),
    [busy, setBusy] = useState(false),
    actor = s.combat.actors.find((a) => a.id === c.id),
    origin = s.scene.tokens.find((t) => t.id === c.id),
    cunning = classLevel(c, 'rogue') >= 2;
  const [drop, setDrop] = useState(String(origin?.altitude || 30));
  useEffect(() => setDrop(String(origin?.altitude || 30)), [origin?.altitude, c.id]);
  const ki = c.resources.find((r) => r.id === 'ki');
  const [tech, setTech] = useState('');
  const items = c.inventory
    .flatMap(itemPowers)
    .filter(
      (i) =>
        !i.inactiveDose &&
        i.quantity > 0 &&
        (i.consumable || i.grantedSpell || i.category === 'potion'),
    );
  const useItem = async (i: InventoryItem, target = '', choice = '') => {
    if (busy) return;
    if (i.grantedSpell && intent) {
      intent({
        characterId: c.id,
        kind: 'spell',
        key: i.grantedSpell,
        slotLevel: itemSpell(i, i.grantedSpell)?.level,
        itemId: i.id,
        slotSource: 'item',
      });
      return;
    }
    setBusy(true);
    try {
      await session.request('character:action', {
        kind: 'item',
        targetIds: target ? [target] : [],
        powerChoice: choice,
        key: i.id,
        mode: 'normal',
        characterId: c.id,
        requestId: createId(),
        combatRevision: s.combat.revision,
      });
      setTech('');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const itemButton = (i: InventoryItem) => {
    if (i.consumable?.mix)
      return (
        <DoseUse
          key={i.id}
          item={i}
          c={c}
          session={session}
          busy={busy}
          use={(target, choice) => useItem(i, target, choice)}
        />
      );
    const spell = itemSpell(i, i.grantedSpell);
    const issue = i.grantedSpell
      ? !intent || !spell
        ? 'Otwórz panel walki'
        : !itemActive(i)
          ? 'Wyposaż i dostrój'
          : i.charges &&
              !i.charges.risk &&
              i.charges.remaining < itemChargeCost(i, spell, i.forge?.castLevel ?? spell.level) &&
              !(i.forge?.slot && c.slots[(i.forge.castLevel ?? spell.level) - 1]?.remaining)
            ? 'Brak ładunków'
            : ''
      : '';
    return (
      <button
        key={i.id + ':' + i.grantedSpell}
        disabled={busy || !!issue}
        onClick={() => void useItem(i)}
      >
        <ArcaneSigil
          identity={i.id}
          motif={i.grantedSpell ? 'wand' : 'potion'}
          label={i.name}
          tag={i.grantedSpell ? 'fire' : 'healing'}
        />
        <span>
          {i.name}
          <small>
            {issue ||
              (spell
                ? spell.name + ' · ' + (i.charges ? i.charges.remaining + '/' + i.charges.max : '')
                : (i.consumable?.rounds
                    ? i.consumable.rounds + ' rund'
                    : (i.consumable?.expression ?? 'Użyj')) +
                  ' · ×' +
                  i.quantity)}
          </small>
        </span>
      </button>
    );
  };
  const techniques = ki && s.combat.active && (
    <details className="ki-tools" open>
      <summary>Techniki · 1 Ki + bonus</summary>
      <div className="ki-grid">
        {(
          [
            ['ki-dodge', 'Patient Defense', 'Dodge', 'shield'],
            ['ki-flurry', 'Flurry of Blows', '2 ciosy po Ataku', 'hand'],
            ['ki-dash', 'Step of the Wind', 'Sprint · skok ×2', 'wing'],
            ['ki-disengage', 'Step of the Wind', 'Odskok · skok ×2', 'portal'],
          ] as const
        ).map(([id, name, desc, motif]) => (
          <button
            key={id}
            disabled={
              busy ||
              !ki.remaining ||
              !actor?.bonus ||
              s.combat.currentId !== c.id ||
              (id === 'ki-flurry' && !actor.attackAction)
            }
            onClick={() => void send(id)}
          >
            <ArcaneSigil identity={id} label={name} motif={motif} tag="cold" />
            {name}
            <small>{id === 'ki-flurry' && !actor?.attackAction ? 'Najpierw Atak' : desc}</small>
          </button>
        ))}
        {!!actor?.flurryRemaining && intent && (
          <button
            className="strike"
            onClick={() => intent({ characterId: c.id, kind: 'weapon', key: 'ki-strike' })}
          >
            Uderz · pozostało {actor.flurryRemaining}/2
          </button>
        )}
      </div>
    </details>
  );
  useEffect(() => {
    setTech('');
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
  const send = async (key: string, selected = target) => {
    if (busy) return;
    setBusy(true);
    try {
      await session.request('character:action', {
        requestId: createId(),
        characterId: c.id,
        kind: 'special',
        key,
        mode: 'normal',
        targetIds: selected ? [selected] : [],
        fallFeet: key === 'fall' ? Number(drop) : 0,
        specialCost: key === 'hex-move' ? 'bonus' : cost,
        combatRevision: s.combat.active ? s.combat.revision : undefined,
      });
      setTech('');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {combatBar && techniques}
      {c.inventory
        .filter((i) => itemActive(i) && (i.curse || i.calling || i.transformation))
        .map((item) => (
          <RelicActions key={item.id} c={c} item={item} session={session} notify={notify} />
        ))}
      {combatBar && items.some((i) => i.quickAccess) && (
        <div className="battle-items">{items.filter((i) => i.quickAccess).map(itemButton)}</div>
      )}
      <details className="special-actions">
        <summary>
          <Zap size={14} />
          Akcje specjalne <small>{cunning ? 'Cunning Action' : ''}</small>
        </summary>
        <div>
          {!combatBar && techniques}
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
          {tech === 'use-object' ? (
            <div className="choose-special">
              <button className="button secondary" onClick={() => setTech('')}>
                ← Akcje · przedmioty
              </button>
              <div className="battle-items">{items.map(itemButton)}</div>
              {!items.length && <p>Brak mikstur i przedmiotów z zaklęciami.</p>}
              <button className="button secondary" onClick={() => void send('use-object')}>
                Inna interakcja · uzgodnij z MG
              </button>
            </div>
          ) : tech && origin ? (
            <div className="choose-special">
              <button className="button secondary" onClick={() => setTech('')}>
                ← Akcje · {tech}
              </button>
              <small>Wskaż cel, aby wykonać akcję.</small>
              <div className="target-grid">
                {s.scene.tokens
                  .filter((t) => t.id !== c.id)
                  .sort(
                    (a, b) =>
                      feetDistance(origin, a, s.scene.grid.size) -
                      feetDistance(origin, b, s.scene.grid.size),
                  )
                  .map((t) => {
                    const d = feetDistance(origin, t, s.scene.grid.size);
                    return (
                      <button
                        key={t.id}
                        disabled={busy || (tech !== 'rally' && d > 5.01)}
                        onClick={() => void send(tech, t.id)}
                      >
                        {t.name}
                        <small>{+d.toFixed(1)} stóp</small>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div className="special-action-grid">
              {[
                ...(c.resources.some(
                  (r) => r.id === 'superiority' && r.remaining && r.selections.includes('Rally'),
                )
                  ? [['rally', 'Rally', 'THP · bonus akcja']]
                  : []),
                ['stabilize', 'Stabilizuj', 'Medycyna DC 10'],
                ['dash', 'Dash · sprint', '+' + effectiveSpeed(c, s.combat) + ' ruchu'],
                ['disengage', 'Disengage', 'Bez OA'],
                ['hide', 'Hide', 'Skradanie'],
                ['dodge', 'Dodge', 'Obrona'],
                ['help', 'Help', 'Pomoc'],
                ['use-object', 'Przedmiot', 'Ekwipunek'],
                ['ready', 'Ready', 'Przygotuj'],
                ['search', 'Search', 'Percepcja'],
                ['grapple', 'Grapple', 'Pochwyć'],
                ['shove', 'Shove', 'Powal'],
                ['talk', 'Rozmowa', 'Perswazja'],
              ].map(([key, name, desc]) => (
                <button
                  key={key}
                  disabled={
                    busy ||
                    (cost === 'bonus' && !['dash', 'disengage', 'hide'].includes(key)) ||
                    (cost === 'haste' && !['dash', 'disengage', 'hide', 'use-object'].includes(key))
                  }
                  aria-pressed={tech === key}
                  onClick={() =>
                    ['use-object', 'grapple', 'shove', 'help', 'stabilize', 'rally'].includes(key)
                      ? setTech(tech === key ? '' : key)
                      : void send(key)
                  }
                >
                  <ArcaneSigil
                    identity={key}
                    label={name}
                    tag="gold"
                    motif={
                      (
                        {
                          dash: 'wing',
                          grapple: 'hand',
                          shove: 'arrow',
                          dodge: 'shield',
                          hide: 'eye',
                          disengage: 'portal',
                          search: 'key',
                          help: 'heart',
                          stabilize: 'potion',
                          ready: 'clock',
                          talk: 'book',
                          rally: 'star',
                        } as Record<string, SigilMotif>
                      )[key] ?? 'ring'
                    }
                  />
                  <strong>{name}</strong>
                  <small>{desc}</small>
                </button>
              ))}
            </div>
          )}
          {!tech &&
            (c.progression?.feats.includes('shield-master') ||
              s.combat.concentrations.some(
                (co) => co.actorId === c.id && co.spellId === 'hex',
              )) && (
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
                      {origin
                        ? ` · ${feetDistance(origin, t, s.scene.grid.size).toFixed(0)} stóp`
                        : ''}
                    </option>
                  ))}
              </select>
            )}
          {s.combat.concentrations.some((co) => co.actorId === c.id && co.spellId === 'hex') && (
            <button disabled={busy || !target} onClick={() => void send('hex-move')}>
              Przenieś Hex · bonus akcja, bez slotu
            </button>
          )}
          {c.progression?.feats.includes('shield-master') && (
            <button
              className="button secondary"
              disabled={busy || !target || !actor?.attackAction || !actor.bonus}
              onClick={() => void send('shield-shove')}
            >
              Shield Master · powal tarczą (bonus)
            </button>
          )}
          <details className="drop-tools">
            <summary>Upadek · obrażenia</summary>
            <label>
              Wysokość (stopy)
              <input
                type="number"
                min={1}
                max={5000}
                value={drop}
                onChange={(e) => setDrop(e.target.value)}
              />
            </label>
            <small>{c.name} · po upadku wysokość 0. Obrażenia powodują powalenie.</small>
            <button
              disabled={busy || !Number.isInteger(+drop) || +drop < 1 || +drop > 5000}
              onClick={() => void send('fall')}
            >
              Rozlicz upadek · {Math.min(20, Math.max(0, Math.floor(+drop / 10)))}d6
            </button>
          </details>
          {intent && (
            <details>
              <summary>Rzut przedmiotem</summary>
              <button
                className="button secondary"
                onClick={() => intent({ characterId: c.id, kind: 'weapon', key: 'scene-stone' })}
              >
                Kamień z otoczenia · 1d4 + SIŁ
              </button>
              <small>Wymaga zgody MG. Nie zużywa ekwipunku.</small>
              {c.inventory
                .filter(
                  (i) =>
                    i.quantity && (i.tags?.includes('improvised') || i.tags?.includes('thrown')),
                )
                .map((i) => (
                  <button
                    key={i.id}
                    className="button secondary"
                    onClick={() =>
                      intent({
                        characterId: c.id,
                        kind: 'weapon',
                        key: 'improvised:' + i.id,
                        improvisedItemId: i.id,
                      })
                    }
                  >
                    Rzuć {i.name} · {i.quantity} szt.
                  </button>
                ))}
              <small>
                W ekwipunku zaznacz przedmiot do rzutu. Zużywa 1 sztukę. Zasięg 20/60 stóp.
              </small>
            </details>
          )}
          <p className="field-note">
            DM zatwierdza zamiar. Warunki ukrycia, Help, Ready, rozmiar przy chwytach i nietypowe
            interakcje rozstrzyga prowadzący.
          </p>
        </div>
      </details>
    </>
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
