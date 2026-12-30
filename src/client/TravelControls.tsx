import { useState } from 'react';
import {
  flagLabels,
  travelSummary,
  grounds,
  type Travel,
  type travelInput,
} from '../shared/travel';
import { itemActive } from '../shared/character-extras';
import { effectiveSpeed } from '../shared/effects';
import type { Character } from '../shared/characters';
import type { Session } from './useSession';
import { createId } from './id';
import type { z } from 'zod';
const costs = { passive: 'Stale', action: 'Akcja', bonus: 'Akcja dodatkowa', free: 'Bez akcji' };
const tabs = ['Ruch', 'Otoczenie', 'Czas i odnowa', 'Udźwig i lina'];
export function TravelEditor({ p, change }: { p: Travel; change: (p?: Travel) => void }) {
  const [tab, pick] = useState(0);
  const patch = (d: Partial<Travel>) => change({ ...p, ...d });
  function num(k: keyof Travel, label: string, max = 1000, min = 0) {
    return (
      <label>
        {label}
        <input
          type="number"
          value={Number(p[k])}
          min={min}
          max={max}
          onChange={(e) =>
            patch({ [k]: Math.min(max, Math.max(min, Math.trunc(+e.target.value))) })
          }
        />
      </label>
    );
  }
  function flags(...fs: Travel['flags']) {
    return fs.map((k) => (
      <button
        type="button"
        key={k}
        aria-pressed={p.flags.includes(k)}
        onClick={() =>
          patch({ flags: p.flags.includes(k) ? p.flags.filter((v) => v !== k) : [...p.flags, k] })
        }
      >
        {flagLabels[k]}
      </button>
    ));
  }
  return (
    <div className="fb-dose" style={{ maxHeight: 515, overflowY: 'auto', alignContent: 'start' }}>
      <div className="dose-grid">
        <nav>
          {tabs.map((t, i) => (
            <button type="button" aria-pressed={i === tab} key={t} onClick={() => pick(i)}>
              {t}
            </button>
          ))}
        </nav>
        <label>
          Aktywacja ruchu
          <select
            value={p.cost}
            onChange={(e) => patch({ cost: e.target.value as Travel['cost'] })}
          >
            {Object.entries(costs).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => change()}>
          Usuń bloczek
        </button>
        {tab === 0 && (
          <>
            {num('walk', 'Premia chodu (stopy)')}
            {num('multiplier', 'Mnożnik chodu', 5, 1)}
            {num('fly', 'Lot (stopy)')}
            {num('swim', 'Pływanie (stopy)')}
            {num('climb', 'Wspinaczka (stopy)')}
            {num('descent', 'Opadanie (stopy/rundę)')}
            {flags('walkFlight', 'levitate', 'evade', 'climber', 'swimmer', 'load')}
          </>
        )}
        {tab === 1 && (
          <>
            {num('cold', 'Ochrona do −°F')}
            {num('clothing', 'Z ciepłym ubraniem do −°F')}
            {num('march', 'Marsz bez testu (h)')}
            {flags(
              'air',
              'allAir',
              'gas',
              'web',
              'snow',
              'terrain',
              'water',
              'walls',
              'dry',
              'tracks',
              'hooves',
            )}
          </>
        )}
        {tab === 2 && (
          <>
            {num('minutes', 'Pula minut (0 bez limitu)', 1440)}
            {num('minimum', 'Minimum minut na użycie')}
            {num('idleHours', 'Godziny bez użycia')}
            {num('recharge', 'Odzyskane minuty', 1440)}
            <label>
              Przerwa po użyciu
              <select
                value={p.cooldownDie}
                onChange={(e) => patch({ cooldownDie: e.target.value as Travel['cooldownDie'] })}
              >
                {[0, 4, 6, 8, 10, 12, 20].map((v) => (
                  <option key={v} value={v}>
                    {v ? '1d' + v + ' h' : 'Brak'}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" aria-pressed={p.rest} onClick={() => patch({ rest: !p.rest })}>
              Odnów po długim odpoczynku
            </button>
          </>
        )}
        {tab === 3 && (
          <>
            {num('limit', 'Udźwig (lb)', 10000)}
            {num('slowAt', 'Zwolnij powyżej (lb)', 10000)}
            {num('slowSpeed', 'Prędkość z obciążeniem')}
            {num('rope', 'Długość liny')}
            {num('step', 'Stopy liny na turę')}
            {num('shorter', 'Skrócenie po zawiązaniu')}
            {num('ac', 'KP przedmiotu', 50)}
            {num('hp', 'HP przedmiotu')}
            {num('repair', 'Minuty na odzyskanie 1 HP', 1440)}
          </>
        )}
      </div>
    </div>
  );
}
type Input = z.input<typeof travelInput>;
export function TravelActions({
  session,
  c,
  notify,
}: {
  session: Session;
  c: Character;
  notify: (v: string) => void;
}) {
  const g = c.terrain,
    s = session.snapshot!,
    items = c.inventory.filter((i) => i.travel && itemActive(i));
  const [busy, set] = useState(false),
    [weight, weigh] = useState(g?.weight ?? 0),
    [penalty, reduce] = useState(g?.penalty ?? 0),
    [n, value] = useState(15),
    [heavy, dress] = useState(false);
  async function send(op: Input['op'], data: Partial<Input> = {}) {
    set(true);
    try {
      await session.request('character:action', {
        kind: 'item',
        characterId: c.id,
        requestId: createId(),
        key: 'travel',
        mode: 'normal',
        travel: { op, amount: n, ...data },
        combatRevision: s.combat.revision,
      });
    } catch (err) {
      notify((err as Error).message);
    } finally {
      set(false);
    }
  }
  const terrain = (data: Partial<Input> = {}) =>
    send('terrain', { surface: g?.surface, amount: weight, penalty, hooves: g?.hooves, ...data });
  const btn = (name: string, op: Input['op'], id = '') => (
    <button type="button" disabled={busy} onClick={() => send(op, { id, heavy })}>
      {name}
    </button>
  );
  return (
    <details className="hud-context">
      <summary>
        Ruch i otoczenie · {grounds[g?.surface ?? 'ground']} · {effectiveSpeed(c, s.combat)} stóp
      </summary>
      <div className="dose-use">
        <small>
          Pogoda · {s.combat.currentWeather ?? 'bezchmurnie'} · Zmęczenie{' '}
          {c.domainTargets.fatigue ?? 0}/6{' '}
          {c.domainTargets.coldRounds &&
            ' · Mróz ' + Math.floor(+c.domainTargets.coldRounds / 10) + '/60 min'}
        </small>
        <select
          aria-label="Rodzaj podłoża"
          disabled={busy}
          value={g?.surface ?? 'ground'}
          onChange={(e) => terrain({ surface: e.target.value as Input['surface'] })}
        >
          {Object.entries(grounds).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
        {!!g?.descending && <small>Opadanie · {g.remaining} stóp nad ziemią</small>}
        <details>
          <summary>Obciążenie · {g?.weight ?? 0} lb</summary>
          <div className="dose-grid">
            <label>
              Łącznie (lb)
              <input
                type="number"
                min={0}
                value={weight}
                onChange={(e) => weigh(+e.target.value)}
              />
            </label>
            <label>
              Kara (stopy)
              <input
                type="number"
                min={0}
                value={penalty}
                onChange={(e) => reduce(+e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!g?.hooves}
                onChange={(e) => terrain({ hooves: e.target.checked })}
              />{' '}
              Kopyta
            </label>
            <button type="button" disabled={busy} onClick={() => terrain()}>
              Zastosuj
            </button>
          </div>
        </details>
        {items.map((i) => {
          const p = i.travel!,
            q = i.journey;
          return (
            <div className="dose-use" key={i.id}>
              {p.cost === 'passive' ? (
                <b>{i.name}</b>
              ) : (
                <button
                  type="button"
                  disabled={
                    busy ||
                    !!q?.wait ||
                    !!(p.minutes && !q?.on && (q?.spent ?? 0) >= p.minutes * 10)
                  }
                  onClick={() => send('toggle', { id: i.id })}
                >
                  {q?.on ? 'Wyłącz' : 'Włącz'} · {i.name} · {costs[p.cost]}
                </button>
              )}
              <small>
                {travelSummary(p)}{' '}
                {p.flags.includes('hooves') && !g?.hooves ? ' · zaznacz kopyta' : ''}
                {p.minutes ? ' · zostało ' + (p.minutes - (q?.spent ?? 0) / 10) + ' min' : ''}
                {q?.wait ? ' · odnowa za ' + Math.ceil(q.wait / 10) + ' min' : ''}
              </small>
              {!!p.hp && (
                <details>
                  <summary>
                    KP {p.ac} · HP {p.hp - (q?.damage ?? 0)} / {p.hp}
                  </summary>
                  <label>
                    Obrażenia po trafieniu
                    <input
                      type="number"
                      min={1}
                      value={n}
                      onChange={(e) => value(+e.target.value)}
                    />
                  </label>
                  {btn('Zadaj ' + n + ' obrażeń', 'damage', i.id)}
                </details>
              )}
              {!!p.rope && q?.on && (
                <>
                  <small>
                    {q.length} / {q.goal} stóp
                  </small>
                  <label>
                    Cel liny (stopy)
                    <input
                      type="number"
                      min={0}
                      value={n}
                      onChange={(e) => value(+e.target.value)}
                    />
                  </label>
                  {btn('Rozwiń do ' + n + ' stóp', 'extend', i.id)}
                  {btn(q.knots ? 'Rozwiąż węzły' : 'Zawiąż węzły', 'knots', i.id)}
                  {btn(q.tied ? 'Odczep' : 'Zamocuj', 'tie', i.id)}
                </>
              )}
            </div>
          );
        })}
        <div className="dose-grid">
          <label>
            ST / godziny / −°F
            <input type="number" min={0} value={n} onChange={(e) => value(+e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={heavy} onChange={(e) => dress(e.target.checked)} />{' '}
            Ciepły strój
          </label>
          {btn('Mróz −' + n + ' °F', 'cold')}
          {btn('Gaz ST ' + n, 'gas')}
          {btn('Marsz ' + n + ' h', 'march')}
          {btn('Oddech', 'breath')}
          {btn('Pływanie ST ' + n, 'swim')}
          {btn('Wspinaczka ST ' + n, 'climb')}
          {btn('Skok wzwyż', 'jump')}
        </div>
      </div>
    </details>
  );
}
