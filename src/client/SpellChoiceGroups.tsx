import { HoverCard } from './Inspect';
import { SpellPreview, useSpellReferences } from './SpellPreview';
import { schoolKey } from '../shared/spell-schools';
import { spellLists } from '../shared/spell-lists';
import { SpellTags, SpellChoiceSigil } from './SpellTags';
type Choice = { id: string; name: string; level: number; school?: string; tags?: string[] };
export function SpellChoiceGroups({
  label,
  values,
  selected,
  change,
  maximum,
  cantripMaximum,
  prepared = false,
}: {
  label: string;
  values: Choice[];
  selected: string[];
  change: (ids: string[]) => void;
  maximum: number;
  cantripMaximum?: number;
  prepared?: boolean;
}) {
  const references = useSpellReferences();
  return (
    <section className="spell-choice-groups" aria-label={label}>
      <header>
        <strong>{label}</strong>
        <small>{selected.length} wybranych</small>
      </header>
      {[...new Set(values.map((v) => v.level))]
        .sort((a, b) => a - b)
        .map((level) => {
          const entries = values.filter((v) => v.level === level),
            count = entries.filter((v) => selected.includes(v.id)).length;
          return (
            <details open key={level}>
              <summary>
                <span className="spell-circle-number">{level || '✦'}</span>
                <strong>{level ? `Krąg ${level}` : 'Cantripy'}</strong>
                <small>
                  {count} wybranych · {entries.length} dostępnych
                </small>
              </summary>
              <div className="spell-choice-grid">
                {entries.map((v) => (
                  <HoverCard
                    key={v.id}
                    label={v.name}
                    className="spell-choice-hint"
                    content={<SpellPreview choice={v} reference={references?.get(v.id)} />}
                    anchor={(props) => (
                      <label {...props} className={selected.includes(v.id) ? 'chosen' : ''}>
                        <input
                          type="checkbox"
                          aria-label={
                            prepared ? v.name : `${level ? `Krąg ${level}` : 'Cantrip'} · ${v.name}`
                          }
                          checked={selected.includes(v.id)}
                          disabled={
                            !selected.includes(v.id) &&
                            (prepared
                              ? selected.length >= maximum
                              : level === 0 && cantripMaximum !== undefined
                                ? selected.filter((id) =>
                                    spellLists.some((v) => v.id === id && v.level === 0),
                                  ).length >= cantripMaximum
                                : selected.filter(
                                    (id) => !spellLists.some((v) => v.id === id && v.level === 0),
                                  ).length >= maximum)
                          }
                          onChange={(e) =>
                            change(
                              e.target.checked
                                ? [...selected, v.id]
                                : selected.filter((id) => id !== v.id),
                            )
                          }
                        />
                        <span aria-hidden="true">
                          <SpellChoiceSigil choice={v} reference={references?.get(v.id)} />
                        </span>
                        <span>
                          <b>{v.name}</b>
                          <SpellTags
                            tags={[
                              v.level ? `level-${v.level}` : 'cantrip',
                              ...(v.school ? [`school-${schoolKey(v.school)}`] : []),
                              ...(v.tags ?? []),
                            ]}
                            compact
                          />
                        </span>
                      </label>
                    )}
                  />
                ))}
              </div>
            </details>
          );
        })}
      {!values.length && <p className="field-note">Brak zaklęć dla tych filtrów.</p>}
    </section>
  );
}
