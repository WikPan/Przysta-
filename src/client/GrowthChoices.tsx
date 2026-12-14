import { HoverCard } from './Inspect';
import { abilities, abilityNames } from '../shared/characters';
import type { Progression } from '../shared/progression-schema';
import { growthLevels, priorGrowth } from '../shared/growth';
import { feats } from '../shared/rule-packs';
import { FeatRule } from './FeatRule';
export function GrowthChoices({
  plan: p,
  previous,
  allowFeats = true,
  activePacks,
  change,
}: {
  plan: Progression;
  previous?: Progression | null;
  allowFeats?: boolean;
  activePacks?: string[];
  change: (p: Progression) => void;
}) {
  const set = (key: string, value: string[], mode?: string) => {
    const old = p.choices[key];
    let selected = p.feats;
    if (old?.[0] === 'feat' && old[1]) selected = selected.filter((id) => id !== old[1]);
    if (value[0] === 'feat' && value[1]) selected = [...new Set([...selected, value[1]])];
    change({
      ...p,
      feats: selected,
      choices: { ...p.choices, [key]: value, ...(mode ? { [`format:${key}`]: [mode] } : {}) },
    });
  };
  return (
    <section className="growth-choices" aria-label="ASI i featy">
      <h3>Rozwój cech i featy</h3>
      <p>
        Każde miejsce rozwoju to jeden wybór: +2 do cechy, +1 do dwóch cech albo feat. Limit cech:
        20.
      </p>
      {p.classes.flatMap((cl) =>
        growthLevels(cl.classId)
          .filter((n) => n <= cl.level)
          .map((level) => {
            const key = `asi:${cl.classId}:${level}`,
              v = p.choices[key] ?? [],
              locked = priorGrowth(previous, cl.classId, level),
              format =
                p.choices[`format:${key}`]?.[0] ??
                (v[0] === 'feat' ? 'feat' : v.length ? (v[0] === v[1] ? 'asi' : 'split') : ''),
              feat = feats.find((f) => f.id === v[1]);
            return (
              <fieldset className="development-asi" key={key} disabled={locked}>
                <legend>
                  {cl.classId} {level} · ASI / feat {locked ? '· zapisany poziom' : ''}
                </legend>
                {locked && !v.length ? (
                  <p>
                    Rozwój wcześniejszego poziomu jest już zawarty w karcie. Nie przyznajemy go
                    ponownie.
                  </p>
                ) : (
                  <>
                    <select
                      aria-label={`Rodzaj ASI ${cl.classId} ${level}`}
                      value={format}
                      onChange={(e) =>
                        set(
                          key,
                          e.target.value === 'feat' ? ['feat', ''] : e.target.value ? ['', ''] : [],
                          e.target.value,
                        )
                      }
                    >
                      <option value="">Wybierz sposób rozwoju…</option>
                      <option value="asi">+2 do jednej cechy</option>
                      <option value="split">+1 do dwóch różnych cech</option>
                      {allowFeats && <option value="feat">Feat zamiast zwiększenia cech</option>}
                    </select>
                    {format === 'feat' ? (
                      <>
                        <select
                          aria-label={`Feat ${cl.classId} ${level}`}
                          value={v[1] ?? ''}
                          onChange={(e) => set(key, ['feat', e.target.value], 'feat')}
                        >
                          <option value="">Wybierz feat…</option>
                          {feats
                            .filter(
                              (f) =>
                                !activePacks ||
                                activePacks.includes(f.pack) ||
                                p.feats.includes(f.id),
                            )
                            .map((f) => (
                              <option
                                key={f.id}
                                value={f.id}
                                disabled={p.feats.includes(f.id) && f.id !== v[1]}
                              >
                                {f.name}
                              </option>
                            ))}
                        </select>
                        {feat && <FeatRule feat={feat} />}
                        {!locked && (
                          <details className="feat-browser">
                            <summary>Przejrzyj featy i opisy zasad</summary>
                            <div>
                              {feats
                                .filter((f) => !activePacks || activePacks.includes(f.pack))
                                .map((f) => (
                                  <HoverCard
                                    key={f.id}
                                    label={f.name}
                                    content={<FeatRule feat={f} />}
                                    anchor={(props) => (
                                      <button
                                        {...props}
                                        type="button"
                                        disabled={p.feats.includes(f.id) && f.id !== v[1]}
                                        onClick={() => set(key, ['feat', f.id], 'feat')}
                                      >
                                        {f.name}
                                      </button>
                                    )}
                                  />
                                ))}
                            </div>
                          </details>
                        )}
                      </>
                    ) : (
                      format &&
                      (format === 'asi' ? [0] : [0, 1]).map((i) => (
                        <label key={i}>
                          {format === 'asi' ? 'Cecha +2' : `Cecha ${i + 1} +1`}
                          <select
                            aria-label={`ASI ${cl.classId} ${level} ${i + 1}`}
                            value={v[i] ?? ''}
                            onChange={(e) =>
                              set(
                                key,
                                format === 'asi'
                                  ? [e.target.value, e.target.value]
                                  : i === 0
                                    ? [e.target.value, v[1] ?? '']
                                    : [v[0] ?? '', e.target.value],
                                format,
                              )
                            }
                          >
                            <option value="">Wybierz cechę…</option>
                            {abilities.map((a) => (
                              <option
                                key={a}
                                value={a}
                                disabled={format === 'split' && v[1 - i] === a}
                              >
                                {abilityNames[a]} +{format === 'asi' ? 2 : 1}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))
                    )}
                  </>
                )}
              </fieldset>
            );
          }),
      )}
      {!p.classes.some((cl) => growthLevels(cl.classId).some((n) => n <= cl.level)) && (
        <p className="field-note">Najbliższy standardowy wybór rozwoju: 4. poziom danej klasy.</p>
      )}
      <p className="rules-edition-note">
        Gramy według 2014: początkowy feat daje m.in. wariant człowieka. Kategorie Origin i Epic
        Boon z poziomu 19 należą do zasad 2024 i nie są tu automatycznie przyznawane.
      </p>
    </section>
  );
}
