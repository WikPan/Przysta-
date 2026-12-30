import { useState } from 'react';
import {
  strikeKinds,
  strikeRule,
  strikeTriggers,
  type Arsenal,
  type Strike,
  type StrikeKind,
} from '../shared/strikes';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { conditionNames } from '../shared/combat';
import type { Character } from '../shared/characters';
import { itemActive } from '../shared/character-extras';
import type { Session } from './useSession';
import { createId } from './id';

export function StrikeEditor({ a, change }: { a: Arsenal; change: (a?: Arsenal) => void }) {
  const [sel, pick] = useState(0),
    idx = Math.min(sel, a.rules.length - 1),
    p = a.rules[idx];
  const update = (v: Partial<Arsenal>) => change({ ...a, ...v });
  const patch = (v: Partial<Strike>) =>
    update({ rules: a.rules.map((x, i) => (i === idx ? { ...x, ...v } : x)) });
  const is = (...k: StrikeKind[]) => k.includes(p.kind);
  const num = (
    name: string,
    k: 'value' | 'limit' | 'radius' | 'count' | 'dc' | 'rounds' | 'threshold',
    max: number,
    min = 0,
  ) => (
    <label>
      {name}
      <input
        type="number"
        value={p[k]}
        min={min}
        max={max}
        onChange={(e) => patch({ [k]: Math.max(min, Math.min(max, Math.floor(+e.target.value))) })}
      />
    </label>
  );
  return (
    <div className="fb-dose" style={{ maxHeight: 570, overflowY: 'auto', alignContent: 'start' }}>
      <div className="dose-grid">
        <nav>
          {a.rules.map((x, i) => (
            <button type="button" key={i} aria-pressed={idx === i} onClick={() => pick(i)}>
              {i + 1} · {strikeKinds[x.kind]}
            </button>
          ))}
          <button
            type="button"
            disabled={a.rules.length === 12}
            onClick={() => {
              update({ rules: [...a.rules, strikeRule.parse({ kind: 'damage' })] });
              pick(a.rules.length);
            }}
          >
            + Reguła
          </button>
        </nav>
        <label>
          Mechanika
          <select
            value={p.kind}
            onChange={(e) => patch(strikeRule.parse({ kind: e.target.value }))}
          >
            {Object.entries(strikeKinds).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() =>
            change(
              a.rules.length === 1
                ? undefined
                : { ...a, rules: a.rules.filter((_, i) => idx !== i) },
            )
          }
        >
          Usuń regułę
        </button>
        {is('damage', 'slay', 'drain', 'sever', 'wound', 'enhance') && (
          <>
            <label>
              Typy celu lub tagi
              <input
                placeholder="undead, fiend"
                value={p.targets}
                onChange={(e) => patch({ targets: e.target.value })}
              />
            </label>
            <label>
              Wykluczenia
              <input
                placeholder="construct, object"
                value={p.except}
                onChange={(e) => patch({ except: e.target.value })}
              />
            </label>
            {!is('enhance') && (
              <label>
                Wyzwalacz
                <select
                  value={p.trigger}
                  onChange={(e) => patch({ trigger: e.target.value as Strike['trigger'] })}
                >
                  {Object.entries(strikeTriggers).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        {is('damage', 'sever', 'drain', 'mark', 'line', 'ram', 'wound') && (
          <>
            {num('Liczba kości', 'count', 20)}
            <label>
              Kość
              <select
                value={p.sides}
                onChange={(e) => patch({ sides: e.target.value as Strike['sides'] })}
              >
                {[4, 6, 8, 10, 12, 20].map((v) => (
                  <option key={v} value={v}>
                    d{v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rodzaj obrażeń
              <select
                value={p.damage}
                onChange={(e) => patch({ damage: e.target.value as Strike['damage'] })}
              >
                {damageTypes.map((v) => (
                  <option key={v} value={v}>
                    {damageNames[v]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.ignoreResistance}
                onChange={(e) => patch({ ignoreResistance: e.target.checked })}
              />{' '}
              Pomijaj odporność
            </label>
          </>
        )}
        {is('damage', 'slay', 'drain', 'wound', 'line', 'blast') && (
          <>
            <label>
              Obrona
              <select
                value={p.save}
                onChange={(e) => patch({ save: e.target.value as Strike['save'] })}
              >
                {['none', 'str', 'dex', 'con', 'int', 'wis', 'cha'].map((v) => (
                  <option key={v} value={v}>
                    {v === 'none' ? 'Brak' : v.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            {p.save !== 'none' && num('ST obrony', 'dc', 40, 1)}
          </>
        )}
        {is('damage', 'blast') && (
          <label>
            Stan przy porażce
            <select
              value={p.status}
              onChange={(e) => patch({ status: e.target.value as Strike['status'] })}
            >
              {strikeRule.shape.status.removeDefault().options.map((v) => (
                <option key={v} value={v}>
                  {v === 'none'
                    ? 'Brak'
                    : v === 'weak'
                      ? 'Osłabienie SIŁ i KON'
                      : conditionNames[v]}
                </option>
              ))}
            </select>
          </label>
        )}
        {is('damage', 'drain', 'line') && p.save !== 'none' && (
          <label>
            Po udanej obronie
            <select
              value={p.half ? 'half' : p.fullOnSave ? 'full' : 'none'}
              onChange={(e) =>
                patch({ half: e.target.value === 'half', fullOnSave: e.target.value === 'full' })
              }
            >
              <option value="none">Bez obrażeń</option>
              <option value="half">Połowa obrażeń</option>
              <option value="full">Pełne obrażenia bez stanu</option>
            </select>
          </label>
        )}
        {is('slay') && (
          <>
            {num('Próg HP · 0 bez limitu', 'threshold', 9999)}
            <label>
              <input
                type="checkbox"
                checked={p.after}
                onChange={(e) => patch({ after: e.target.checked })}
              />{' '}
              Sprawdź po obrażeniach
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.consumeKill}
                onChange={(e) => patch({ consumeKill: e.target.checked })}
              />{' '}
              Ładunek za zabicie
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.fear}
                onChange={(e) => patch({ fear: e.target.checked })}
              />{' '}
              Strach przy sukcesie
            </label>
          </>
        )}
        {(p.status !== 'none' || p.fear || p.trigger === 'armed' || is('quench')) &&
          num('Rundy', 'rounds', 14400)}
        {(p.trigger === 'spend' || is('ram', 'aura', 'dance')) &&
          num(
            is('aura') ? 'Poziom paladyna' : is('dance') ? 'Ataki do powrotu' : 'Limit ładunków',
            'limit',
            20,
            1,
          )}
        {is('beam', 'throw', 'mark', 'enhance', 'ram', 'aura', 'blast') &&
          num(
            is('beam')
              ? 'Minimum światła'
              : is('mark')
                ? 'Liczba świtów'
                : is('throw', 'blast')
                  ? 'Zasięg zwykły'
                  : is('aura')
                    ? 'Większa aura'
                    : 'Premia',
            'value',
            100,
            1,
          )}
        {is('throw', 'blast', 'aura', 'ram', 'dance', 'line', 'quench', 'beam') &&
          num(
            is('throw')
              ? 'Długi zasięg'
              : is('line', 'ram')
                ? 'Zasięg'
                : is('beam')
                  ? 'Maksimum światła'
                  : 'Promień w stopach',
            'radius',
            1000,
            1,
          )}
        {is('throw', 'line', 'blast') && (
          <label>
            <input
              type="checkbox"
              checked={p.returns}
              onChange={(e) => patch({ returns: e.target.checked })}
            />{' '}
            Wraca do dłoni
          </label>
        )}
      </div>
      <label>
        Ładunki broni
        <input
          type="number"
          min={0}
          max={100}
          value={a.max}
          onChange={(e) => update({ max: Math.max(0, Math.min(100, +e.target.value)) })}
        />
      </label>
      <label>
        Odnowa o świcie
        <input
          placeholder="np. 1d6+4"
          value={a.recovery}
          onChange={(e) => update({ recovery: e.target.value })}
        />
      </label>
      <label>
        Losuj na początku
        <input
          placeholder="np. 1d8+1"
          value={a.initial}
          onChange={(e) => update({ initial: e.target.value })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={a.burnout}
          onChange={(e) => update({ burnout: e.target.checked })}
        />{' '}
        Utrata magii na 1
      </label>
      <label>
        Pochodzenie{' '}
        <input
          placeholder="np. dwarf"
          value={a.ancestry}
          onChange={(e) => update({ ancestry: e.target.value.trim().toLowerCase() })}
        />
      </label>
      <label>
        Wymagany sprzęt
        <input
          placeholder="giant-,ogre-power"
          value={a.requires}
          onChange={(e) => update({ requires: e.target.value })}
        />
      </label>
    </div>
  );
}
export function StrikeActions({
  session,
  c,
  notify,
}: {
  session: Session;
  c: Character;
  notify: (v: string) => void;
}) {
  const s = session.snapshot!,
    [busy, set] = useState(false),
    [ram, target] = useState(''),
    [cost, pay] = useState(1);
  async function send(key: string, id = '', attack = false) {
    set(true);
    try {
      await session.request('character:action', {
        kind: attack ? 'weapon' : 'item',
        targeted: true,
        characterId: c.id,
        requestId: createId(),
        key: attack ? key : 'arm:' + key,
        targetIds: id ? [id] : [],
        mode: 'normal',
        strike: attack ? { mode: 'ram', spend: cost } : undefined,
        combatRevision: s.combat.revision,
      });
    } catch (err) {
      notify((err as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <>
      {s.combat.effects
        .filter((e) => e.wound)
        .map((e) => (
          <button type="button" key={e.id} disabled={busy} onClick={() => send('treat', e.actorId)}>
            Opatrz · {s.scene.tokens.find((t) => t.id === e.actorId)?.name} · ST {e.dc}
          </button>
        ))}
      {c.inventory
        .filter((i) => i.arsenal && itemActive(i))
        .map((i) => {
          const a = i.arsenal!,
            q = i.armState,
            ramRule = a.rules.find((p) => p.kind === 'ram');
          return (
            <div key={i.id} className="dose-use">
              {!!a.max && (
                <small>
                  {i.name} ·{' '}
                  {q?.broken
                    ? 'utrata magii'
                    : (q?.remaining ?? (a.initial || a.max)) + ' / ' + a.max + ' ład.'}
                </small>
              )}
              {q?.mark && (
                <small>
                  Przysięga · {s.scene.tokens.find((t) => t.id === q.mark)?.name} · świtów {q.days}
                </small>
              )}
              {!!q?.dances && (
                <small>
                  <button type="button" disabled={busy} onClick={() => send('recall:' + i.id)}>
                    Przywołaj · bonus
                  </button>{' '}
                  Lot · ataki {q.dances} · punkt {Math.round(q.x!)}, {Math.round(q.y!)}
                </small>
              )}
              {a.rules.some((p) => p.trigger === 'armed') && (
                <button
                  type="button"
                  disabled={busy || q?.remaining === 0}
                  onClick={() => send('arm:' + i.id)}
                >
                  Przygotuj · {i.name}
                </button>
              )}
              {a.rules.some((p) => p.kind === 'quench') && (
                <button type="button" disabled={busy} onClick={() => send('quench:' + i.id)}>
                  Zgaś niemagiczny ogień
                </button>
              )}
              {i.lit && a.rules.some((p) => p.kind === 'beam') && (
                <div>
                  {['less', 'more'].map((m, n) => (
                    <button
                      type="button"
                      key={m}
                      disabled={busy}
                      onClick={() => send(m + ':' + i.id)}
                    >
                      {n ? '+' : '−'}5 stóp
                    </button>
                  ))}
                </div>
              )}
              {ramRule && (
                <>
                  <select value={ram} onChange={(e) => target(e.target.value)}>
                    <option value="">Cel tarana</option>
                    {s.scene.tokens
                      .filter((t) => t.id !== c.id)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </select>
                  <select value={cost} onChange={(e) => pay(+e.target.value)}>
                    {Array.from({ length: ramRule.limit }, (_, j) => (
                      <option key={j} value={j + 1}>
                        {j + 1} ład.
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || !ram}
                    onClick={() => send(i.id, ram, true)}
                  >
                    Uderz · {i.name}
                  </button>
                </>
              )}
            </div>
          );
        })}
    </>
  );
}
