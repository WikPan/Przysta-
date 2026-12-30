import { useState } from 'react';
import { traits, type Ward, type wardChoice } from '../shared/ward';
import type { Character } from '../shared/characters';
import { activeBenefitItems } from '../shared/character-extras';
import { defensiveAura } from '../shared/ward-rules';
import type { Session } from './useSession';
import { createId } from './id';
import type { z } from 'zod';
export function WardEditor({ p, change }: { p: Ward; change: (p?: Ward) => void }) {
  const [tab, pick] = useState(0);
  const patch = (v: Partial<Ward>) => change({ ...p, ...v });
  function num(k: keyof Ward, name: string, max = 100) {
    return (
      <label>
        {name}
        <input
          type="number"
          min={0}
          max={max}
          value={Number(p[k])}
          onChange={(e) => patch({ [k]: Math.max(0, Math.min(max, Math.trunc(+e.target.value))) })}
        />
      </label>
    );
  }
  function flags(...fs: Ward['flags']) {
    return fs.map((k) => (
      <button
        type="button"
        key={k}
        aria-pressed={p.flags.includes(k)}
        onClick={() =>
          patch({ flags: p.flags.includes(k) ? p.flags.filter((v) => v !== k) : [...p.flags, k] })
        }
      >
        {traits[k]}
      </button>
    ));
  }
  return (
    <div className="fb-dose" style={{ maxHeight: 555, overflowY: 'auto', alignContent: 'start' }}>
      <div className="dose-grid">
        <nav>
          {['Ochrona', 'Reakcje', 'Aura i zmysły', 'Pula i czas'].map((t, n) => (
            <button type="button" key={t} aria-pressed={tab === n} onClick={() => pick(n)}>
              {t}
            </button>
          ))}
        </nav>
        {tab === 0 && (
          <>
            {num('ac', 'Baza KP bez zbroi + ZR')}
            {num('ranged', 'KP przeciw dystansowym')}
            {flags(
              'animate',
              'impervious',
              'displace',
              'missile',
              'spellDis',
              'transfer',
              'disease',
              'dragon',
              'mithral',
              'spellAdv',
              'single',
            )}
            {num('bonus', 'Premia przenoszona / aura')}
            <label>
              Wymagany charakter
              <select
                value={p.alignment}
                onChange={(e) => patch({ alignment: e.target.value as Ward['alignment'] })}
              >
                <option value="">Dowolny</option>
                <option value="good">Dobry</option>
                <option value="neutral">Neutralny</option>
                <option value="evil">Zły</option>
              </select>
            </label>
          </>
        )}
        {tab === 1 && (
          <>
            {flags('intercept', 'attract', 'snare', 'rescue', 'turn', 'energy')}
            {num('radius', 'Zasięg reakcji (stopy)', 500)}
            {num('level', 'Maksymalny krąg', 9)}
            <label>
              Filtr obrony
              <input
                value={p.filter}
                placeholder="dex, undead, necromancy"
                onChange={(e) => patch({ filter: e.target.value })}
              />
            </label>
            <label>
              Redukcja + ZR
              <select
                value={p.dice}
                onChange={(e) => patch({ dice: e.target.value as Ward['dice'] })}
              >
                {[4, 6, 8, 10, 12, 20].map((v) => (
                  <option key={v} value={v}>
                    1d{v}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {tab === 2 && (
          <>
            {flags('alert', 'aura', 'reveal', 'sense')}
            {num('radius', 'Promień aury (stopy)', 500)}
            {num('bonus', 'Premia aury do KP i obrony')}
            <label>
              Typ lub tag
              <input value={p.kind} onChange={(e) => patch({ kind: e.target.value })} />
            </label>
            <label>
              Warianty celu
              <input
                value={p.variant}
                placeholder="red, gold"
                onChange={(e) => patch({ variant: e.target.value })}
              />
            </label>
            {num('miles', 'Wykrywanie (mile)')}
          </>
        )}
        {tab === 3 && (
          <>
            {num('rounds', 'Czas (rundy)', 14400)}
            {num('max', 'Ładunki ochrony')}
            <label>
              Odnowa ochrony o świcie
              <input
                value={p.restore}
                placeholder="1 lub 1d3"
                onChange={(e) => patch({ restore: e.target.value })}
              />
            </label>
            {num('initial', 'Energia początkowa · 1d', 20)}
            {flags('break')}
          </>
        )}
        <button type="button" onClick={() => change()}>
          Usuń bloczek
        </button>
      </div>
    </div>
  );
}
export function WardActions({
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
    aura = defensiveAura(s, c);
  const items = activeBenefitItems(c).filter((i) => i.ward);
  if (!items.length && !aura) return null;
  async function send(op: z.infer<typeof wardChoice>['op'], id: string) {
    set(true);
    try {
      await session.request('character:action', {
        kind: 'item',
        characterId: c.id,
        requestId: createId(),
        key: id,
        mode: 'normal',
        ward: { op, id },
        combatRevision: s.combat.revision,
      });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <details>
      <summary>Ochrona i reakcje {aura ? ' · aura +' + aura + ' KP i obrona' : ''}</summary>
      {items.map((i) => {
        const p = i.ward!,
          q = i.protection,
          f = p.flags,
          empty = !!p.max && q?.left === 0;
        return (
          <div key={i.id} className="dose-use">
            <strong>{i.name}</strong>
            <small>
              {f.map((k) => traits[k]).join(' · ')}{' '}
              {p.ranged ? ' · KP +' + p.ranged + ' dystans' : ''}{' '}
              {f.includes('energy')
                ? q?.initialized
                  ? ' · energia ' + q.left + ' · pochłonięto ' + q.total + '/' + p.max
                  : ''
                : p.max
                  ? ' · ' + (q?.left ?? p.max) + '/' + p.max + ' ład.'
                  : ''}{' '}
              {q?.rounds ? ' · ' + q.rounds + ' rund' : ''}
              {q?.hit ? ' · do następnej tury wyłączone' : ''}
            </small>
            {f.includes('energy') && !q?.initialized && (
              <button type="button" disabled={busy} onClick={() => send('initialize', i.id)}>
                Ustal energię początkową
              </button>
            )}
            {f.some((k) => ['animate', 'aura', 'impervious'].includes(k)) && (
              <button
                type="button"
                disabled={busy || (empty && !q?.rounds)}
                onClick={() => send('activate', i.id)}
              >
                {q?.rounds ? 'Zakończ' : 'Aktywuj'} · {f.includes('animate') ? 'bonus' : 'akcja'}
              </button>
            )}
            {f.includes('sense') && (
              <button type="button" disabled={busy || empty} onClick={() => send('sense', i.id)}>
                Wykryj · {p.kind} {p.variant}
              </button>
            )}
            {f.includes('reveal') && q?.point && (
              <button type="button" disabled={busy} onClick={() => send('scan', i.id)}>
                Wykryj niewidzialnych
              </button>
            )}
          </div>
        );
      })}
    </details>
  );
}
