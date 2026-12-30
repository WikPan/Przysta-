import { SpellLogicEditor } from './SpellLogicEditor';
import { abilities, abilityNames, type Spell } from '../shared/characters';
import { conditionNames, type SpellStep } from '../shared/combat';
import { effects, relations, triggers } from '../shared/spell-links';
import { damageNames } from '../shared/progression-schema';

export function StepEditor({
  s,
  r,
  edit,
  remove,
}: {
  s: Spell;
  r: SpellStep;
  edit: (x: Partial<SpellStep>) => void;
  remove: () => void;
}) {
  const prior = (s.steps ?? []).slice(0, s.steps?.indexOf(r)).filter((x) => x.kind === 'condition');
  const parents: Record<string, string> = {
    cast: 'Rozliczenie czaru',
    ...(s.condition ? { state: 'Stan główny' } : {}),
    ...Object.fromEntries(prior.map((x) => [x.id, x.id + ' · ' + conditionNames[x.condition]])),
  };
  function select(k: keyof SpellStep, title: string, options: Record<string, string>) {
    return (
      <label>
        {title}
        <select
          value={String(r[k] ?? 'none')}
          onChange={(e) =>
            edit({
              [k]: e.target.value,
              ...(k === 'kind' && e.target.value === 'move' ? { distance: r.distance ?? 10 } : {}),
              ...(k === 'kind' && ['move', 'cleanse', 'kill', 'stabilize'].includes(e.target.value)
                ? { scale: undefined }
                : {}),
            })
          }
        >
          {Object.entries(options).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function number(
    k: 'rounds' | 'count' | 'bonus' | 'distance',
    name: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {name}
        <input
          type="number"
          min={min}
          max={max}
          step={k === 'distance' ? 5 : 1}
          value={r[k] ?? 0}
          onChange={(e) => edit({ [k]: Math.max(min, Math.min(max, Math.trunc(+e.target.value))) })}
        />
      </label>
    );
  }
  return (
    <>
      {select('kind', 'Efekt', effects)}
      <label>
        Źródło
        <select
          value={r.parent}
          onChange={(e) =>
            edit({ parent: e.target.value, when: e.target.value === 'cast' ? 'applied' : 'after' })
          }
        >
          {Object.entries(parents).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {r.parent === 'cast' ? (
        select(
          'when',
          'Aktywacja',
          Object.fromEntries(
            Object.entries(triggers).filter(
              ([k]) =>
                k !== 'after' &&
                (k !== 'combined' ||
                  (r.kind === 'damage' && ['attack', 'save'].includes(s.kind))) &&
                (k !== 'hit' || s.kind === 'attack') &&
                (!['failed', 'passed'].includes(k) || s.kind === 'save'),
            ),
          ),
        )
      ) : (
        <small>Po usunięciu lub wygaśnięciu stanu</small>
      )}
      {select('relation', 'Filtr celu', relations)}
      {r.kind === 'kill' || r.kind === 'stabilize' ? (
        <small>
          {r.kind === 'kill'
            ? 'Ustaw próg PŻ w warunkach aktywacji. Bez progu efekt działa niezależnie od PŻ.'
            : 'Stabilizuje żywą istotę przy 0 PŻ.'}
        </small>
      ) : r.kind === 'move' ? (
        <>
          {number('distance', 'Stopy · + odpycha, − przyciąga', -100, 100)}
          <label>
            <input
              type="checkbox"
              checked={!!r.onlyLargeOrSmaller}
              onChange={(e) => edit({ onlyLargeOrSmaller: e.target.checked })}
            />
            Do rozmiaru Large
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!r.optionalMove}
              onChange={(e) => edit({ optionalMove: e.target.checked })}
            />
            Decyzja przy rzucaniu
          </label>
        </>
      ) : r.kind === 'cleanse' ? (
        <>
          {select('condition', 'Usuwany stan', conditionNames)}
          <label>
            Inne stany do wyboru przy rzucaniu
            <select
              multiple
              value={r.choices ?? []}
              onChange={(e) =>
                edit({
                  choices: Array.from(
                    e.target.selectedOptions,
                    (x) => x.value as SpellStep['condition'],
                  ).slice(0, 12),
                })
              }
            >
              {Object.entries(conditionNames)
                .filter(([id]) => id !== r.condition)
                .map(([id, name]) => (
                  <option value={id} key={id}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        </>
      ) : r.kind === 'condition' ? (
        <>
          {select('condition', 'Nakładany stan', conditionNames)}
          {select('repeat', 'Ponowna obrona na końcu tury', {
            none: 'Bez rzutu',
            ...Object.fromEntries(abilities.map((a) => [a, abilityNames[a]])),
          })}
          {r.repeat && r.repeat !== 'none' && (
            <label>
              <input
                type="checkbox"
                checked={!!r.untilSaved}
                onChange={(e) => edit({ untilSaved: e.target.checked })}
              />
              Do udanej obrony bez limitu rund
            </label>
          )}
          {!(r.untilSaved && r.repeat && r.repeat !== 'none') &&
            number('rounds', 'Czas stanu w rundach', 1, 600)}
        </>
      ) : (
        <>
          <div className="lf-pair">
            {number('count', 'Kości', 0, 20)}
            {select(
              'sides',
              'Rodzaj kości',
              Object.fromEntries([4, 6, 8, 10, 12, 20].map((n) => [n, 'k' + n])),
            )}
          </div>
          {number('bonus', 'Stała premia', -30, 30)}
          {r.kind === 'temp' && number('rounds', 'Czas ochrony w rundach', 1, 600)}
          {r.kind === 'damage' && select('damage', 'Typ obrażeń', damageNames)}
        </>
      )}
      {select('save', 'Dodatkowa obrona', {
        none: 'Bez rzutu',
        ...Object.fromEntries(abilities.map((a) => [a, abilityNames[a]])),
      })}
      {r.kind === 'damage' && r.save !== 'none' && (
        <label>
          <input
            type="checkbox"
            checked={r.half}
            onChange={(e) => edit({ half: e.target.checked })}
          />
          Połowa przy sukcesie
        </label>
      )}
      <SpellLogicEditor key={r.id} base={s.level} r={r} edit={edit} />
      <button onClick={remove}>Usuń efekt</button>
    </>
  );
}
