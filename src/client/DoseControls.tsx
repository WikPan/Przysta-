import { useState } from 'react';
import {
  effects,
  describeDose,
  modes,
  instant,
  doseEffect,
  type Mix,
  type DoseEffect,
} from '../shared/doses';
import { damageNames, damageTypes } from '../shared/progression-schema';
import type { Character } from '../shared/characters';
import type { InventoryItem } from '../shared/character-extras';
import type { Session } from './useSession';
import { createId } from './id';
import './doses.css';

export function DoseEditor({ mix, update }: { mix: Mix; update: (v: Mix) => void }) {
  const patch = (v: Partial<Mix>) => update({ ...mix, ...v });
  const [index, setIndex] = useState(0);
  const i = Math.min(index, mix.parts.length - 1),
    p = mix.parts[i];
  const change = (v: Partial<DoseEffect>) =>
    patch({ parts: mix.parts.map((a, n) => (n === i ? { ...a, ...v } : a)) });
  const number = (label: string, value: number, set: (n: number) => void, max = 30, min = 1) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Math.max(min, Math.min(max, Math.floor(+e.target.value))))}
      />
    </label>
  );
  return (
    <div className="dose-grid">
      <label>
        Odbiorca
        <select value={mix.mode} onChange={(e) => patch({ mode: e.target.value as Mix['mode'] })}>
          {Object.entries(modes).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {mix.mode === 'area' &&
        number('Promień w stopach', mix.radius, (radius) => patch({ radius }), 500)}
      {number('Przygotowanie (min)', mix.prep, (prep) => patch({ prep }), 60, 0)}
      {mix.mode === 'touch' && (
        <label>
          <input
            type="checkbox"
            checked={mix.scalable}
            onChange={(e) => patch({ scalable: e.target.checked })}
          />{' '}
          Więcej dawek za rozmiar
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={mix.spill}
          onChange={(e) => patch({ spill: e.target.checked })}
        />{' '}
        Można wylać na ziemię
      </label>
      <nav>
        {mix.parts.map((v, n) => (
          <button type="button" aria-pressed={i === n} key={n} onClick={() => setIndex(n)}>
            {n + 1} · {effects[v.kind]}
          </button>
        ))}
        <button
          type="button"
          disabled={mix.parts.length >= 12}
          onClick={() => {
            patch({ parts: [...mix.parts, doseEffect.parse({ kind: 'temp' })] });
            setIndex(mix.parts.length);
          }}
        >
          + Efekt
        </button>
      </nav>
      <label>
        Składnik {i + 1}
        <select
          value={p.kind}
          onChange={(e) => {
            const kind = e.target.value;
            patch({
              ...(kind === 'coat' ? { mode: 'gear' } : {}),
              parts: mix.parts.map((a, n) =>
                n === i
                  ? doseEffect.parse({
                      kind,
                      dice: kind === 'poison' ? '3d6' : undefined,
                      value: kind === 'coat' ? 3 : undefined,
                    })
                  : a,
              ),
            });
          }}
        >
          {Object.entries(effects).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {mix.parts.length > 1 && (
        <button type="button" onClick={() => patch({ parts: mix.parts.filter((_, n) => n !== i) })}>
          Usuń składnik
        </button>
      )}
      {!instant.includes(p.kind) && (
        <>
          <label>
            Mnożnik czasu
            <select
              value={p.durationDice}
              onChange={(e) =>
                change({ durationDice: e.target.value as DoseEffect['durationDice'] })
              }
            >
              {doseEffect.shape.durationDice.removeDefault().options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {number('Czas w rundach', p.rounds, (rounds) => change({ rounds }), 14400)}
        </>
      )}
      {['temp', 'score', 'coat'].includes(p.kind) &&
        number('Wartość', p.value, (value) => change({ value }))}
      {p.kind === 'score' && (
        <label>
          Cecha
          <select
            value={p.ability}
            onChange={(e) => change({ ability: e.target.value as DoseEffect['ability'] })}
          >
            {['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => (
              <option key={a} value={a}>
                {a.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
      )}
      {['poison', 'healing'].includes(p.kind) && (
        <label>
          Kości
          <input value={p.dice} onChange={(e) => change({ dice: e.target.value })} />
        </label>
      )}
      {['poison', 'resistance'].includes(p.kind) && (
        <label>
          Typ obrażeń
          <select
            value={p.damage}
            onChange={(e) => change({ damage: e.target.value as DoseEffect['damage'] })}
          >
            {damageTypes.map((v) => (
              <option key={v} value={v}>
                {damageNames[v]}
              </option>
            ))}
          </select>
        </label>
      )}
      {(['poison', 'choke', 'animal', 'mind'].includes(p.kind) || (mix.spill && i === 0)) &&
        number('ST obrony', p.dc, (dc) => change({ dc }), 40)}
      {p.kind === 'invisible' && (
        <label>
          <input
            type="checkbox"
            checked={p.breakOnAction}
            onChange={(e) => change({ breakOnAction: e.target.checked })}
          />{' '}
          Koniec po ataku lub czarze
        </label>
      )}
    </div>
  );
}
export function DoseUse({
  c,
  item,
  session,
  busy,
  use,
}: {
  c: Character;
  item: InventoryItem;
  session?: Session;
  busy: boolean;
  use: (target: string, choice: string) => void;
}) {
  const [v, set] = useState('');
  const m = item.consumable!.mix!;
  const gear = m.parts.some((p) => p.kind === 'coat');
  return (
    <div className="dose-use">
      <small>
        {m.parts.map(describeDose).join(' + ')}
        {m.prep ? ' · przygotowanie ' + m.prep + ' min poza walką' : ''}
        {m.mode === 'area' ? ' · ' + m.radius + ' stóp' : ''}
      </small>
      {(gear || m.mode === 'touch' || m.spill) && (
        <select aria-label={'Cel · ' + item.name} value={v} onChange={(e) => set(e.target.value)}>
          <option value="">{gear ? 'Wybierz broń lub amunicję' : 'Na siebie'}</option>
          {gear
            ? [...c.weapons, ...c.inventory.filter((i) => i.ammo && i.quantity > 0)].map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))
            : session?.snapshot?.scene.tokens
                .filter((t) => t.id !== c.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
          {m.spill && <option value="spill">Wylej pod nogi · 10 × 10 stóp</option>}
        </select>
      )}
      <button
        type="button"
        disabled={busy || !item.quantity || (gear && !v)}
        onClick={() => use(gear || v === 'spill' ? '' : v, gear || v === 'spill' ? v : '')}
      >
        {item.name} · użyj ({item.quantity})
      </button>
    </div>
  );
}
export function DoseActions({
  c,
  session,
  notify,
}: {
  c: Character;
  session: Session;
  notify: (t: string) => void;
}) {
  const [busy, set] = useState(false),
    [values, choose] = useState<Record<string, string>>({});
  const s = session.snapshot!;
  async function send(id: string, target = '', powerChoice = '') {
    set(true);
    try {
      await session.request('character:action', {
        kind: 'item',
        characterId: c.id,
        key: 'dose:' + id,
        mode: 'normal',
        powerChoice,
        targetIds: target ? [target] : [],
        requestId: createId(),
        combatRevision: s.combat.revision,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      set(false);
    }
  }
  const own = s.combat.effects.filter((e) => e.actorId === c.id);
  return (
    <>
      {own.map((e) => {
        const p = e.dose,
          v = values[e.id] ?? '';
        if (!p || !['mind', 'love', 'animal', 'gas', 'sensor', 'ethereal'].includes(p.kind))
          return null;
        const target = ['mind', 'love', 'animal'].includes(p.kind);
        return (
          <div key={e.id} className="dose-use">
            <strong>{effects[p.kind]}</strong>
            {target && (
              <select value={v} onChange={(a) => choose({ ...values, [e.id]: a.target.value })}>
                <option value="">Wybierz istotę</option>
                {s.scene.tokens
                  .filter((t) => t.id !== c.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            )}
            {p.kind === 'sensor' && !p.anchor && (
              <input
                placeholder="Piksele x,y np. 480,520"
                value={v}
                onChange={(a) => choose({ ...values, [e.id]: a.target.value })}
              />
            )}
            {p.anchor ? (
              <small>
                Punkt {p.anchor.x}, {p.anchor.y} · 30 stóp
              </small>
            ) : (
              <button
                type="button"
                disabled={busy || (target && !v)}
                onClick={() => send(e.id, target ? v : '', target ? '' : v)}
              >
                {p.kind === 'sensor'
                  ? 'Umieść zmysł'
                  : p.kind === 'love'
                    ? 'Pierwsza widziana istota'
                    : target
                      ? 'Użyj · akcja'
                      : 'Zakończ formę'}
              </button>
            )}
            {p.kind === 'mind' && v && v === p.gear && (
              <button type="button" disabled={busy} onClick={() => send(e.id, v, 'deep')}>
                Głęboka sonda · ST {p.dc}
              </button>
            )}
          </div>
        );
      })}
      <details className="hud-context">
        <summary>Środowisko · oddech</summary>
        <button type="button" disabled={busy} onClick={() => send('dive')}>
          {own.some((e) => e.tags.includes('submerged')) ? 'Wynurz się' : 'Zanurz się'}
        </button>
      </details>
    </>
  );
}
