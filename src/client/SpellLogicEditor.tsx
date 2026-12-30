import { useState } from 'react';
import { conditionNames, type SpellStep } from '../shared/combat';
import { lockScale, scaledStep, type Logic, type Term, type Scale } from '../shared/spell-logic';
const fields = {
  condition: 'Stan',
  tag: 'Tag postaci',
  hp: 'PŻ do (%)',
  hpValue: 'PŻ do (punkty)',
  concentration: 'Koncentracja',
  airborne: 'Nad ziemią',
  ally: 'Sojusznik lub ja',
  self: 'Rzucający',
};
function term(field: Term['field'] = 'condition'): Term {
  const base = { subject: 'target' as const, not: false };
  switch (field) {
    case 'condition':
      return { ...base, field, value: 'prone' };
    case 'tag':
      return { ...base, field, value: 'undead' };
    case 'hpValue':
      return { ...base, field, value: 150 };
    case 'hp':
      return { ...base, field, value: 50 };
    default:
      return { ...base, field };
  }
}
const group = () => ({ op: 'AND' as const, not: false, terms: [term()] });
function numeric(label: string, n: number, min: number, max: number, change: (n: number) => void) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={n}
        onChange={(e) => change(Math.min(max, Math.max(min, Math.trunc(+e.target.value))))}
      />
    </label>
  );
}
export function SpellLogicEditor({
  base,
  r,
  edit,
}: {
  base: number;
  r: SpellStep;
  edit: (x: Partial<SpellStep>) => void;
}) {
  const { scale: a, logic: b } = r;
  const [level, setLevel] = useState(5),
    [slot, setSlot] = useState(Math.min(9, base + 1));
  const preview = scaledStep(lockScale(r, base, Math.max(slot, base), level));
  const update = (x: Partial<Scale>) => a && edit({ scale: { ...a, ...x } });
  function modify(fn: (tree: Logic) => void) {
    if (!b) return;
    const tree = structuredClone(b);
    fn(tree);
    edit({ logic: tree.groups.length ? tree : undefined });
  }
  function join(x: Pick<Logic, 'op' | 'not'>, i?: number) {
    return (
      <div className="lf-pair">
        <select
          aria-label={i === undefined ? 'Operator grup' : 'Operator warunków'}
          value={x.op}
          onChange={(e) =>
            modify((tree) => {
              (i === undefined ? tree : tree.groups[i]).op = e.target.value as Logic['op'];
            })
          }
        >
          <option value="AND">AND · wszystkie</option>
          <option value="OR">OR · dowolny</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={x.not}
            onChange={() =>
              modify((tree) => {
                (i === undefined ? tree : tree.groups[i]).not = !x.not;
              })
            }
          />{' '}
          NOT
        </label>
      </div>
    );
  }
  return (
    <>
      {!['move', 'cleanse'].includes(r.kind) && (
        <details className="spell-rules">
          <summary>Skalowanie efektu{a ? ' · aktywne' : ''}</summary>
          <label>
            Źródło mocy
            <select
              value={a?.mode ?? ''}
              onChange={(e) =>
                edit({
                  scale: e.target.value
                    ? {
                        every: 1,
                        dice: 1,
                        bonus: 0,
                        rounds: 1,
                        ...a,
                        mode: e.target.value as Scale['mode'],
                      }
                    : undefined,
                })
              }
            >
              <option value="">Bez skalowania</option>
              <option value="slot">Ponad krąg bazowy</option>
              <option value="tier">Progi 5 / 11 / 17</option>
              <option value="level">Od 1. poziomu postaci</option>
            </select>
          </label>
          {a && (
            <>
              {a.mode !== 'tier' &&
                numeric(
                  a.mode === 'slot' ? 'Co ile kręgów' : 'Co ile poziomów',
                  a.every,
                  1,
                  a.mode === 'slot' ? 9 : 20,
                  (every) => update({ every }),
                )}
              {r.kind === 'condition' ? (
                numeric('+ rund (limit 600)', a.rounds, 0, 100, (rounds) => update({ rounds }))
              ) : (
                <div className="lf-pair">
                  {numeric('+ kości', a.dice, 0, 5, (dice) => update({ dice }))}
                  {numeric('+ premia', a.bonus, 0, 20, (bonus) => update({ bonus }))}
                </div>
              )}
              {a.mode === 'slot'
                ? numeric('Podgląd · krąg', Math.max(slot, base), base, 9, setSlot)
                : numeric('Podgląd · poziom', level, 1, 20, setLevel)}
              <strong>
                Wynik ·{' '}
                {r.kind === 'condition'
                  ? preview.rounds + ' rund'
                  : preview.count +
                    'k' +
                    r.sides +
                    (preview.bonus >= 0 ? ' + ' : ' − ') +
                    Math.abs(preview.bonus)}
              </strong>
            </>
          )}
        </details>
      )}
      <details className="spell-rules">
        <summary>Warunki aktywacji{b ? ' · ' + b.groups.length + ' grup' : ''}</summary>
        {b && (
          <>
            <small>Łączenie grup · NOT odwraca wynik</small>
            {join(b)}
            {b.groups.map((g, i) => (
              <fieldset key={i}>
                <legend>Grupa {i + 1}</legend>
                {join(g, i)}
                {g.terms.map((t, j) => {
                  const replace = (next: Term) =>
                    modify((tree) => {
                      tree.groups[i].terms[j] = next;
                    });
                  return (
                    <div key={j} className="spell-term">
                      <div className="lf-pair">
                        <select
                          aria-label="Kogo sprawdzić"
                          value={t.subject}
                          onChange={(e) =>
                            replace({ ...t, subject: e.target.value as Term['subject'] })
                          }
                        >
                          <option value="target">Cel</option>
                          <option value="caster">Rzucający</option>
                        </select>
                        <label>
                          <input
                            type="checkbox"
                            checked={t.not}
                            onChange={() => replace({ ...t, not: !t.not })}
                          />{' '}
                          NOT
                        </label>
                      </div>
                      <select
                        aria-label="Rodzaj warunku"
                        value={t.field}
                        onChange={(e) =>
                          replace({
                            ...term(e.target.value as Term['field']),
                            subject: t.subject,
                            not: t.not,
                          })
                        }
                      >
                        {Object.entries(fields).map(([v, n]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))}
                      </select>
                      {t.field === 'condition' && (
                        <select
                          aria-label="Wymagany stan"
                          value={t.value}
                          onChange={(e) =>
                            replace({ ...t, value: e.target.value as typeof t.value })
                          }
                        >
                          {Object.entries(conditionNames).map(([v, n]) => (
                            <option key={v} value={v}>
                              {n}
                            </option>
                          ))}
                        </select>
                      )}
                      {t.field === 'hpValue' &&
                        numeric('Próg PŻ', t.value, 0, 9999, (value) => replace({ ...t, value }))}
                      {t.field === 'hp' &&
                        numeric('Próg PŻ (%)', t.value, 0, 100, (value) =>
                          replace({ ...t, value }),
                        )}
                      {t.field === 'tag' && (
                        <input
                          aria-label="Wymagany tag"
                          maxLength={60}
                          value={t.value}
                          onChange={(e) => replace({ ...t, value: e.target.value })}
                        />
                      )}
                      <button
                        onClick={() =>
                          modify((tree) => {
                            if (g.terms.length === 1) tree.groups.splice(i, 1);
                            else tree.groups[i].terms.splice(j, 1);
                          })
                        }
                      >
                        Usuń warunek
                      </button>
                    </div>
                  );
                })}
                <button
                  disabled={g.terms.length >= 6}
                  onClick={() => modify((tree) => tree.groups[i].terms.push(term()))}
                >
                  + Warunek
                </button>
              </fieldset>
            ))}
          </>
        )}
        <button
          disabled={b?.groups.length === 6}
          onClick={() =>
            b
              ? modify((tree) => tree.groups.push(group()))
              : edit({ logic: { op: 'AND', not: false, groups: [group()] } })
          }
        >
          + Grupa
        </button>
        {b && <button onClick={() => edit({ logic: undefined })}>Wyczyść warunki</button>}
      </details>
    </>
  );
}
