import {Media} from './Media';
import { powerList } from '../shared/domain-powers';
import { spellLists as domainList } from '../shared/spell-lists';
import { languageChoices as domainLanguages } from '../shared/development';
import { lineageSchema, type Lineage } from '../shared/progression-schema';
import { designLevel, designFor } from '../shared/designs';
import { subclassFeatures } from '../shared/subclass-tracks';
import { growthErrors } from '../shared/growth';
import { RacialFeatChoice } from './RacialFeatChoice';
import { BuilderPreview } from './BuilderPreview';
import { ancestrySkills } from '../shared/ancestry';
import { DevelopmentChoices } from './DevelopmentChoices';
import { developmentErrors, projectedDevelopmentScores } from '../shared/development';
import { PortraitPicker } from './PortraitPicker';
import { startingEquipment, starterName } from '../shared/starting-equipment';
import { classMilestones } from '../shared/class-milestones';
import { useMemo, useState, useRef, useEffect } from 'react';
import { X, ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { backgrounds } from '../shared/backgrounds';
import { abilities, abilityNames, skills, modifier, type Character } from '../shared/characters';
import {
  classes,
  races,
  blankRace,
  maneuvers,
  metamagics,
  invocations,
  validateProgression,
} from '../shared/rule-packs';
import {
  progressionSchema,
  type Progression,
  type CampaignSettings,
} from '../shared/progression-schema';
export type BuildResult = {
  surname?: string;
  portrait?: string;
  name: string;
  plan: Progression;
  abilities: Character['abilities'];
  hpValue?: number;
  ownerId?: string;
};
export function CharacterBuilder({
  compendium = [],
  initial,
  mode = 'build',
  settings,
  people = [],
  save,
  rollScores,
  close,
}: {
  compendium?: import('../shared/model').Campaign['compendium'];
  initial?: Character;
  mode?: 'build' | 'configure' | 'advance';
  settings: CampaignSettings;
  people?: { id: string; name: string }[];
  save: (value: BuildResult) => Promise<void>;
  rollScores?: () => Promise<number[]>;
  close: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0),
    [name, setName] = useState(initial?.name ?? ''),
    [surname, setSurname] = useState(initial?.surname ?? ''),
    [portrait, setPortrait] = useState(initial?.portrait ?? ''),
    [owner, setOwner] = useState(initial?.ownerId ?? people[0]?.id ?? ''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [hp, setHP] = useState(6);
  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0);
  }, [step]);
  const firstClass =
    classes.find((cl) => initial?.className.toLowerCase().startsWith(cl.id)) ??
    classes.find((cl) => cl.id === 'wizard')!;
  const [p, setP] = useState<Progression>(() =>
    initial?.progression
      ? structuredClone(initial.progression)
      : progressionSchema.parse({
          raceId: initial?.ancestry.toLowerCase().includes('elf')
            ? 'half-elf'
            : initial?.ancestry.toLowerCase().includes('krasnolud')
              ? 'dwarf'
              : 'human',
          subraceId: '',
          classes: [
            {
              classId: firstClass.id,
              level: initial?.level ?? 1,
              subclassId:
                initial && initial.level >= firstClass.subclassLevel
                  ? firstClass.subclasses[0].id
                  : '',
            },
          ],
          choices: {
            guided: initial ? [] : ['yes'],
            skills: initial
              ? Object.keys(initial.skillRanks).filter((k) => initial.skillRanks[k] > 0)
              : firstClass.skills.slice(0, firstClass.skillCount),
          },
        }),
  );
  const [scores, setScores] = useState<Character['abilities']>(
      initial?.abilities ?? { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    ),
    [advanceClass, setAdvanceClass] = useState(firstClass.id),
    [subclasses, setSubclasses] = useState<Record<string, string>>({});
  const catalog = useMemo(
    () =>
      compendium
        .filter((x) => ['races', 'classes'].includes(x.kind))
        .flatMap((x) => {
          const r = lineageSchema.safeParse(x.data);
          return r.success ? [{ ...r.data, entry: x.id }] : [];
        }),
    [compendium],
  );
  const chooseDesign = (type: Lineage['type'], base: string, key: string) => {
    const choice = catalog.find((x) => x.entry === key);
    const designs = (p.designs ?? []).filter(
      (d) => !(d.type === type && (type === 'race' || d.base === base)),
    );
    if (choice) designs.push(lineageSchema.parse(choice));
    const r =
      type === 'race'
        ? choice
          ? (races.find((r) => r.id === choice.base) ?? blankRace)
          : p.raceId === 'custom'
            ? races.find((r) => r.id === 'human')
            : undefined
        : undefined;
    setP({ ...p, designs, ...(r ? { raceId: r.id, subraceId: r.subraces[0]?.id ?? '' } : {}) });
    if (type === 'subclass') setSubclasses({ ...subclasses, [base]: choice?.branch ?? '' });
  };
  const pickVariant = (type: Lineage['type'], base: string, locked: boolean) => {
    const choices = catalog.filter((d) => d.type === type && (type === 'race' || d.base === base));
    const saved = designFor(p, type, base);
    if (!choices.length && !saved) return null;
    const label =
      type === 'race' ? 'Rasa z Kuźni' : type === 'class' ? 'Klasa z Kuźni' : 'Podklasa z Kuźni';
    return (
      <label>
        {label}
        <select
          aria-label={label + ' · ' + base}
          disabled={locked}
          value={saved ? 'saved' : ''}
          onChange={(e) => chooseDesign(type, base, e.target.value)}
        >
          <option value="">Bez wariantu</option>
          {saved && (
            <option value="saved" disabled>
              {saved.name}
            </option>
          )}
          {choices.map((d) => (
            <option key={d.entry} value={d.entry}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
    );
  };
  const plan = useMemo(() => {
    const result = structuredClone(p);
    if (mode === 'advance') {
      const cl = result.classes.find((cl) => cl.classId === advanceClass);
      if (cl) cl.level++;
      else result.classes.push({ classId: advanceClass, level: 1, subclassId: '' });
    }
    result.classes = result.classes.map((cl) => ({
      ...cl,
      subclassId:
        cl.level >= classes.find((c) => c.id === cl.classId)!.subclassLevel
          ? (subclasses[cl.classId] ?? cl.subclassId)
          : '',
    }));
    result.designs = result.designs?.filter((d) => designLevel(result, d));
    return result;
  }, [p, mode, advanceClass, subclasses]);
  const race = races.find((r) => r.id === p.raceId) ?? blankRace,
    primary = classes.find((cl) => cl.id === plan.classes[0].classId)!,
    total = plan.classes.reduce((n, cl) => n + cl.level, 0);
  const racial = useMemo(() => {
    const result: Partial<Record<(typeof abilities)[number], number>> = {};
    if (initial) return result;
    Object.assign(result, race.boost);
    Object.assign(
      result,
      Object.fromEntries(
        Object.entries(race.subraces.find((s) => s.id === p.subraceId)?.boost ?? {}).map(
          ([key, value]) => [key, (result[key as keyof typeof result] ?? 0) + Number(value)],
        ),
      ),
    );
    if (race.id === 'human' && p.subraceId === 'variant') {
      for (const key of abilities) result[key] = 0;
      for (const key of p.choices.racialAbilities ?? []) result[key as keyof typeof result] = 1;
    }
    if (race.id === 'half-elf')
      for (const key of p.choices.racialAbilities ?? []) result[key as keyof typeof result] = 1;
    return result;
  }, [p.raceId, p.subraceId, p.choices.racialAbilities, initial, race]);
  const finalScores = Object.fromEntries(
    abilities.map((key) => [key, scores[key] + (racial[key] ?? 0)]),
  ) as Character['abilities'];
  const errors = [
    ...validateProgression(plan, settings),
    ...developmentErrors(plan, projectedDevelopmentScores(plan, finalScores, initial?.progression)),
    ...growthErrors(plan, finalScores, initial ? (initial.progression ?? p) : undefined),
  ];
  if (!name.trim()) errors.push('Podaj imię postaci.');
  if (total > 20) errors.push('Maksymalny łączny poziom to 20.');
  const choose = (key: string, value: string, checked: boolean, max = 30) => {
    const old = p.choices[key] ?? [];
    setP({
      ...p,
      choices: {
        ...p.choices,
        [key]: checked ? [...old, value].slice(0, max) : old.filter((v) => v !== value),
      },
    });
  };
  const choiceList = (key: string, label: string, values: string[], max: number) => (
    <fieldset className="builder-choices">
      <legend>
        {label} · {(p.choices[key] ?? []).length}/{max}
      </legend>
      {values.map((value) => (
        <label key={value}>
          <input
            type="checkbox"
            checked={(p.choices[key] ?? []).includes(value)}
            disabled={
              !(p.choices[key] ?? []).includes(value) &&
              ((p.choices[key] ?? []).length >= max ||
                (['skills', 'backgroundSkills'].includes(key) && ancestrySkills(p).includes(value)))
            }
            onChange={(e) => choose(key, value, e.target.checked, max)}
          />
          {['skills', 'backgroundSkills', 'natureSkill', 'knowledgeSkills'].includes(key)
            ? (skills[value as keyof typeof skills]?.[0] ?? value)
            : key === 'racialAbilities'
              ? (abilityNames[value as keyof typeof abilityNames] ?? value)
              : value}
          {['skills', 'backgroundSkills'].includes(key) && ancestrySkills(p).includes(value) && (
            <small> · cecha pochodzenia — wybierz inną biegłość</small>
          )}
        </label>
      ))}
    </fieldset>
  );
  const resourceClass = plan.classes.find((cl) => cl.classId === 'sorcerer'),
    fighter = plan.classes.find((cl) => cl.classId === 'fighter'),
    warlock = plan.classes.find((cl) => cl.classId === 'warlock');
  const featLimit =
    (p.raceId === 'human' && p.subraceId === 'variant' ? 1 : 0) +
    plan.classes.reduce(
      (n, cl) =>
        n +
        (cl.classId === 'fighter'
          ? [4, 6, 8, 12, 14, 16, 19]
          : cl.classId === 'rogue'
            ? [4, 8, 10, 12, 16, 19]
            : [4, 8, 12, 16, 19]
        ).filter((l) => l <= cl.level).length,
      0,
    );
  if (plan.feats.length > featLimit) errors.push('Za dużo featów względem poziomów i pochodzenia.');
  return (
    <div className="builder-backdrop">
      <section
        className="character-builder"
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'advance' ? 'Awans postaci' : 'Kreator postaci'}
      >
        <header>
          <div>
            <small>D&D 2014 · aktywne paczki kampanii</small>
            <h2>
              {mode === 'advance'
                ? 'Awans i multiclass'
                : mode === 'configure'
                  ? 'Zdefiniuj rozwój postaci'
                  : 'Stwórz swoją postać'}
            </h2>
          </div>
          <button className="icon-button" aria-label="Zamknij kreator" onClick={close}>
            <X size={19} />
          </button>
        </header>
        <nav aria-label="Etapy kreatora">
          {['Postać i klasy', 'Atrybuty', 'Wybory i cechy', 'Podsumowanie'].map((label, i) => (
            <button key={label} className={step === i ? 'active' : ''} onClick={() => setStep(i)}>
              <b>{i + 1}</b>
              {label}
            </button>
          ))}
        </nav>
        <div className="builder-layout">
          <div className="builder-body" ref={bodyRef}>
            {step === 0 && (
              <>
                {mode !== 'advance' && <PortraitPicker value={portrait} change={setPortrait} />}
                <div className="editor-grid">
                  <label>
                    Imię
                    <input
                      aria-label="Imię w kreatorze"
                      value={name}
                      maxLength={60}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label>
                    Nazwisko / przydomek
                    <input
                      aria-label="Nazwisko w kreatorze"
                      value={surname}
                      maxLength={60}
                      onChange={(e) => setSurname(e.target.value)}
                    />
                  </label>
                  {!!people.length && (
                    <label>
                      Gracz
                      <select
                        aria-label="Właściciel w kreatorze"
                        value={owner}
                        onChange={(e) => setOwner(e.target.value)}
                      >
                        {people.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Rasa
                    <select
                      aria-label="Rasa w kreatorze"
                      disabled={mode === 'advance'}
                      value={p.raceId}
                      onChange={(e) =>
                        setP({
                          ...p,
                          designs: p.designs?.filter((d) => d.type !== 'race'),
                          raceId: e.target.value,
                          subraceId:
                            races.find((r) => r.id === e.target.value)!.subraces[0]?.id ?? '',
                        })
                      }
                    >
                      {p.raceId === 'custom' && (
                        <option value="custom" disabled>
                          Własna rasa
                        </option>
                      )}
                      {races.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {pickVariant('race', p.raceId, mode === 'advance')}
                  {!!race.subraces.length && (
                    <label>
                      Podrasa
                      <select
                        aria-label="Podrasa w kreatorze"
                        disabled={mode === 'advance'}
                        value={p.subraceId}
                        onChange={(e) => setP({ ...p, subraceId: e.target.value })}
                      >
                        <option value="">Wybierz…</option>
                        {race.subraces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {mode === 'advance' && (
                  <label>
                    Klasa zdobywanego poziomu
                    <select
                      aria-label="Klasa na awans"
                      value={advanceClass}
                      onChange={(e) => setAdvanceClass(e.target.value as typeof advanceClass)}
                    >
                      {classes
                        .filter(
                          (cl) =>
                            settings.allowMulticlass || p.classes.some((c) => c.classId === cl.id),
                        )
                        .map((cl) => (
                          <option key={cl.id} value={cl.id}>
                            {cl.name} · obecnie{' '}
                            {p.classes.find((c) => c.classId === cl.id)?.level ?? 0}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {plan.classes.map((cl, i) => {
                  const info = classes.find((c) => c.id === cl.classId)!;
                  return (
                    <div className="builder-class" key={`${i}-${cl.classId}`}>
                      <label>
                        Klasa
                        <select
                          aria-label={`Klasa kreatora ${i + 1}`}
                          disabled={mode === 'advance'}
                          value={cl.classId}
                          onChange={(e) => {
                            const next = {
                              classId: e.target.value as typeof cl.classId,
                              level: cl.level,
                              subclassId: '',
                            };
                            const definition = classes.find((c) => c.id === next.classId)!;
                            setP({
                              ...p,
                              designs: p.designs?.filter((d) => d.base !== cl.classId),
                              classes: p.classes.map((c, n) => (n === i ? next : c)),
                              choices: {
                                ...p.choices,
                                ...(i === 0
                                  ? { skills: definition.skills.slice(0, definition.skillCount) }
                                  : {}),
                              },
                            });
                          }}
                        >
                          {classes.map((info) => (
                            <option key={info.id} value={info.id}>
                              {info.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Poziom
                        <input
                          aria-label={`Poziom klasy ${i + 1}`}
                          type="number"
                          min={1}
                          max={20}
                          disabled={mode === 'advance'}
                          value={cl.level}
                          onChange={(e) =>
                            setP({
                              ...p,
                              classes: p.classes.map((c, n) =>
                                n === i ? { ...c, level: Number(e.target.value) } : c,
                              ),
                            })
                          }
                        />
                      </label>
                      {cl.level >= info.subclassLevel ? (
                        <label>
                          Podklasa
                          <select
                            aria-label={`Podklasa ${i + 1}`}
                            value={cl.subclassId}
                            disabled={
                              mode === 'advance' &&
                              !!initial?.progression?.classes.find(
                                (previous) => previous.classId === cl.classId,
                              )?.subclassId
                            }
                            onChange={(e) => {
                              setP({
                                ...p,
                                designs: p.designs?.filter(
                                  (d) => !(d.type === 'subclass' && d.base === cl.classId),
                                ),
                              });
                              setSubclasses({ ...subclasses, [cl.classId]: e.target.value });
                            }}
                          >
                            <option value="">Wybierz…</option>
                            {cl.subclassId === 'custom' && (
                              <option value="custom">
                                {designFor(plan, 'subclass', cl.classId)?.name}
                              </option>
                            )}
                            {info.subclasses
                              .filter((sub) =>
                                settings.packs.includes(
                                  sub.pack as CampaignSettings['packs'][number],
                                ),
                              )
                              .map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                  {sub.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      ) : (
                        <div className="subclass-locked">
                          <strong>Podklasa na poziomie {info.subclassLevel}</strong>
                          <small>
                            Wybierzesz ją przy odpowiednim awansie. Teraz nie musisz decydować.
                          </small>
                        </div>
                      )}
                      {pickVariant(
                        'class',
                        cl.classId,
                        mode === 'advance' &&
                          !!initial?.progression?.classes.some((c) => c.classId === cl.classId),
                      )}
                      {cl.level >= info.subclassLevel &&
                        pickVariant(
                          'subclass',
                          cl.classId,
                          mode === 'advance' &&
                            !!initial?.progression?.classes.find((c) => c.classId === cl.classId)
                              ?.subclassId,
                        )}
                      <div className="builder-unlocks">
                        {subclassFeatures(cl.subclassId)
                          .filter((x) => x.level <= cl.level)
                          .map((x, n) => (
                            <span key={n}>
                              {x.name} · {x.level}{' '}
                            </span>
                          ))}
                        <small>Odblokowane do poziomu {cl.level}</small>
                        <p>
                          {classMilestones[cl.classId]
                            .slice(0, cl.level)
                            .filter((v) => v !== '—')
                            .join(' · ')}
                        </p>
                      </div>
                      {cl.classId === 'cleric' && cl.subclassId === 'knowledge' && (
                        <>
                          {choiceList(
                            'knowledgeSkills',
                            'Ekspertyza domeny Wiedzy',
                            ['arcana', 'history', 'nature', 'religion'],
                            2,
                          )}
                          {choiceList(
                            'domainLangs',
                            'Języki domeny Wiedzy',
                            domainLanguages.filter(
                              (l) =>
                                !race.languages.includes(l) && !p.choices.languages?.includes(l),
                            ),
                            2,
                          )}
                        </>
                      )}
                      {cl.classId === 'cleric' && cl.subclassId === 'nature' && (
                        <>
                          {choiceList(
                            'natureSkill',
                            'Biegłość domeny Natury',
                            ['animalHandling', 'nature', 'survival'],
                            1,
                          )}
                          <label>
                            Sztuczka druida
                            <select
                              value={p.choices.natureSpell?.[0] ?? 'guidance'}
                              onChange={(e) =>
                                setP({
                                  ...p,
                                  choices: { ...p.choices, natureSpell: [e.target.value] },
                                })
                              }
                            >
                              {domainList
                                .filter((v) => !v.level && v.classes.includes('druid'))
                                .map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name}
                                  </option>
                                ))}
                            </select>
                          </label>
                        </>
                      )}
                      {i > 0 && mode !== 'advance' && (
                        <button
                          onClick={() =>
                            setP({ ...p, classes: p.classes.filter((_, n) => n !== i) })
                          }
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
                {mode !== 'advance' && settings.allowMulticlass && (
                  <button
                    className="text-button"
                    onClick={() => {
                      const next = classes.find(
                        (cl) => !p.classes.some((c) => c.classId === cl.id),
                      );
                      if (next)
                        setP({
                          ...p,
                          classes: [...p.classes, { classId: next.id, level: 1, subclassId: '' }],
                        });
                    }}
                  >
                    <Plus size={14} /> Dodaj klasę
                  </button>
                )}
                <p className="field-note">
                  Multiclass sprawdza progi atrybutów. Zdolności klas liczą się z poziomu danej
                  klasy; proficiency z łącznego poziomu.
                </p>
              </>
            )}
            {step === 1 && (
              <>
                {mode !== 'advance' && (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        let values: number[];
                        if (rollScores) values = await rollScores();
                        else {
                          const die = () => {
                            const n = new Uint32Array(1);
                            do {
                              crypto.getRandomValues(n);
                            } while (n[0] >= 4294967292);
                            return (n[0] % 6) + 1;
                          };
                          values = Array.from({ length: 6 }, () => {
                            const rolls = Array.from({ length: 4 }, die);
                            return rolls.reduce((a, b) => a + b, 0) - Math.min(...rolls);
                          });
                        }
                        setScores(
                          Object.fromEntries(
                            abilities.map((key, i) => [key, values[i]]),
                          ) as Character['abilities'],
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Wylosuj atrybuty · 4d6, odrzuć najniższą
                  </button>
                )}
                <p>
                  {initial
                    ? 'Aktualne atrybuty postaci. Wzrosty atrybutów rozlicz w edytorze karty.'
                    : 'Wpisz atrybuty bazowe ustalone z DM-em. Bonus rasy dolicza się obok.'}
                </p>
                <div className="builder-scores">
                  {abilities.map((key) => (
                    <label key={key}>
                      {abilityNames[key]}
                      <input
                        aria-label={`Kreator ${abilityNames[key]}`}
                        type="number"
                        min={1}
                        max={30}
                        disabled={mode === 'advance'}
                        value={scores[key]}
                        onChange={(e) => setScores({ ...scores, [key]: Number(e.target.value) })}
                      />
                      <span>
                        {initial ? '' : `Rasa +${racial[key] ?? 0} → `}
                        <b>{finalScores[key]}</b> ({modifier(finalScores[key]) >= 0 ? '+' : ''}
                        {modifier(finalScores[key])})
                      </span>
                    </label>
                  ))}
                </div>
                {!initial &&
                  (race.id === 'half-elf' || (race.id === 'human' && p.subraceId === 'variant')) &&
                  choiceList(
                    'racialAbilities',
                    'Wybierz 2 różne atrybuty rasy',
                    abilities.filter((a) => race.id !== 'half-elf' || a !== 'cha'),
                    2,
                  )}
                {race.id === 'dragonborn' && (
                  <label>
                    Odporność pochodzenia smoczego
                    <select
                      aria-label="Żywioł Dragonborn"
                      value={p.choices.dragonDamage?.[0] ?? 'fire'}
                      onChange={(e) =>
                        setP({ ...p, choices: { ...p.choices, dragonDamage: [e.target.value] } })
                      }
                    >
                      {['fire', 'cold', 'acid', 'lightning', 'poison'].map((key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <p>
                  HP:{' '}
                  {settings.hpMethod === 'average'
                    ? 'średnia według kości klasy'
                    : settings.hpMethod === 'roll'
                      ? 'rzut wykonuje gospodarz i publikuje wynik'
                      : 'przyrost wpisany ręcznie'}
                  .
                </p>
                {settings.hpMethod === 'manual' && (
                  <label>
                    Przyrost HP bez CON
                    <input
                      aria-label="Ręczny przyrost HP"
                      type="number"
                      min={1}
                      max={30}
                      value={hp}
                      onChange={(e) => setHP(Number(e.target.value))}
                    />
                  </label>
                )}
              </>
            )}
            {step === 2 && (
              <>
                <label>
                  Background
                  <select
                    aria-label="Background w kreatorze"
                    value={p.choices.background?.[0] ?? ''}
                    onChange={(e) => {
                      const bg = backgrounds.find((b) => b.id === e.target.value);
                      setP({
                        ...p,
                        choices: {
                          ...p.choices,
                          background: bg ? [bg.id] : [],
                          backgroundSkills: bg?.skills ?? [],
                        },
                      });
                    }}
                  >
                    <option value="">Własne / do ustalenia z DM-em</option>
                    {backgrounds.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.name}
                      </option>
                    ))}
                  </select>
                </label>
                {!!p.choices.background?.length &&
                  choiceList(
                    'backgroundSkills',
                    'Umiejętności backgroundu / zamiana powtórzonych biegłości',
                    Object.keys(skills),
                    2,
                  )}
                {choiceList(
                  'skills',
                  'Biegłe umiejętności',
                  primary.skills.length &&
                    !['half-elf'].includes(race.id) &&
                    !(race.id === 'human' && p.subraceId === 'variant')
                    ? primary.skills
                    : [
                        'acrobatics',
                        'animalHandling',
                        'arcana',
                        'athletics',
                        'deception',
                        'history',
                        'insight',
                        'intimidation',
                        'investigation',
                        'medicine',
                        'nature',
                        'perception',
                        'performance',
                        'persuasion',
                        'religion',
                        'sleightOfHand',
                        'stealth',
                        'survival',
                      ],
                  primary.skillCount +
                    (powerList(p).some((x) => x.id === 'loreSkills') ? 3 : 0) +
                    (race.id === 'half-elf'
                      ? 2
                      : race.id === 'human' && p.subraceId === 'variant'
                        ? 1
                        : 0),
                )}
                {resourceClass &&
                  resourceClass.level >= 3 &&
                  choiceList(
                    'metamagic',
                    'Metamagia',
                    metamagics,
                    resourceClass.level >= 17 ? 4 : resourceClass.level >= 10 ? 3 : 2,
                  )}
                {fighter &&
                  fighter.level >= 3 &&
                  fighter.subclassId === 'battle-master' &&
                  choiceList(
                    'maneuvers',
                    'Manewry',
                    maneuvers,
                    fighter.level >= 15 ? 9 : fighter.level >= 10 ? 7 : fighter.level >= 7 ? 5 : 3,
                  )}
                {warlock &&
                  warlock.level >= 2 &&
                  choiceList(
                    'invocations',
                    'Eldritch Invocations (warunki wyboru sprawdza DM)',
                    invocations,
                    warlock.level >= 18
                      ? 8
                      : warlock.level >= 15
                        ? 7
                        : warlock.level >= 12
                          ? 6
                          : warlock.level >= 9
                            ? 5
                            : warlock.level >= 7
                              ? 4
                              : warlock.level >= 5
                                ? 3
                                : 2,
                  )}
                {mode === 'build' && (
                  <section className="starter-equipment" aria-label="Ekwipunek startowy">
                    <h3>Ekwipunek startowy · {primary.name}</h3>
                    <p>
                      Pakiet pierwszej klasy otrzymujesz raz. Możesz go potem zmienić w ekwipunku.
                    </p>
                    <select
                      aria-label="Zestaw startowego ekwipunku"
                      value={p.choices.startingEquipment?.[0] ?? 'standard'}
                      onChange={(e) =>
                        setP({
                          ...p,
                          choices: { ...p.choices, startingEquipment: [e.target.value] },
                        })
                      }
                    >
                      <option value="standard">Standardowy pakiet klasy</option>
                      <option value="light">Wariant z lekkim pancerzem</option>
                      <option value="none">Własny ekwipunek · zacznij bez przedmiotów</option>
                    </select>
                    <ul>
                      {startingEquipment(
                        primary.id,
                        p.choices.startingEquipment?.[0] ?? 'standard',
                      ).map(([id, n = 1]) => (
                        <li key={id}>
                          {starterName(id)}
                          {n > 1 ? ` × ${n}` : ''}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {settings.allowFeats && race.id === 'human' && p.subraceId === 'variant' && (
                  <RacialFeatChoice
                    plan={plan}
                    previous={initial?.progression}
                    packs={settings.packs}
                    change={(next) => setP({ ...next, classes: p.classes })}
                  />
                )}
              </>
            )}
            {step === 2 && (
              <DevelopmentChoices
                plan={plan}
                scores={finalScores}
                previous={initial?.progression}
                activePacks={settings.packs}
                allowFeats={settings.allowFeats}
                change={(next) => {
                  setP({ ...next, classes: p.classes });
                }}
              />
            )}
            {step === 3 && (
              <div className="builder-review">
                {portrait && (
                  <Media className="review-portrait" src={portrait} alt="Portret postaci" />
                )}
                <h3>{[name || 'Nowa postać', surname].filter(Boolean).join(' ')}</h3>
                <p>
                  {race.name} · poziom łączny {total}
                </p>
                {plan.classes.map((cl) => (
                  <p key={cl.classId}>
                    {designFor(plan, 'class', cl.classId)?.name ??
                      classes.find((c) => c.id === cl.classId)!.name}{' '}
                    {cl.level} ·{' '}
                    {designFor(plan, 'subclass', cl.classId)?.name ??
                      (cl.subclassId || 'bez podklasy')}
                  </p>
                ))}
                <p>
                  Automatycznie: HP, kości wytrzymałości, proficiency, podstawowe sloty / Pact
                  Magic, liczba ataków i obsługiwane zasoby.
                </p>
                <p>
                  Wybrane zaklęcia i wyposażenie trafiają na kartę. Opisy featów i podklas oznaczone
                  „ręcznie” nie wykonują nieobsługiwanych reguł.
                </p>
                {!!errors.length && (
                  <ul className="error-text">
                    {errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </div>
          <BuilderPreview
            name={[name, surname].filter(Boolean).join(' ')}
            portrait={portrait}
            plan={plan}
            scores={projectedDevelopmentScores(plan, finalScores, initial?.progression)}
            errors={errors}
          />
        </div>
        <footer>
          <button
            className="button secondary"
            disabled={step === 0}
            onClick={() => setStep(step - 1)}
          >
            <ArrowLeft size={14} /> Wstecz
          </button>
          <span>{step + 1}/4</span>
          {step < 3 ? (
            <button className="button primary" onClick={() => setStep(step + 1)}>
              Dalej <ArrowRight size={14} />
            </button>
          ) : (
            <button
              className="button primary"
              disabled={busy || errors.length > 0}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await save({
                    name,
                    surname,
                    portrait,
                    plan,
                    abilities: finalScores,
                    hpValue: hp,
                    ownerId: owner || undefined,
                  });
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {mode === 'advance'
                ? 'Zatwierdź awans'
                : mode === 'configure'
                  ? 'Zapisz rozwój'
                  : 'Utwórz postać'}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
