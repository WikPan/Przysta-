import { waterStock, waterLabel } from '../shared/water';
import { DoseUse } from './DoseControls';
import { regenerationText, regenerationSources } from '../shared/regeneration';
import { MindRingControls } from './MindRingControls';
import { darkvisionFeet, effectiveLanguages } from '../shared/character-extras';
import { bonusTitle, bonusSummary } from './ForgeBonus';
import { itemPowers, itemSpell } from '../shared/magic-items';
import { ItemRuleBuilder } from './ItemRuleBuilder';
import { ruleText } from '../shared/item-rules';
import { parseDiceExpression } from '../shared/dice';
import { FeatRule } from './FeatRule';
import { Pouch } from './TableTools';
import { feats } from '../shared/rule-packs';
import { ItemSigil } from './ArcaneSigil';
import { carryingLoad } from '../shared/equipment';
import { RingStorage, type StoreRing } from './RingStorage';
import './magic-items.css';
import { EquipmentLayout, ItemWearFields } from './EquipmentLayout';
import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  SlidersHorizontal,
  Package,
  FlaskConical,
  Shield,
  ChevronDown,
} from 'lucide-react';
import {
  abilities,
  abilityNames,
  skills,
  spellLibrary,
  type Character,
} from '../shared/characters';
import {
  armorParts,
  characterTags,
  effectiveBonuses,
  effectiveFeatures,
  featureLibrary,
  inventoryItemSchema,
  type Feature,
  type InventoryItem,
  type NamedBonus,
} from '../shared/character-extras';
import { conditionNames, type Condition } from '../shared/combat';
import { createId } from './id';
import { Inspect } from './Inspect';
import { damageTypes, damageNames } from '../shared/progression-schema';

const targetLabels: Record<string, string> = {
  checks: 'Testy cech i umiejętności',
  weaponTraining: 'Biegłość w broni',
  spellHalfCover: 'Ignoruj półosłonę czarem',
  minSpeed: 'Minimalny ruch',
  jumpMultiplier: 'Mnożnik skoku',
  speed: 'Ruch pieszy',
  ac: 'Klasa pancerza',
  attack: 'Ataki bronią',
  damage: 'Obrażenia broni',
  spellAttack: 'Atak zaklęciem',
  spellDC: 'Spell save DC',
  initiative: 'Inicjatywa',
  saves: 'Wszystkie save’y',
  ...Object.fromEntries(
    abilities.flatMap((a) => [
      [`save:${a}`, `Save: ${abilityNames[a]}`],
      [`ability:${a}`, `Test: ${abilityNames[a]}`],
    ]),
  ),
  ...Object.fromEntries(Object.entries(skills).map(([key, [label]]) => [`skill:${key}`, label])),
};
export function ListInput({
  value,
  change,
  label,
  placeholder,
  maxLength = 1000,
}: {
  value: string[];
  change: (value: string[]) => void;
  label: string;
  placeholder?: string;
  maxLength?: number;
}) {
  const [text, setText] = useState(value.join(', '));
  useEffect(() => {
    if (
      text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('\0') !== value.join('\0')
    )
      setText(value.join(', '));
  }, [value]);
  return (
    <input
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        change(
          e.target.value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}
export type MaterialOption = { key: string; label: string };
export function componentOptions(c?: Character): MaterialOption[] {
  return [
    ...new Map(
      [
        ...spellLibrary.flatMap((s) => s.materials),
        ...(c?.spells.flatMap((s) => s.materials) ?? []),
        ...(c?.inventory
          .filter((i) => i.location === 'components' && i.componentKey)
          .map((i) => ({ key: i.componentKey, label: i.name })) ?? []),
      ].map((m) => [m.key, { key: m.key, label: m.label }]),
    ).values(),
  ];
}
export const componentKeyFor = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
export function ComponentKindSelect({
  value,
  label,
  options,
  onChange,
  ownLabel,
}: {
  value: string;
  label: string;
  options: MaterialOption[];
  onChange: (value: MaterialOption) => void;
  ownLabel: string;
}) {
  return (
    <select
      aria-label={label}
      value={options.some((k) => k.key === value) ? value : '__own'}
      onChange={(e) =>
        onChange(
          options.find((k) => k.key === e.target.value) ?? {
            key: componentKeyFor(ownLabel),
            label: ownLabel,
          },
        )
      }
    >
      <option value="__own">Własny rodzaj — według nazwy</option>
      {options.map((kind) => (
        <option key={kind.key} value={kind.key}>
          {kind.label}
        </option>
      ))}
    </select>
  );
}
export function BonusRows({
  value,
  change,
  target,
}: {
  value: NamedBonus[];
  change: (value: NamedBonus[]) => void;
  target?: string;
}) {
  const update = (id: string, patch: Partial<NamedBonus>) =>
    change(value.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  return (
    <div className="bonus-editor">
      <div className="extras-heading">
        <strong>Nazwane bonusy</strong>
        <button
          type="button"
          className="text-button"
          onClick={() =>
            change([
              ...value,
              {
                id: createId(),
                label: 'Nowy bonus',
                target: target ?? 'ac',
                value: 1,
                enabled: true,
                note: '',
              },
            ])
          }
        >
          <Plus size={13} /> Dodaj bonus
        </button>
      </div>
      {!target && (
        <div className="bonus-presets" aria-label="Szablony bonusów">
          <button
            type="button"
            className="text-button"
            disabled={value.length >= 15}
            onClick={() =>
              change([
                ...value,
                {
                  id: createId(),
                  label: 'Nekromancja',
                  target: 'spellDC',
                  value: 1,
                  enabled: true,
                  note: '',
                  requiresTags: ['school-necromancy'],
                },
              ])
            }
          >
            DC nekromancji +1
          </button>
          {[
            [
              'Ochrona +1',
              [
                ['ac', 'Ochrona: KP'],
                ['saves', 'Ochrona: rzuty obronne'],
              ],
            ],
            ['Atak bronią +1', [['attack', 'Celność']]],
            ['Obrażenia broni +1', [['damage', 'Obrażenia']]],
            ['DC zaklęć +1', [['spellDC', 'Moc zaklęć']]],
          ].map(([name, entries]) => (
            <button
              key={name as string}
              type="button"
              className="text-button"
              disabled={value.length + (entries as string[][]).length > 15}
              onClick={() =>
                change([
                  ...value,
                  ...(entries as string[][]).map(([stat, label]) => ({
                    id: createId(),
                    label,
                    target: stat,
                    value: 1,
                    enabled: true,
                    note: '',
                  })),
                ])
              }
            >
              {name as string}
            </button>
          ))}
        </div>
      )}
      {value.map((b, i) => (
        <div className="bonus-edit-row" key={b.id}>
          <input
            type="checkbox"
            aria-label={`Aktywny bonus ${i + 1}`}
            checked={b.enabled}
            onChange={(e) => update(b.id, { enabled: e.target.checked })}
          />
          <input
            aria-label={`Nazwa bonusu ${i + 1}`}
            value={b.label}
            maxLength={80}
            onChange={(e) => update(b.id, { label: e.target.value })}
          />
          <select
            aria-label={`Statystyka bonusu ${i + 1}`}
            value={b.target}
            onChange={(e) => update(b.id, { target: e.target.value })}
          >
            {!targetLabels[b.target] && <option value={b.target}>{bonusSummary(b)}</option>}
            {Object.entries(targetLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <input
            aria-label={`Wartość bonusu ${i + 1}`}
            type="number"
            min={-30}
            max={30}
            value={b.value}
            onChange={(e) => update(b.id, { value: Number(e.target.value) })}
          />
          <button
            type="button"
            className="icon-button"
            aria-label={`Usuń bonus ${i + 1}`}
            onClick={() => change(value.filter((item) => item.id !== b.id))}
          >
            <Trash2 size={13} />
          </button>
          <label className="bonus-note">
            Wymagane tagi · wszystkie
            <ListInput
              label={'Warunki bonusu ' + (i + 1)}
              value={b.requiresTags ?? []}
              change={(requiresTags) => update(b.id, { requiresTags })}
              placeholder="np. school-necromancy, fey"
            />
            <small>Oddziel przecinkiem. Puste pole daje premię bezwarunkową.</small>
          </label>
          <input
            className="bonus-note"
            aria-label={`Opis bonusu ${i + 1}`}
            placeholder="Źródło / opis, np. Kamienna skóra, mikstura…"
            value={b.note}
            maxLength={300}
            onChange={(e) => update(b.id, { note: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
}
function FeatureRows({ value, change }: { value: Feature[]; change: (value: Feature[]) => void }) {
  const update = (id: string, patch: Partial<Feature>) =>
    change(value.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  return (
    <div className="features-editor">
      <div className="extras-heading">
        <strong>Cechy i tagi</strong>
        <div>
          <select
            aria-label="Dodaj gotową cechę"
            value=""
            onChange={(e) => {
              const f = featureLibrary.find((f) => f.id === e.target.value);
              if (f) change([...value, { ...structuredClone(f), id: createId() }]);
            }}
          >
            <option value="">Gotowa cecha…</option>
            {featureLibrary.map((f) => (
              <option value={f.id} key={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="text-button"
            onClick={() =>
              change([
                ...value,
                {
                  id: createId(),
                  name: 'Własna cecha',
                  source: 'custom',
                  enabled: true,
                  description: '',
                  immuneConditions: [],
                  advantageConditions: [],
                  immuneTags: [],
                },
              ])
            }
          >
            + Własna
          </button>
        </div>
      </div>
      {value.map((f, i) => (
        <details className="feature-editor" key={f.id}>
          <summary>
            <input
              type="checkbox"
              aria-label={`Aktywna cecha ${i + 1}`}
              checked={f.enabled}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => update(f.id, { enabled: e.target.checked })}
            />
            {f.name}
            <ChevronDown size={13} />
          </summary>
          <div>
            <label>
              Nazwa
              <input
                aria-label={`Nazwa cechy ${i + 1}`}
                maxLength={80}
                value={f.name}
                onChange={(e) => update(f.id, { name: e.target.value })}
              />
            </label>
            <label>
              Źródło
              <select
                value={f.source}
                onChange={(e) => update(f.id, { source: e.target.value as Feature['source'] })}
              >
                <option value="ancestry">Rasa / pochodzenie</option>
                <option value="class">Klasa</option>
                <option value="item">Przedmiot</option>
                <option value="custom">Własne</option>
              </select>
            </label>
            <textarea
              aria-label={`Opis cechy ${i + 1}`}
              maxLength={1000}
              value={f.description}
              onChange={(e) => update(f.id, { description: e.target.value })}
            />
            <label>
              Tagi cechy
              <ListInput
                label={`Tagi cechy ${i + 1}`}
                value={f.tags ?? []}
                change={(tags) => update(f.id, { tags })}
              />
            </label>
            <div className="trait-condition-grid">
              {Object.entries(conditionNames).map(([id, label]) => (
                <div key={id}>
                  <span>{label}</span>
                  <label>
                    <input
                      type="checkbox"
                      checked={f.immuneConditions.includes(id as Condition)}
                      onChange={(e) =>
                        update(f.id, {
                          immuneConditions: e.target.checked
                            ? [...f.immuneConditions, id as Condition]
                            : f.immuneConditions.filter((k) => k !== id),
                        })
                      }
                    />
                    Odporność
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={f.advantageConditions.includes(id as Condition)}
                      onChange={(e) =>
                        update(f.id, {
                          advantageConditions: e.target.checked
                            ? [...f.advantageConditions, id as Condition]
                            : f.advantageConditions.filter((k) => k !== id),
                        })
                      }
                    />
                    Adv. save
                  </label>
                </div>
              ))}
            </div>
            <label>
              Tagi efektów, na które jesteś odporny
              <ListInput
                label={`Odporne tagi ${i + 1}`}
                placeholder="magical-sleep"
                value={f.immuneTags}
                change={(immuneTags) => update(f.id, { immuneTags })}
              />
            </label>
            <button
              type="button"
              className="text-button danger"
              onClick={() => change(value.filter((item) => item.id !== f.id))}
            >
              Usuń cechę
            </button>
            <label>
              <input
                type="checkbox"
                checked={!!f.magicResistance}
                onChange={(e) => update(f.id, { magicResistance: e.target.checked })}
              />{' '}
              Advantage na save przeciw zaklęciom (Magic Resistance)
            </label>
            <div className="damage-defense-editor">
              {(
                [
                  'damageResistances',
                  'damageImmunities',
                  'damageVulnerabilities',
                  'nonmagicalResistances',
                  'nonmagicalImmunities',
                  'magicalResistances',
                ] as const
              ).map((field, n) => (
                <fieldset key={field}>
                  <legend>
                    {
                      [
                        'Odporności · połowa',
                        'Niewrażliwości · zero',
                        'Podatności · podwójne',
                        'Niemagiczne · połowa',
                        'Niemagiczne · zero',
                        'Magiczne · połowa',
                      ][n]
                    }
                  </legend>
                  {damageTypes.map((type) => (
                    <label key={type} className={`damage-${type}`}>
                      <input
                        type="checkbox"
                        checked={f[field]?.includes(type) ?? false}
                        onChange={(e) =>
                          update(f.id, {
                            [field]: e.target.checked
                              ? [...(f[field] ?? []), type]
                              : (f[field] ?? []).filter((k) => k !== type),
                          })
                        }
                      />
                      {damageNames[type]}
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
export function ArmorValue({ character: c }: { character: Character }) {
  const parts = armorParts(c),
    value = parts.reduce((s, p) => s + p.value, 0);
  return (
    <Inspect
      label="Skąd wynika klasa pancerza?"
      content={
        <>
          <div className="stat-breakdown">
            {parts.map((p, i) => (
              <div key={i}>
                <span>{p.label}</span>
                <b>
                  {i && p.value >= 0 ? '+' : ''}
                  {p.value}
                </b>
              </div>
            ))}
          </div>
          <strong>KP = {value}</strong>
        </>
      }
    >
      {value}
    </Inspect>
  );
}
export function ArmorBonuses({
  character: c,
  save,
  busy,
}: {
  character: Character;
  save: (c: Character) => Promise<boolean>;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false),
    [bonuses, setBonuses] = useState<NamedBonus[]>([]),
    revision = useRef(c.revision);
  return (
    <>
      <button
        className="armor-adjust"
        aria-label="Modyfikuj bonusy KP"
        title="Dodaj nazwany bonus do KP"
        onClick={() => {
          revision.current = c.revision;
          setBonuses(structuredClone(c.modifiers.filter((b) => b.target === 'ac')));
          setOpen((v) => !v);
        }}
      >
        <SlidersHorizontal size={13} />
      </button>
      {open && (
        <div className="armor-bonus-popover">
          <strong>Bonusy do klasy pancerza</strong>
          <BonusRows value={bonuses} change={setBonuses} target="ac" />
          <div className="header-buttons">
            <button type="button" className="button secondary" onClick={() => setOpen(false)}>
              Anuluj
            </button>
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={async () => {
                if (
                  await save({
                    ...c,
                    revision: revision.current,
                    modifiers: [...c.modifiers.filter((b) => b.target !== 'ac'), ...bonuses],
                  })
                )
                  setOpen(false);
              }}
            >
              Zapisz bonusy KP
            </button>
          </div>
          <p>Wyposażone przedmioty dodają własne bonusy osobno.</p>
        </div>
      )}
    </>
  );
}
export function CharacterTraits({
  character: c,
  save,
  busy,
}: {
  character: Character;
  save: (c: Character) => Promise<boolean>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<Character | null>(null);
  const bonuses = effectiveBonuses(c),
    features = effectiveFeatures(c);

  return (
    <section className="sheet-section character-traits">
      <div className="sheet-section-heading">
        <h2>Cechy, biegłości i bonusy</h2>
        <button className="text-button" onClick={() => setDraft(draft ? null : structuredClone(c))}>
          {draft ? 'Zamknij edycję' : 'Edytuj cechy'}
        </button>
      </div>
      {regenerationSources(c).map(({ key, rule, name }) => {
        const remaining =
          rule.minutes * 10 - (c.regenerationTimers?.find((t) => t.key === key)?.rounds ?? 0);
        return (
          <p key={key}>
            {name} · {regenerationText(rule)} ·{' '}
            {c.hp.current > 0
              ? 'następne za ' + (remaining / 10).toLocaleString('pl-PL') + ' min'
              : 'wymaga co najmniej 1 HP'}
          </p>
        );
      })}
      <details className="tag-summary">
        <summary>Tagi postaci · {characterTags(c).length}</summary>
        {characterTags(c).map((t) => (
          <span key={t}>{t}</span>
        ))}
      </details>
      <div className="trait-summary">
        <div>
          <small>JĘZYKI</small>
          <p>{effectiveLanguages(c).join(' · ') || 'Nie ustawiono'}</p>
        </div>
        <div>
          <small>WIDZENIE W CIEMNOŚCI</small>
          <p>
            {darkvisionFeet(c) ? darkvisionFeet(c) + ' stóp · sprawdź linijką na mapie' : 'Brak'}
          </p>
        </div>
        <div>
          <small>WYGLĄD</small>
          <p>
            {[
              c.beard === 'full' ? 'Pełna broda' : c.beard === 'thick' ? 'Gęsta broda' : '',
              ...(c.appearanceChanges ?? []),
            ]
              .filter(Boolean)
              .join(' · ') || '—'}
          </p>
        </div>
        <div>
          <small>PANCERZE</small>
          <p>{c.proficiencies.armor.join(' · ') || 'Brak biegłości'}</p>
        </div>
        <div>
          <small>BROŃ I NARZĘDZIA</small>
          <p>
            {[...c.proficiencies.weapons, ...c.proficiencies.tools].join(' · ') || 'Nie ustawiono'}
          </p>
        </div>
      </div>
      <div className="active-bonuses">
        {bonuses.map((b, i) => (
          <Inspect
            key={`${b.id}-${i}`}
            label={b.label}
            content={
              <>
                <p>{bonusSummary(b)}</p>
                <p>
                  {b.source} · {b.note} {b.requiresTags?.join(' + ')}
                </p>
              </>
            }
          >
            <span className={b.value < 0 ? 'negative' : 'positive'}>
              {bonusTitle(b.target) === 'Premia'
                ? (b.value >= 0 ? '+' : '') + b.value + ' ' + b.label
                : bonusSummary(b)}
            </span>
          </Inspect>
        ))}
        {features.map((f, i) => (
          <Inspect
            key={`${f.id}-${i}`}
            label={f.name}
            content={
              <>
                {feats.some((feat) => feat.name === f.name) ? (
                  <FeatRule feat={feats.find((feat) => feat.name === f.name)!} />
                ) : (
                  <p>{f.description}</p>
                )}
                <p>
                  {f.immuneConditions.length
                    ? `Odporności: ${f.immuneConditions.map((k) => conditionNames[k]).join(', ')}`
                    : ''}
                </p>
                <p>{f.immuneTags.join(', ')}</p>
              </>
            }
          >
            <span className="feature-chip">{f.name}</span>
          </Inspect>
        ))}
      </div>
      {!bonuses.length && !features.length && (
        <p className="field-note">Aktywne premie i cechy pojawią się tutaj.</p>
      )}
      {draft && (
        <form
          className="extras-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await save({
                ...c,
                revision: draft.revision,
                languages: draft.languages,
                proficiencies: draft.proficiencies,
                modifiers: draft.modifiers,
                features: draft.features,
                componentMode: draft.componentMode,
                ritualCasting: draft.ritualCasting,
                alignment: draft.alignment,
                creatureType: draft.creatureType,
              })
            )
              setDraft(null);
          }}
        >
          <div className="editor-grid">
            <label className="sheet-field">
              <span>Języki (po przecinku)</span>
              <ListInput
                label="Języki postaci"
                value={draft.languages}
                change={(languages) => setDraft({ ...draft, languages })}
              />
            </label>
            {(['armor', 'weapons', 'tools'] as const).map((key, i) => (
              <label className="sheet-field" key={key}>
                <span>{['Biegłości pancerzy', 'Biegłości broni', 'Biegłości narzędzi'][i]}</span>
                <ListInput
                  label={['Biegłości pancerzy', 'Biegłości broni', 'Biegłości narzędzi'][i]}
                  value={draft.proficiencies[key]}
                  change={(values) =>
                    setDraft({ ...draft, proficiencies: { ...draft.proficiencies, [key]: values } })
                  }
                />
              </label>
            ))}
            <label className="sheet-field">
              <span>Komponenty zwykłe</span>
              <select
                aria-label="Tryb komponentów"
                value={draft.componentMode}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    componentMode: e.target.value as Character['componentMode'],
                  })
                }
              >
                <option value="pouch">Component pouch</option>
                <option value="focus">Fokus</option>
                <option value="strict">Dokładne śledzenie składników</option>
                <option value="none">Bez woreczka / fokusu</option>
              </select>
            </label>
            <label className="sheet-field">
              <span>Rytuały</span>
              <select
                aria-label="Zdolność rzucania rytuałów"
                value={draft.ritualCasting}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ritualCasting: e.target.value as Character['ritualCasting'],
                  })
                }
              >
                <option value="none">Brak zdolności rytualnej</option>
                <option value="prepared">Tylko przygotowane</option>
                <option value="book">Z księgi, także nieprzygotowane</option>
              </select>
            </label>
            <label className="sheet-field">
              <span>Charakter</span>
              <select
                value={draft.alignment ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    alignment: (e.target.value as Character['alignment']) || undefined,
                  })
                }
              >
                <option value="">Nieokreślony</option>
                <option value="good">Dobry</option>
                <option value="neutral">Neutralny</option>
                <option value="evil">Zły</option>
              </select>
            </label>
            <label className="sheet-field">
              <span>Rodzaj istoty</span>
              <select
                aria-label="Rodzaj istoty"
                value={draft.creatureType}
                onChange={(e) =>
                  setDraft({ ...draft, creatureType: e.target.value as Character['creatureType'] })
                }
              >
                {[
                  'giant',
                  'plant',
                  'aberration',
                  'object',
                  'humanoid',
                  'undead',
                  'construct',
                  'beast',
                  'fey',
                  'fiend',
                  'celestial',
                  'dragon',
                  'elemental',
                  'other',
                ].map((key) => (
                  <option key={key} value={key}>
                    {key === 'object' ? 'Przedmiot / obiekt' : key}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <BonusRows
            value={draft.modifiers}
            change={(modifiers) => setDraft({ ...draft, modifiers })}
          />
          <FeatureRows
            value={draft.features}
            change={(features) => setDraft({ ...draft, features })}
          />
          <div className="editor-footer">
            <button type="button" className="button secondary" onClick={() => setDraft(null)}>
              Anuluj
            </button>
            <button type="submit" className="button primary" disabled={busy}>
              Zapisz cechy i bonusy
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
export type InventoryLocation = InventoryItem['location'];
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
import { RelicActions } from './RelicControls';
export function InventoryPanel({
  relicSession,
  relicNotify,
  character: c,
  location,
  save,
  busy,
  onCast,
  onUse,
  onStore,
  characters,
}: {
  character: Character;
  characters?: Character[];
  onStore?: StoreRing;
  location: InventoryLocation;
  save: (c: Character) => Promise<boolean>;
  busy: boolean;
  onCast?: (spellId: string, itemId: string) => void;
  relicSession?: import('./useSession').Session;
  relicNotify?: (s: string) => void;
  onUse?: (itemId: string, targetId?: string, choice?: string) => void;
}) {
  const [draft, setDraft] = useState<InventoryItem | null>(null),
    [error, setError] = useState(''),
    revision = useRef(c.revision);
  const [inventoryQuery, setInventoryQuery] = useState(''),
    [category, setCategory] = useState('all');
  const items = c.inventory.filter(
    (i) =>
      i.location === location &&
      (category === 'all' || i.category === category) &&
      `${i.name} ${i.description} ${(i.tags ?? []).join(' ')}`
        .toLowerCase()
        .includes(inventoryQuery.toLowerCase()),
  );
  const kinds = componentOptions(c);
  const edit = (item?: InventoryItem) => {
    revision.current = c.revision;
    setError('');
    setDraft(
      item
        ? structuredClone(item)
        : {
            id: createId(),
            name: '',
            location,
            quantity: 1,
            equipped: false,
            requiresAttunement: false,
            attuned: false,
            description: '',
            componentKey: '',
            unitValueGP: 0,
            weight: 0,
            bonuses: [],
            features: [],
            charges: null,
            grantedSpell: '',
            spellDC: null,
          },
    );
  };
  const commit = async () => {
    if (draft?.consumable) {
      try {
        parseDiceExpression(draft.consumable.expression);
      } catch (e) {
        setError((e as Error).message);
        return;
      }
    }
    const parsed = inventoryItemSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (
      await save({
        ...c,
        revision: revision.current,
        inventory: c.inventory.some((i) => i.id === parsed.data.id)
          ? c.inventory.map((i) => (i.id === parsed.data.id ? parsed.data : i))
          : [...c.inventory, parsed.data],
      })
    )
      setDraft(null);
  };
  return (
    <section className="inventory-panel">
      <label>
        Monety (gp)
        <input
          key={`money:${c.id}:${c.revision}`}
          type="number"
          min="0"
          defaultValue={c.money.gp}
          onBlur={(e) => {
            const gp = Number(e.target.value);
            if (Number.isFinite(gp) && gp >= 0 && gp !== c.money.gp)
              void save({ ...c, money: { gp } });
          }}
        />
      </label>
      <div className="inventory-summary">
        <span>
          Majątek <b>{c.money.gp.toFixed(2)} gp</b>
        </span>
        <span>
          {waterStock(c).capacity > 0 && (
            <b>
              Woda · {waterLabel(waterStock(c).remaining)} / {waterLabel(waterStock(c).capacity)}{' '}
              ·{' '}
            </b>
          )}
          Ładunek{' '}
          <b>
            {carryingLoad(c).weight.toFixed(1)} / {carryingLoad(c).capacity} lb
          </b>
        </span>
        <span>
          Dostrojenie{' '}
          <b>
            {c.inventory.filter((i) => i.attuned && i.requiresAttunement && i.quantity > 0).length}
            /3
          </b>
        </span>
      </div>
      <div className="attunement-summary" aria-label="Aktywne dostrojenie">
        {c.inventory
          .filter((i) => i.requiresAttunement && i.attuned && i.quantity > 0)
          .map((i) => (
            <span key={i.id}>
              {i.name} · {i.equipped && i.location === 'equipment' ? 'aktywny' : 'niewyposażony'}
            </span>
          ))}
      </div>
      <div className="inventory-toolbar">
        <label>
          Szukaj w ekwipunku
          <input
            aria-label="Szukaj w ekwipunku"
            placeholder="Nazwa, opis lub tag…"
            value={inventoryQuery}
            onChange={(e) => setInventoryQuery(e.target.value)}
          />
        </label>
        <label>
          Rodzaj przedmiotu
          <select
            aria-label="Filtr przedmiotów"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">Wszystkie rodzaje</option>
            {[
              ...new Set(
                c.inventory
                  .filter((i) => i.location === location)
                  .map((i) => i.category)
                  .filter(Boolean),
              ),
            ].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>
      {location === 'equipment' && <EquipmentLayout character={c} save={save} busy={busy} />}
      {location === 'components' && <Pouch card={c} />}
      <div className="sheet-section-heading">
        <div>
          <h2>
            {location === 'components' ? (
              <FlaskConical size={16} />
            ) : location === 'backpack' ? (
              <Package size={16} />
            ) : (
              <Shield size={16} />
            )}{' '}
            {location === 'components'
              ? 'Component pouch'
              : location === 'backpack'
                ? 'Plecak'
                : 'Wyposażenie użytkowe'}
          </h2>
          <p>
            {location === 'components'
              ? 'Kosztowne i zużywane składniki są sprawdzane przed rzutem.'
              : 'Przedmioty z aktywnym wyposażeniem doliczają swoje bonusy.'}
          </p>
        </div>
        <button className="button primary" disabled={busy} onClick={() => edit()}>
          <Plus size={14} /> Dodaj przedmiot
        </button>
        {location === 'equipment' && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => {
              revision.current = c.revision;
              setDraft(
                inventoryItemSchema.parse({
                  id: createId(),
                  name: 'Wand of Fireballs',
                  location: 'equipment',
                  quantity: 1,
                  equipped: true,
                  requiresAttunement: true,
                  chargeCasting: { baseCost: 1, upcast: true },
                  tags: ['spellcaster-attunement'],
                  description:
                    'Wymaga dostrojenia. Odnawia 1d6+1 ładunków o świcie; po ostatnim ładunku ryzyko zniszczenia na 1.',
                  charges: {
                    max: 7,
                    remaining: 7,
                    recharge: 'dawn',
                    recovery: '1d6+1',
                    destroyOnEmpty: true,
                  },
                  grantedSpell: 'fireball',
                  spellDC: 15,
                }),
              );
            }}
          >
            Szablon różdżki
          </button>
        )}
      </div>
      {draft && (
        <form
          className="item-editor"
          onSubmit={(e) => {
            e.preventDefault();
            void commit();
          }}
        >
          <div className="editor-grid">
            <label className="sheet-field">
              <span>Nazwa przedmiotu</span>
              <input
                aria-label="Nazwa przedmiotu"
                required
                maxLength={80}
                value={draft.name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    name: e.target.value,
                    componentKey:
                      !draft.componentKey || draft.componentKey === slug(draft.name)
                        ? (kinds.find(
                            (k) =>
                              k.label.toLocaleLowerCase() === e.target.value.toLocaleLowerCase(),
                          )?.key ?? slug(e.target.value))
                        : draft.componentKey,
                  })
                }
              />
            </label>
            <label className="sheet-field">
              <span>Liczba sztuk</span>
              <input
                aria-label="Liczba sztuk przedmiotu"
                required
                type="number"
                min={0}
                max={100000}
                value={draft.quantity}
                onChange={(e) => setDraft({ ...draft, quantity: Number(e.target.value) })}
              />
            </label>
            <label className="sheet-field">
              <span>Miejsce</span>
              <select
                aria-label="Miejsce przedmiotu"
                value={draft.location}
                onChange={(e) =>
                  setDraft({ ...draft, location: e.target.value as InventoryLocation })
                }
              >
                <option value="equipment">Wyposażenie</option>
                <option value="backpack">Plecak</option>
                <option value="components">Component pouch</option>
              </select>
            </label>
            <label className="sheet-field">
              <span>Wartość jednej sztuki (gp)</span>
              <input
                aria-label="Wartość jednostki w gp"
                type="number"
                min={0}
                max={1000000}
                step="0.01"
                value={draft.unitValueGP}
                onChange={(e) => setDraft({ ...draft, unitValueGP: Number(e.target.value) })}
              />
            </label>
            <label className="sheet-field">
              <span>Waga jednej sztuki (lb)</span>
              <input
                aria-label="Waga przedmiotu"
                type="number"
                min={0}
                max={1000}
                step="0.01"
                value={draft.weight}
                onChange={(e) => setDraft({ ...draft, weight: Number(e.target.value) })}
              />
            </label>
            {draft.location === 'components' && (
              <label className="sheet-field">
                <span>Rodzaj składnika</span>
                <ComponentKindSelect
                  label="Rodzaj składnika"
                  value={draft.componentKey}
                  options={kinds}
                  ownLabel={draft.name}
                  onChange={(kind) => setDraft({ ...draft, componentKey: kind.key })}
                />
              </label>
            )}
          </div>
          {draft.location !== 'components' && (
            <ItemRuleBuilder c={c} item={draft} change={setDraft} />
          )}
          <label className="sheet-field">
            <span>Opis / notatka</span>
            <textarea
              aria-label="Opis przedmiotu"
              maxLength={1000}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </label>
          <div className="editor-grid">
            <label>
              Rodzaj przedmiotu
              <select
                aria-label="Rodzaj przedmiotu"
                value={draft.category ?? 'gear'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    category: e.target.value as InventoryItem['category'],
                    consumable:
                      e.target.value === 'potion'
                        ? (draft.consumable ?? {
                            kind: 'healing',
                            expression: '2d4+2',
                            cost: 'action',
                          })
                        : draft.category === 'potion'
                          ? null
                          : draft.consumable,
                  })
                }
              >
                {['weapon', 'armor', 'potion', 'component', 'ammunition', 'gear', 'magic'].map(
                  (k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>
              Tagi przedmiotu
              <ListInput
                label="Tagi przedmiotu"
                value={draft.tags ?? []}
                change={(tags) => setDraft({ ...draft, tags })}
                placeholder="potion, improvised…"
              />
            </label>
          </div>
          {draft.category === 'potion' && (
            <div className="editor-grid">
              <label>
                Efekt mikstury
                <select
                  disabled={!!draft.consumable?.mix}
                  value={draft.consumable?.kind ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      consumable: e.target.value
                        ? {
                            kind: e.target.value as 'healing' | 'temp',
                            expression: draft.consumable?.expression ?? '2d4+2',
                            cost: draft.consumable?.cost ?? 'action',
                          }
                        : null,
                    })
                  }
                >
                  {draft.consumable?.mix && <option value="mix">Receptura z Kuźni</option>}
                  <option value="">Opisowy</option>
                  <option value="healing">Leczenie</option>
                  <option value="temp">Tymczasowe HP</option>
                </select>
              </label>
              {draft.consumable && !draft.consumable.mix && (
                <>
                  <label>
                    Rzut mikstury
                    <input
                      maxLength={100}
                      value={draft.consumable.expression}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          consumable: { ...draft.consumable!, expression: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    Koszt mikstury
                    <select
                      value={draft.consumable.cost}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          consumable: {
                            ...draft.consumable!,
                            cost: e.target.value as 'action' | 'bonus' | 'free',
                          },
                        })
                      }
                    >
                      <option value="action">Akcja</option>
                      <option value="bonus">Bonus akcja</option>
                      <option value="free">Bez akcji</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          )}
          <label className="sheet-check">
            <input
              type="checkbox"
              checked={!!draft.quickAccess}
              onChange={(e) => setDraft({ ...draft, quickAccess: e.target.checked })}
            />
            Przypnij do szybkich akcji w walce
          </label>
          <label className="sheet-check">
            <input
              type="checkbox"
              checked={draft.tags?.includes('improvised') ?? false}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  tags: [
                    ...(draft.tags ?? []).filter((t) => t !== 'improvised'),
                    ...(e.target.checked ? ['improvised'] : []),
                  ],
                })
              }
            />
            Można rzucać jako przedmiot improwizowany · 1d4, STR, 20/60 stóp
          </label>
          {draft.tags?.includes('improvised') && (
            <label className="sheet-check">
              <input
                type="checkbox"
                checked={draft.tags.includes('handaxe')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tags: [
                      ...(draft.tags ?? []).filter((t) => t !== 'handaxe'),
                      ...(e.target.checked ? ['handaxe'] : []),
                    ],
                  })
                }
              />
              Siekierka · zamiast 1d4 użyj 1d6 siecznych + STR
            </label>
          )}
          <ItemWearFields item={draft} change={setDraft} />
          {draft.location === 'equipment' && (
            <>
              <label className="sheet-check">
                <input
                  type="checkbox"
                  checked={!!draft.charges}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      charges: e.target.checked
                        ? {
                            max: 7,
                            remaining: 7,
                            recharge: 'dawn',
                            recovery: '1d6+1',
                            destroyOnEmpty: false,
                          }
                        : null,
                    })
                  }
                />{' '}
                Przedmiot z ładunkami
              </label>
              {draft.charges && (
                <div className="editor-grid">
                  <label>
                    Maksimum ładunków
                    <input
                      aria-label="Maksimum ładunków"
                      type="number"
                      min={1}
                      max={100}
                      value={draft.charges.max}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          charges: { ...draft.charges!, max: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label>
                    Pozostałe ładunki
                    <input
                      aria-label="Pozostałe ładunki"
                      type="number"
                      min={0}
                      max={draft.charges.max}
                      value={draft.charges.remaining}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          charges: { ...draft.charges!, remaining: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label>
                    Odnowienie
                    <select
                      aria-label="Odnowienie ładunków"
                      value={draft.charges.recharge}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          charges: { ...draft.charges!, recharge: e.target.value as 'dawn' },
                        })
                      }
                    >
                      <option value="short">Short rest</option>
                      <option value="long">Long rest</option>
                      <option value="dawn">Świt</option>
                      <option value="none">Ręcznie</option>
                    </select>
                  </label>
                  <label>
                    Wzór odnowienia
                    <input
                      aria-label="Wzór odnowienia"
                      placeholder="Puste = do maksimum"
                      value={draft.charges.recovery}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          charges: { ...draft.charges!, recovery: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    Zaklęcie z przedmiotu
                    <select
                      aria-label="Zaklęcie z przedmiotu"
                      value={draft.grantedSpell}
                      onChange={(e) => setDraft({ ...draft, grantedSpell: e.target.value })}
                    >
                      <option value="">Brak</option>
                      {spellLibrary.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Stałe DC przedmiotu
                    <input
                      aria-label="DC przedmiotu"
                      type="number"
                      min={0}
                      max={40}
                      value={draft.spellDC ?? ''}
                      placeholder="DC postaci"
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          spellDC: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.charges.destroyOnEmpty}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          charges: { ...draft.charges!, destroyOnEmpty: e.target.checked },
                        })
                      }
                    />{' '}
                    Ostatni ładunek: zniszczenie na 1 z d20
                  </label>
                </div>
              )}
              <label className="sheet-check">
                <input
                  type="checkbox"
                  checked={draft.equipped}
                  onChange={(e) =>
                    setDraft({ ...draft, equipped: e.target.checked, stowedAt: undefined })
                  }
                />
                Wyposażony — bonusy i cechy aktywne
              </label>
              <BonusRows
                value={draft.bonuses}
                change={(bonuses) => setDraft({ ...draft, bonuses })}
              />
              <FeatureRows
                value={draft.features}
                change={(features) => setDraft({ ...draft, features })}
              />
            </>
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <div className="editor-footer">
            <button type="button" className="button secondary" onClick={() => setDraft(null)}>
              Anuluj
            </button>
            <button type="submit" disabled={busy} className="button primary">
              Zapisz przedmiot
            </button>
          </div>
        </form>
      )}
      <div className="inventory-items">
        {location === 'components' &&
          [
            ...new Map(
              c.spells
                .filter((sp) => sp.prepared)
                .flatMap((sp) =>
                  sp.materials.map((m) => [m.key, { ...m, spell: sp.name }] as const),
                ),
            ).values(),
          ].map((m) => {
            const count = c.inventory
              .filter(
                (i) =>
                  i.location === 'components' &&
                  i.componentKey === m.key &&
                  i.unitValueGP >= m.costGP,
              )
              .reduce((n, i) => n + i.quantity, 0);
            return count < m.quantity ? (
              <article className="component-missing" key={m.key}>
                <div>
                  <strong>{m.label}</strong>
                  <small>
                    {m.spell} · {count}/{m.quantity} · {m.consumed ? 'zużywany' : 'wymagany'}
                    {m.costGP ? ` · ${m.costGP} gp` : ''}
                  </small>
                </div>
                <span>Brak</span>
                <button
                  disabled={busy}
                  onClick={() =>
                    edit(
                      inventoryItemSchema.parse({
                        id: createId(),
                        name: m.label,
                        location: 'components',
                        quantity: 0,
                        componentKey: m.key,
                        unitValueGP: m.costGP,
                        category: 'component',
                      }),
                    )
                  }
                >
                  Zaplanuj zakup
                </button>
              </article>
            ) : null;
          })}
        {items.map((item) => (
          <article key={item.id} className="inventory-item">
            <div>
              <strong className="item-name-with-sigil">
                <ItemSigil item={item} />
                {item.name}
              </strong>
              {item.hitRules?.map((r) => (
                <p key={r.id} className="rule-preview">
                  {r.enabled ? '' : 'Wyłączony · '}
                  {ruleText(r)}
                </p>
              ))}
              {!!item.tags?.length && (
                <div className="item-tag-chips">
                  {item.tags.map((tag) => (
                    <span key={tag}>
                      {tag === 'improvised'
                        ? 'Rzut improwizowany'
                        : tag === 'potion'
                          ? 'Mikstura'
                          : tag}
                    </span>
                  ))}
                </div>
              )}
              <small>
                {item.componentKey && location === 'components'
                  ? `${kinds.find((k) => k.key === item.componentKey)?.label ?? item.name} · `
                  : ''}
                {item.unitValueGP} gp / szt.{item.description ? ` · ${item.description}` : ''}
              </small>
              {item.equipped && item.location === 'equipment' && (
                <span className="positive">
                  Wyposażony ·{' '}
                  {item.bonuses
                    .filter((b) => b.enabled)
                    .map(bonusSummary)
                    .join(' · ')}
                </span>
              )}
            </div>
            {relicSession && relicNotify && (
              <RelicActions c={c} item={item} session={relicSession} notify={relicNotify} />
            )}
            {relicSession && relicNotify && (
              <MindRingControls c={c} item={item} session={relicSession} notify={relicNotify} />
            )}
            {item.spellStoring && (
              <RingStorage
                item={item}
                character={c}
                characters={characters}
                busy={busy}
                onCast={onCast}
                onStore={onStore}
              />
            )}
            <div className="quantity-controls">
              {item.consumable?.mix && onUse ? (
                <DoseUse
                  c={c}
                  session={relicSession}
                  item={item}
                  busy={busy}
                  use={(t, p) => onUse(item.id, t, p)}
                />
              ) : (
                item.consumable &&
                onUse && (
                  <button
                    className="button secondary"
                    disabled={busy || !item.quantity}
                    onClick={() => onUse(item.id)}
                  >
                    {item.consumable.kind === 'healing'
                      ? 'Wypij / ulecz'
                      : item.consumable.kind === 'temp'
                        ? 'Użyj · tymcz. HP'
                        : 'Wypij'}{' '}
                    ·{' '}
                    {item.consumable.rounds
                      ? item.consumable.rounds + ' rund'
                      : item.consumable.expression}
                  </button>
                )
              )}
              {itemPowers(item).map(
                (item) =>
                  item.charges && (
                    <div key={item.grantedSpell} className="item-charges">
                      <small>{itemSpell(item, item.grantedSpell)?.name}</small>
                      <strong>
                        {item.chargeCasting?.baseCost === 0
                          ? 'Bez limitu'
                          : item.charges.remaining +
                            '/' +
                            item.charges.max +
                            ' ładunków · koszt ' +
                            (item.chargeCasting?.baseCost ?? 1)}
                      </strong>
                      <small>
                        {item.charges.recharge === 'dawn'
                          ? 'Świt'
                          : item.charges.recharge === 'short'
                            ? 'Short rest'
                            : item.charges.recharge === 'long'
                              ? 'Long rest'
                              : 'Ręcznie'}
                      </small>
                      {item.grantedSpell && onCast && (
                        <button
                          disabled={
                            busy ||
                            !item.equipped ||
                            item.location !== 'equipment' ||
                            !item.quantity ||
                            (!item.charges.risk &&
                              item.charges.remaining < (item.chargeCasting?.baseCost ?? 1) &&
                              !(
                                item.forge?.slot &&
                                c.slots[
                                  (item.forge?.castLevel ??
                                    itemSpell(item, item.grantedSpell)?.level ??
                                    0) - 1
                                ]?.remaining
                              )) ||
                            (item.requiresAttunement && !item.attuned)
                          }
                          onClick={() => onCast(item.grantedSpell, item.id)}
                        >
                          Rzuć z przedmiotu
                        </button>
                      )}
                    </div>
                  ),
              )}
              <button
                aria-label={`Usuń sztukę ${item.name}`}
                disabled={busy || !item.quantity}
                onClick={() =>
                  void save({
                    ...c,
                    inventory: c.inventory.map((i) =>
                      i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i,
                    ),
                  })
                }
              >
                −
              </button>
              <b>{item.quantity}</b>
              <button
                aria-label={`Dodaj sztukę ${item.name}`}
                disabled={busy || item.quantity >= 100000}
                onClick={() =>
                  void save({
                    ...c,
                    inventory: c.inventory.map((i) =>
                      i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i,
                    ),
                  })
                }
              >
                +
              </button>
            </div>
            {(item.location === 'equipment' ||
              !!item.armorProfile ||
              c.weapons.some((w) => w.id === item.id)) && (
              <button
                className="text-button"
                disabled={busy || !item.quantity}
                onClick={() =>
                  void save({
                    ...c,
                    inventory: c.inventory.map((i) =>
                      i.id === item.id
                        ? {
                            ...i,
                            equipped: !i.equipped,
                            stowedAt: undefined,
                            location: 'equipment',
                          }
                        : i,
                    ),
                  })
                }
              >
                {item.equipped ? 'Zdejmij' : 'Wyposaż'}
              </button>
            )}
            <button className="text-button" onClick={() => edit(item)}>
              Edytuj
            </button>
            <button
              className="icon-button"
              aria-label={`Usuń przedmiot ${item.name}`}
              disabled={busy}
              onClick={() =>
                void save({ ...c, inventory: c.inventory.filter((i) => i.id !== item.id) })
              }
            >
              <Trash2 size={14} />
            </button>
          </article>
        ))}
      </div>
      {!items.length && !draft && (
        <div className="sheet-empty">
          <Package size={25} />
          <p>To miejsce jest puste. Dodaj pierwszy przedmiot.</p>
        </div>
      )}
      <p className="field-note">
        W tym miejscu {items.reduce((sum, i) => sum + i.quantity * i.weight, 0).toFixed(1)} lb ·{' '}
        {items.reduce((sum, i) => sum + i.quantity, 0)} szt. Łączna masa{' '}
        {c.inventory.reduce((sum, i) => sum + i.quantity * i.weight, 0).toFixed(1)} /{' '}
        {carryingLoad(c).capacity} lb udźwigu (STR × 15 × rozmiar).{' '}
        {carryingLoad(c).overloaded ? 'Przekroczony udźwig — uzgodnij ruch z DM-em.' : ''}
      </p>
    </section>
  );
}
