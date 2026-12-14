import { SpellChoiceSigil } from './SpellTags';
import { genieKinds } from '../shared/attack-riders';
import { featSkills } from '../shared/feat-development';
import { HoverCard } from './Inspect';
import { SpellPreview } from './SpellPreview';
import { ancestryTraits, ancestrySkills } from '../shared/ancestry';
import { SpellChoiceGroups } from './SpellChoiceGroups';
import { availableClassSpell, magicalSecrets, alwaysPrepared } from '../shared/class-spells';
import { useState } from 'react';
import type { Character } from '../shared/characters';
import { abilities, abilityNames, skills } from '../shared/characters';
import type { Progression } from '../shared/progression-schema';
import { spellLists } from '../shared/spell-lists';
import {
  spellLimits,
  expertiseCount,
  asiLevels,
  developmentErrors,
  extraLanguageCount,
  languageChoices,
  toolRequirements,
  projectedDevelopmentScores,
  skilledToolChoices,
} from '../shared/development';
import { feats, races } from '../shared/rule-packs';
import { schoolKey, spellSchools } from '../shared/spell-schools';
export function DevelopmentChoices({
  plan: p,
  scores,
  previous,
  allowFeats = true,
  activePacks,
  change,
}: {
  plan: Progression;
  scores: Character['abilities'];
  previous?: Progression | null;
  allowFeats?: boolean;
  activePacks?: string[];
  change: (p: Progression) => void;
}) {
  const [query, setQuery] = useState(''),
    [circle, setCircle] = useState('all'),
    [school, setSchool] = useState('all');
  const projected = projectedDevelopmentScores(p, scores, previous);
  const set = (key: string, values: string[]) => {
    const choices = { ...p.choices, [key]: values };
    let selected = p.feats;
    if (key.startsWith('asi:')) {
      const old = p.choices[key];
      if (old?.[0] === 'feat') selected = selected.filter((id) => id !== old[1]);
      if (values[0] === 'feat' && values[1]) selected = [...new Set([...selected, values[1]])];
    }
    change({ ...p, choices, feats: selected });
  };
  const list = (
    key: string,
    values: { id: string; name: string }[],
    label: string,
    max?: number,
  ) => (
    <fieldset className="builder-choices development-list">
      <legend>
        {label} · {p.choices[key]?.length ?? 0}
        {max !== undefined ? ` / ${max}` : ''}
      </legend>
      {!values.length && <p>Brak dostępnych pozycji dla tych filtrów.</p>}
      {values.map((v) => {
        const spell = spellLists.find((s) => s.id === v.id);
        const row = (props: import('react').HTMLAttributes<HTMLElement> = {}) => (
          <label {...props} key={v.id}>
            <input
              type="checkbox"
              checked={p.choices[key]?.includes(v.id) ?? false}
              disabled={
                !p.choices[key]?.includes(v.id) &&
                max !== undefined &&
                (p.choices[key]?.length ?? 0) >= max
              }
              onChange={(e) =>
                set(
                  key,
                  e.target.checked
                    ? [...(p.choices[key] ?? []), v.id]
                    : (p.choices[key] ?? []).filter((s) => s !== v.id),
                )
              }
            />
            {spell && (
              <span aria-hidden="true">
                <SpellChoiceSigil choice={spell} />
              </span>
            )}
            {v.name}
          </label>
        );
        return spell ? (
          <HoverCard
            key={v.id}
            label={spell.name}
            className="spell-choice-hint"
            content={<SpellPreview choice={spell} />}
            anchor={(props) => row(props)}
          />
        ) : (
          row()
        );
      })}
    </fieldset>
  );
  return (
    <section className="development-choices">
      <h3>Wybory rozwoju</h3>
      <details className="ancestry-preview">
        <summary>Cechy pochodzenia · {races.find((r) => r.id === p.raceId)?.name}</summary>
        {ancestryTraits(p).map((t) => (
          <p key={t.id}>
            <b>{t.name}</b> · {t.description}
          </p>
        ))}
      </details>
      <label>
        <input
          type="checkbox"
          checked={!!p.choices.guided?.length}
          onChange={(e) => set('guided', e.target.checked ? ['yes'] : [])}
        />
        Prowadź przez zaklęcia, ASI i expertise
      </label>
      {!p.choices.guided?.length && (
        <p>Tryb własnych zasad: wybory i limity rozliczacie z DM-em na karcie.</p>
      )}
      {p.classes.some((cl) => cl.classId === 'warlock' && cl.subclassId === 'genie') && (
        <label>
          Rodzaj patrona Genie
          <select
            aria-label="Rodzaj patrona Genie"
            disabled={!!previous?.choices.genieKind?.length}
            value={p.choices.genieKind?.[0] ?? ''}
            onChange={(e) => set('genieKind', [e.target.value])}
          >
            {[
              <option key="empty" value="">
                Wybierz…
              </option>,
              ...genieKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              )),
            ]}
          </select>
        </label>
      )}
      {!!p.choices.guided?.length && (
        <>
          {p.feats.includes('crusher') && (
            <fieldset
              className="builder-choices feat-choice"
              disabled={!!previous?.choices['feat:crusher']?.length}
            >
              <legend>Crusher · atrybut</legend>
              <label>
                Premia Crusher
                <select
                  aria-label="Atrybut Crusher"
                  value={p.choices['feat:crusher']?.[0] ?? ''}
                  onChange={(e) => set('feat:crusher', [e.target.value])}
                >
                  <option value="">Wybierz…</option>
                  <option value="str">Siła +1</option>
                  <option value="con">Kondycja +1</option>
                </select>
              </label>
            </fieldset>
          )}
          {p.feats.includes('resilient') && (
            <fieldset
              className="builder-choices feat-choice"
              disabled={!!previous?.choices['feat:resilient']?.length}
            >
              <legend>Resilient · atrybut i rzut obronny</legend>
              <label>
                Atrybut Resilient
                <select
                  aria-label="Atrybut Resilient"
                  value={p.choices['feat:resilient']?.[0] ?? ''}
                  onChange={(e) => set('feat:resilient', [e.target.value])}
                >
                  <option value="">Wybierz…</option>
                  {abilities.map((a) => (
                    <option key={a} value={a}>
                      {abilityNames[a]} +1 · biegłość save
                    </option>
                  ))}
                </select>
              </label>
              <p>
                +1 do wybranego atrybutu (maks. 20) oraz biegłość w odpowiadającym rzucie obronnym.
              </p>
            </fieldset>
          )}
          {p.feats.includes('durable') && (
            <div className="callout feat-choice">
              Durable: CON +1 (maks. 20). Każda wydana kość życia leczy co najmniej dwa razy
              modyfikator CON, minimum 2 HP.
            </div>
          )}
          {p.feats.includes('skilled') && (
            <fieldset
              className="feat-choice"
              disabled={!!previous?.choices['feat:skilled']?.length}
            >
              {list(
                'feat:skilled',
                [
                  ...Object.entries(skills)
                    .filter(
                      ([id]) =>
                        ![
                          ...(p.choices.skills ?? []),
                          ...(p.choices.backgroundSkills ?? []),
                          ...ancestrySkills(p),
                        ].includes(id),
                    )
                    .map(([id, s]) => ({ id: `skill:${id}`, name: `Umiejętność · ${s[0]}` })),
                  ...skilledToolChoices.map((id) => ({
                    id: `tool:${id}`,
                    name: `Narzędzia · ${id}`,
                  })),
                ],
                'Skilled · nowe biegłości',
                3,
              )}
            </fieldset>
          )}
          {p.feats.includes('linguist') && (
            <fieldset
              className="feat-choice"
              disabled={!!previous?.choices['feat:linguist']?.length}
            >
              {list(
                'feat:linguist',
                languageChoices
                  .filter(
                    (id) =>
                      ![
                        ...(races.find((r) => r.id === p.raceId)?.languages ?? []),
                        ...(p.choices.languages ?? []),
                      ].includes(id),
                  )
                  .map((id) => ({ id, name: id })),
                'Linguist · dodatkowe języki',
                3,
              )}
              <p>INT +1 (maks. 20). Szyfry pozostają decyzją fabularną DM-a.</p>
            </fieldset>
          )}
          {previous?.feats.some(
            (id) =>
              ['resilient', 'durable', 'linguist'].includes(id) &&
              !previous.choices.appliedFeatStats?.includes(id),
          ) && (
            <p className="field-note">
              Starsza karta: zachowujemy zapisane atrybuty. Jeśli bonus +1 z featu nie był wcześniej
              doliczony, skoryguj go w edytorze karty.
            </p>
          )}

          {p.raceId === 'elf' && p.subraceId === 'high' && (
            <label>
              Cantrip High Elfa · INT
              <select
                aria-label="Cantrip High Elfa"
                value={p.choices.ancestryCantrip?.[0] ?? ''}
                onChange={(e) => set('ancestryCantrip', e.target.value ? [e.target.value] : [])}
              >
                <option value="">Wybierz cantrip czarodzieja…</option>
                {spellLists
                  .filter((s) => s.level === 0 && s.classes.includes('wizard'))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div className="development-filters">
            <label>
              Szukaj zaklęcia
              <input
                aria-label="Zaklęcia kreatora"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Krąg
              <select
                aria-label="Krąg kreatora"
                value={circle}
                onChange={(e) => setCircle(e.target.value)}
              >
                <option value="all">Wszystkie</option>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i} value={i}>
                    {i ? `Krąg ${i}` : 'Cantripy'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Szkoła
              <select
                aria-label="Szkoła kreatora"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
              >
                <option value="all">Wszystkie</option>
                {spellSchools.map(([key, en, pl]) => (
                  <option key={key} value={key}>
                    {en} · {pl}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {p.classes.some((cl) => cl.classId === 'warlock' && cl.level >= 3) && (
            <label>
              Pact Boon
              <select
                aria-label="Pact Boon"
                value={p.choices.pact?.[0] ?? ''}
                onChange={(e) => set('pact', [e.target.value])}
              >
                <option value="">Wybierz pakt…</option>
                <option value="blade">Pact of the Blade</option>
                <option value="chain">Pact of the Chain</option>
                <option value="tome">Pact of the Tome</option>
              </select>
            </label>
          )}
          {p.choices.pact?.[0] === 'tome' &&
            list(
              'tome',
              spellLists.filter((s) => s.level === 0),
              'Book of Shadows · 3 dowolne cantripy',
              3,
            )}
          {p.classes.map((cl) => {
            const cap = spellLimits(cl.classId, cl.level, projected, cl.subclassId),
              mainSecrets =
                cl.classId === 'bard'
                  ? (cl.level >= 10 ? 2 : 0) + (cl.level >= 14 ? 2 : 0) + (cl.level >= 18 ? 2 : 0)
                  : 0,
              available = spellLists.filter(
                (s) => availableClassSpell(cl, s) && s.level <= cap.maxLevel,
              ),
              filtered = available.filter(
                (s) =>
                  (circle === 'all' || s.level === Number(circle)) &&
                  (school === 'all' || schoolKey(s.school) === school) &&
                  s.name.toLowerCase().includes(query.toLowerCase()),
              );
            return (
              <details key={cl.classId} open>
                <summary>
                  {cl.classId} {cl.level} · maks. krąg {cap.maxLevel} · cantripy {cap.cantrips} ·{' '}
                  {cap.book ? 'księga' : 'znane'} {cap.known - mainSecrets} · przygotowane ≤{' '}
                  {cap.prepared}
                </summary>
                <SpellChoiceGroups
                  label="Znane zaklęcia / księga"
                  values={filtered.filter((s) => s.level === 0 || cap.known > 0)}
                  selected={p.choices[`spells:${cl.classId}`] ?? []}
                  change={(ids) => set(`spells:${cl.classId}`, ids)}
                  maximum={cap.known - mainSecrets}
                  cantripMaximum={cap.cantrips}
                />
                {!!cap.prepared && (
                  <SpellChoiceGroups
                    label="Przygotowane zaklęcia"
                    values={filtered.filter(
                      (s) =>
                        s.level > 0 &&
                        !alwaysPrepared(cl).includes(s.id) &&
                        (!cap.book || p.choices[`spells:${cl.classId}`]?.includes(s.id)),
                    )}
                    selected={p.choices[`prepared:${cl.classId}`] ?? []}
                    change={(ids) => set(`prepared:${cl.classId}`, ids)}
                    maximum={cap.prepared}
                    prepared
                  />
                )}
                {asiLevels(cl.classId)
                  .filter((n) => n <= cl.level)
                  .map((level) => {
                    const key = `asi:${cl.classId}:${level}`,
                      v = p.choices[key] ?? [],
                      locked =
                        !!previous?.choices.guided?.length && !!previous.choices[key]?.length;
                    return (
                      <fieldset className="development-asi" key={key} disabled={locked}>
                        <legend>
                          {cl.classId} {level} · ASI / feat {locked ? '· zapisany wybór' : ''}
                        </legend>
                        <select
                          aria-label={`Rodzaj ASI ${cl.classId} ${level}`}
                          value={v[0] === 'feat' ? 'feat' : v.length ? 'asi' : ''}
                          onChange={(e) =>
                            set(
                              key,
                              e.target.value === 'feat'
                                ? ['feat', '']
                                : e.target.value === 'asi'
                                  ? ['int', 'int']
                                  : [],
                            )
                          }
                        >
                          <option value="">Wybierz…</option>
                          <option value="asi">+2 albo dwa razy +1</option>
                          {allowFeats && <option value="feat">Feat zamiast ASI</option>}
                        </select>
                        {v[0] === 'feat' ? (
                          <select
                            aria-label={`Feat ${cl.classId} ${level}`}
                            value={v[1] ?? ''}
                            onChange={(e) => set(key, ['feat', e.target.value])}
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
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))}
                          </select>
                        ) : (
                          v.length > 0 &&
                          [0, 1].map((i) => (
                            <select
                              key={i}
                              aria-label={`ASI ${cl.classId} ${level} ${i + 1}`}
                              value={v[i]}
                              onChange={(e) =>
                                set(
                                  key,
                                  v.map((a, n) => (n === i ? e.target.value : a)),
                                )
                              }
                            >
                              {abilities.map((a) => (
                                <option key={a} value={a}>
                                  {abilityNames[a]} +1
                                </option>
                              ))}
                            </select>
                          ))
                        )}
                      </fieldset>
                    );
                  })}
              </details>
            );
          })}
          {!!magicalSecrets(p) &&
            list(
              'secrets:bard',
              spellLists.filter(
                (s) =>
                  s.level <=
                    spellLimits(
                      'bard',
                      p.classes.find((c) => c.classId === 'bard')!.level,
                      projected,
                    ).maxLevel && s.name.toLowerCase().includes(query.toLowerCase()),
              ),
              'Magical Secrets · dowolna lista',
              magicalSecrets(p),
            )}
          {list(
            'expertise',
            [
              ...new Set([
                ...(p.choices.skills ?? []),
                ...(p.choices.backgroundSkills ?? []),
                ...ancestrySkills(p),
                ...featSkills(p),
              ]),
            ].map((id) => ({ id, name: skills[id as keyof typeof skills]?.[0] ?? id })),
            'Expertise · wybierz biegłe umiejętności',
            expertiseCount(p),
          )}
          {list(
            'languages',
            languageChoices
              .filter((id) => !races.find((r) => r.id === p.raceId)?.languages.includes(id))
              .map((id) => ({ id, name: id })),
            `Dodatkowe języki · wymagane ${extraLanguageCount(p)}`,
            extraLanguageCount(p),
          )}
          {toolRequirements(p).map((r) => (
            <div key={r.key}>
              {list(
                r.key,
                r.options.map((id) => ({ id, name: id })),
                r.label,
                r.count,
              )}
            </div>
          ))}
          <ul className="error-text" aria-label="Brakujące wybory">
            {developmentErrors(p, projected).map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
