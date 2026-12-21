import { spellTagNames } from '../shared/spell-tags';
import { twinFlag } from '../shared/magic';
import { useState, useEffect, type FormEvent } from 'react';
import {
  spellLibrary,
  spellSchema,
  weaponSchema,
  type DiceSpec,
  type Spell,
  type Weapon,
} from '../shared/characters';
import { NumberField } from './CharacterEditor';
import { createId } from './id';
import { conditionNames, type Condition } from '../shared/combat';
import {
  ListInput,
  ComponentKindSelect,
  componentOptions,
  componentKeyFor,
  type MaterialOption,
} from './CharacterExtras';

export function DiceFields({
  value,
  change,
  prefix,
}: {
  value: DiceSpec;
  change: (value: DiceSpec) => void;
  prefix: string;
}) {
  return (
    <div className="editor-grid">
      <NumberField
        label={`${prefix}: liczba kości`}
        min={0}
        max={40}
        value={value.count}
        onChange={(n) => change({ ...value, count: n })}
      />
      <label className="sheet-field">
        <span>{prefix}: kość</span>
        <select
          value={value.sides}
          onChange={(e) => change({ ...value, sides: e.target.value as DiceSpec['sides'] })}
        >
          {['4', '6', '8', '10', '12', '20'].map((d) => (
            <option key={d} value={d}>
              k{d}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label={`${prefix}: stały bonus`}
        max={30}
        value={value.bonus}
        onChange={(n) => change({ ...value, bonus: n })}
      />
      <label className="sheet-field">
        <span>{prefix}: typ</span>
        <input
          value={value.type}
          maxLength={40}
          onChange={(e) => change({ ...value, type: e.target.value })}
        />
      </label>
    </div>
  );
}
export function WeaponEditor({
  initial,
  busy,
  save,
  close,
  embedded = false,
  onDraftChange,
}: {
  initial?: Weapon;
  busy: boolean;
  save: (w: Weapon) => Promise<void>;
  close: () => void;
  embedded?: boolean;
  onDraftChange?: (w: Weapon) => void;
}) {
  const [draft, setDraft] = useState<Weapon>(() =>
    initial
      ? structuredClone(initial)
      : {
          id: createId(),
          name: '',
          ability: 'str',
          proficient: true,
          equipped: true,
          attackBonus: 0,
          range: '5 stóp',
          damage: { count: 1, sides: '6', bonus: 0, type: 'Obuchowe' },
        },
  );
  const [error, setError] = useState('');
  useEffect(() => {
    onDraftChange?.(draft);
  }, [draft, onDraftChange]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = weaponSchema.safeParse(draft);
    if (!parsed.success) setError(parsed.error.issues[0].message);
    else void save(parsed.data);
  };
  return (
    <form className="item-editor" onSubmit={submit}>
      <h3>{initial ? 'Edytuj broń' : 'Nowa broń'}</h3>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Nazwa broni</span>
          <input
            required
            value={draft.name}
            maxLength={60}
            onChange={(e) => setDraft((w) => ({ ...w, name: e.target.value }))}
          />
        </label>
        <label className="sheet-field">
          <span>Tagi broni</span>
          <ListInput
            label="Tagi broni"
            value={draft.tags ?? []}
            change={(tags) => setDraft({ ...draft, tags })}
            placeholder="two-weapon, dagger"
          />
          <small>
            two-weapon lub light · lekka broń wręcz. one-handed · jednoręczna z Dual Wielder.
          </small>
        </label>
        <label className="sheet-field">
          <span>Atrybut ataku</span>
          <select
            value={draft.ability}
            onChange={(e) =>
              setDraft((w) => ({ ...w, ability: e.target.value as Weapon['ability'] }))
            }
          >
            <option value="str">Siła</option>
            <option value="dex">Zręczność</option>
            <option value="finesse">Finesse — lepszy STR / DEX</option>
          </select>
        </label>
        <NumberField
          label="Bonus ataku broni"
          max={30}
          value={draft.attackBonus}
          onChange={(n) => setDraft((w) => ({ ...w, attackBonus: n }))}
        />
        <label className="sheet-field">
          <span>Zasięg broni</span>
          <input
            maxLength={60}
            value={draft.range}
            onChange={(e) => setDraft((w) => ({ ...w, range: e.target.value }))}
          />
        </label>
      </div>
      <DiceFields
        prefix="Obrażenia"
        value={draft.damage}
        change={(damage) => setDraft((w) => ({ ...w, damage }))}
      />
      <div className="check-row">
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.proficient}
            onChange={(e) => setDraft((w) => ({ ...w, proficient: e.target.checked }))}
          />
          Biegłość
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.equipped}
            onChange={(e) => setDraft((w) => ({ ...w, equipped: e.target.checked }))}
          />
          Wyposażona
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={Boolean(draft.extraDamage)}
            onChange={(e) =>
              setDraft((w) => ({
                ...w,
                extraDamage: e.target.checked
                  ? { count: 1, sides: '6', bonus: 0, type: 'Ogień' }
                  : undefined,
              }))
            }
          />
          Dodatkowe obrażenia
        </label>
      </div>
      {draft.extraDamage && (
        <DiceFields
          prefix="Dodatkowe"
          value={draft.extraDamage}
          change={(extraDamage) => setDraft((w) => ({ ...w, extraDamage }))}
        />
      )}
      <p className="field-note">
        Modyfikator atrybutu do obrażeń zostanie dodany automatycznie. Stały bonus obrażeń i bonus
        ataku ustaw osobno, np. oba +1 dla magicznej broni.
      </p>
      <div className="editor-grid">
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={!!draft.magical}
            onChange={(e) => setDraft({ ...draft, magical: e.target.checked })}
          />
          Magiczna broń
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!draft.heavy}
            onChange={(e) => setDraft((w) => ({ ...w, heavy: e.target.checked }))}
          />
          Broń ciężka (Heavy)
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!draft.ranged}
            onChange={(e) => setDraft((w) => ({ ...w, ranged: e.target.checked }))}
          />
          Broń dystansowa
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!draft.pactWeapon}
            onChange={(e) => setDraft((w) => ({ ...w, pactWeapon: e.target.checked }))}
          />
          Broń paktu · Thirsting Blade / Lifedrinker
        </label>
        <label className="sheet-field">
          Amunicja
          <select
            aria-label="Rodzaj amunicji broni"
            value={draft.ammunition ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                ammunition: (e.target.value || undefined) as Weapon['ammunition'],
              })
            }
          >
            <option value="">Nie wymaga</option>
            <option value="arrows">Strzały</option>
            <option value="bolts">Bełty</option>
            <option value="bullets">Pociski do procy</option>
          </select>
        </label>
      </div>
      {error && <p className="error-text">{error}</p>}
      {!embedded && (
        <div className="editor-footer">
          <button className="button secondary" type="button" onClick={close}>
            Anuluj
          </button>
          <button className="button primary" disabled={busy} type="submit">
            Zapisz broń
          </button>
        </div>
      )}
    </form>
  );
}
export function SpellEditor({
  initial,
  busy,
  save,
  close,
  materialOptions = [],
}: {
  initial?: Spell;
  materialOptions?: MaterialOption[];
  busy: boolean;
  save: (s: Spell) => Promise<void>;
  close: () => void;
}) {
  const [draft, setDraft] = useState<Spell>(() =>
    initial
      ? structuredClone(initial)
      : {
          ...structuredClone(spellLibrary[0]),
          id: createId(),
          name: '',
          description: '',
          level: 1,
          scaleCantrip: false,
        },
  );
  const [error, setError] = useState('');
  const kinds = [
    ...new Map([...componentOptions(), ...materialOptions].map((m) => [m.key, m])).values(),
  ];
  const field = <K extends keyof Spell>(key: K, value: Spell[K]) =>
    setDraft((s) => ({ ...s, [key]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = spellSchema.safeParse(draft);
    if (!parsed.success) setError(parsed.error.issues[0].message);
    else void save(parsed.data);
  };
  return (
    <form className="item-editor" onSubmit={submit}>
      <h3>{initial ? 'Edytuj zaklęcie' : 'Własne zaklęcie'}</h3>
      <details className="spell-tag-picker">
        <summary>Wybierz oznaczenia zaklęcia</summary>
        <p className="field-note">
          Tagi służą wyszukiwaniu. Obrażenia, koncentrację i przywołania konfigurujesz osobno w
          mechanice poniżej.
        </p>
        <div>
          {Object.entries(spellTagNames).map(([id, name]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={draft.tags?.includes(id) ?? false}
                onChange={(e) =>
                  field('tags', [
                    ...(draft.tags ?? []).filter((t) => t !== id),
                    ...(e.target.checked ? [id] : []),
                  ])
                }
              />
              {name}
            </label>
          ))}
        </div>
      </details>
      <label className="sheet-field">
        Tagi wyszukiwania (np. fire, summon, control)
        <ListInput
          label="Tagi zaklęcia"
          value={draft.tags ?? []}
          change={(tags) => field('tags', [...new Set(tags.map((t) => t.toLowerCase()))])}
        />
      </label>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Nazwa zaklęcia</span>
          <input
            required
            value={draft.name}
            maxLength={60}
            onChange={(e) => field('name', e.target.value)}
          />
        </label>
        <NumberField
          label="Poziom zaklęcia"
          min={0}
          max={9}
          value={draft.level}
          onChange={(n) => field('level', n)}
        />
        <label className="sheet-field">
          <span>Szkoła magii</span>
          <input
            maxLength={40}
            list="spell-school-options"
            value={draft.school}
            onChange={(e) => field('school', e.target.value)}
          />
          <datalist id="spell-school-options">
            {[
              'Abjuration',
              'Conjuration',
              'Divination',
              'Enchantment',
              'Evocation',
              'Illusion',
              'Necromancy',
              'Transmutation',
            ].map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
        <label className="sheet-field">
          <span>Rozliczenie</span>
          <select
            value={draft.kind}
            onChange={(e) => field('kind', e.target.value as Spell['kind'])}
          >
            <option value="attack">Atak zaklęciem</option>
            <option value="save">Rzut obronny celu</option>
            <option value="healing">Leczenie</option>
            <option value="pool">Pula kości / HP</option>
            <option value="utility">Opis / efekt ręczny</option>
          </select>
        </label>
        <label className="sheet-field">
          <span>Klasa rzucająca (multiclass)</span>
          <select
            aria-label="Klasa rzucająca zaklęcie"
            value={draft.castingClass ?? ''}
            onChange={(e) =>
              field('castingClass', (e.target.value || undefined) as Spell['castingClass'])
            }
          >
            <option value="">Główny atrybut z karty</option>
            {[
              'bard',
              'cleric',
              'druid',
              'fighter',
              'paladin',
              'ranger',
              'rogue',
              'sorcerer',
              'warlock',
              'wizard',
            ].map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={twinFlag(draft)}
            onChange={(e) => field('twinnable', e.target.checked)}
          />{' '}
          Może kwalifikować się do Twinned Spell (pojedyncza istota; dodatkowe warunki sprawdza
          silnik)
        </label>
        <label className="sheet-field">
          <span>Zasięg zaklęcia</span>
          <input
            maxLength={60}
            value={draft.range}
            onChange={(e) => field('range', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Czas rzucania</span>
          <input
            maxLength={60}
            value={draft.castingTime}
            onChange={(e) => field('castingTime', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Komponenty</span>
          <input
            maxLength={120}
            value={draft.components}
            onChange={(e) => field('components', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Czas trwania</span>
          <input
            maxLength={80}
            value={draft.duration}
            onChange={(e) => field('duration', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Atrybut save celu</span>
          <select
            value={draft.saveAbility}
            onChange={(e) => field('saveAbility', e.target.value as Spell['saveAbility'])}
          >
            {['str', 'dex', 'con', 'int', 'wis', 'cha'].map((key) => (
              <option key={key} value={key}>
                {key.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label="Kości za wyższy slot"
          min={0}
          max={10}
          value={draft.upcastDice}
          onChange={(n) => field('upcastDice', n)}
        />
      </div>
      <h3 className="editor-title">Rytuał i składniki</h3>
      <label className="sheet-check">
        <input
          type="checkbox"
          aria-label="Zaklęcie rytualne"
          checked={draft.ritual}
          onChange={(e) => field('ritual', e.target.checked)}
        />
        Można rzucać jako rytuał (+10 minut, bez slotu)
      </label>
      <label className="sheet-field">
        <span>Tagi efektu (np. magical-sleep)</span>
        <ListInput
          label="Tagi efektu zaklęcia"
          value={draft.effectTags}
          change={(tags) => field('effectTags', tags)}
          placeholder="magical-sleep"
        />
      </label>
      <div className="materials-editor">
        <div className="extras-heading">
          <strong>Wymagane składniki M</strong>
          <button
            type="button"
            className="text-button"
            onClick={() =>
              field('materials', [
                ...draft.materials,
                { key: '', label: '', quantity: 1, costGP: 0, consumed: false, perSlot: 0 },
              ])
            }
          >
            + Dodaj składnik
          </button>
        </div>
        {draft.materials.map((material, i) => (
          <div className="material-edit" key={i}>
            <div className="editor-grid">
              <label className="sheet-field">
                <span>Nazwa składnika</span>
                <input
                  aria-label={`Nazwa wymaganego składnika ${i + 1}`}
                  required
                  maxLength={80}
                  value={material.label}
                  onChange={(e) =>
                    field(
                      'materials',
                      draft.materials.map((m, n) =>
                        n === i
                          ? {
                              ...m,
                              label: e.target.value,
                              key:
                                !m.key || m.key === componentKeyFor(m.label)
                                  ? componentKeyFor(e.target.value)
                                  : m.key,
                            }
                          : m,
                      ),
                    )
                  }
                />
              </label>
              <label className="sheet-field">
                <span>Rodzaj składnika</span>
                <ComponentKindSelect
                  label={`Rodzaj wymaganego składnika ${i + 1}`}
                  value={material.key}
                  ownLabel={material.label}
                  options={kinds}
                  onChange={(kind) =>
                    field(
                      'materials',
                      draft.materials.map((m, n) =>
                        n === i ? { ...m, key: kind.key, label: kind.label || m.label } : m,
                      ),
                    )
                  }
                />
              </label>
              <NumberField
                label={`Ilość składnika ${i + 1}`}
                min={1}
                max={1000}
                value={material.quantity}
                onChange={(value) =>
                  field(
                    'materials',
                    draft.materials.map((m, n) => (n === i ? { ...m, quantity: value } : m)),
                  )
                }
              />
              <label className="sheet-field">
                <span>Minimalna wartość jednostki (gp)</span>
                <input
                  aria-label={`Wartość składnika ${i + 1}`}
                  type="number"
                  min={0}
                  max={1000000}
                  step="0.01"
                  value={material.costGP}
                  onChange={(e) =>
                    field(
                      'materials',
                      draft.materials.map((m, n) =>
                        n === i ? { ...m, costGP: Number(e.target.value) } : m,
                      ),
                    )
                  }
                />
              </label>
              <NumberField
                label={`Dodatkowe sztuki za krąg ${i + 1}`}
                min={0}
                max={100}
                value={material.perSlot}
                onChange={(value) =>
                  field(
                    'materials',
                    draft.materials.map((m, n) => (n === i ? { ...m, perSlot: value } : m)),
                  )
                }
              />
              <label className="sheet-check">
                <input
                  type="checkbox"
                  aria-label={`Zużywa składnik ${i + 1}`}
                  checked={material.consumed}
                  onChange={(e) =>
                    field(
                      'materials',
                      draft.materials.map((m, n) =>
                        n === i ? { ...m, consumed: e.target.checked } : m,
                      ),
                    )
                  }
                />
                Zużywany przy rzuceniu
              </label>
              <label className="sheet-check">
                <input
                  type="checkbox"
                  checked={!!material.requiredTool}
                  onChange={(e) =>
                    field(
                      'materials',
                      draft.materials.map((m, n) =>
                        n === i ? { ...m, requiredTool: e.target.checked } : m,
                      ),
                    )
                  }
                />
                Wymagany przedmiot / narzędzie, nie zastępuje go fokus
              </label>
            </div>
            <button
              type="button"
              className="text-button danger"
              onClick={() =>
                field(
                  'materials',
                  draft.materials.filter((_, n) => n !== i),
                )
              }
            >
              Usuń składnik
            </button>
          </div>
        ))}
        <p className="field-note">
          Fokus / woreczek zastępuje zwykłe składniki bez kosztu, które nie są zużywane. Kosztowne i
          zużywane muszą być w Component pouch.
        </p>
      </div>
      <h3 className="editor-title">Mechanika walki, cele i obszar</h3>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Koszt w walce</span>
          <select
            value={draft.cost}
            onChange={(e) => field('cost', e.target.value as Spell['cost'])}
          >
            <option value="action">Akcja</option>
            <option value="bonus">Bonus akcja</option>
            <option value="reaction">Reakcja</option>
            <option value="free">Bez kosztu (własna reguła)</option>
          </select>
        </label>
        <label className="sheet-field">
          <span>Wybór celów</span>
          <select
            value={draft.targeting.kind}
            onChange={(e) =>
              field('targeting', {
                ...draft.targeting,
                kind: e.target.value as Spell['targeting']['kind'],
              })
            }
          >
            <option value="creatures">Wybrane jednostki</option>
            <option value="self">Na siebie</option>
            <option value="area">Obszar</option>
          </select>
        </label>
        <NumberField
          label="Zasięg w stopach"
          min={0}
          max={10000}
          value={draft.targeting.rangeFeet}
          onChange={(n) => field('targeting', { ...draft.targeting, rangeFeet: n })}
        />
        <NumberField
          label="Podstawowa liczba celów"
          min={1}
          max={40}
          value={draft.targeting.baseTargets}
          onChange={(n) => field('targeting', { ...draft.targeting, baseTargets: n })}
        />
        <NumberField
          label="Dodatkowe cele za krąg"
          min={0}
          max={10}
          value={draft.targeting.extraTargetsPerSlot}
          onChange={(n) => field('targeting', { ...draft.targeting, extraTargetsPerSlot: n })}
        />
        <NumberField
          label="Czas efektu w rundach (0 = ręcznie)"
          min={0}
          max={10000}
          value={draft.durationRounds}
          onChange={(n) => field('durationRounds', n)}
        />
        <label className="sheet-field">
          <span>Nakładany stan</span>
          <select
            value={draft.condition ?? ''}
            onChange={(e) => field('condition', (e.target.value || null) as Condition | null)}
          >
            <option value="">Brak automatycznego stanu</option>
            {Object.entries(conditionNames).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {draft.targeting.kind === 'area' && (
        <div className="editor-grid">
          <label className="sheet-field">
            <span>Kształt obszaru</span>
            <select
              value={draft.targeting.shape}
              onChange={(e) =>
                field('targeting', {
                  ...draft.targeting,
                  shape: e.target.value as Spell['targeting']['shape'],
                })
              }
            >
              <option value="circle">Koło (promień)</option>
              <option value="cone">Stożek (długość)</option>
              <option value="line">Linia (długość)</option>
              <option value="cube">Kwadrat (bok)</option>
            </select>
          </label>
          <label className="sheet-field">
            <span>Początek obszaru</span>
            <select
              value={draft.targeting.origin}
              onChange={(e) =>
                field('targeting', {
                  ...draft.targeting,
                  origin: e.target.value as 'caster' | 'point',
                })
              }
            >
              <option value="point">Wybrany punkt</option>
              <option value="caster">Rzucający</option>
            </select>
          </label>
          <NumberField
            label="Rozmiar obszaru w stopach"
            min={5}
            max={1000}
            value={draft.targeting.sizeFeet}
            onChange={(n) => field('targeting', { ...draft.targeting, sizeFeet: n })}
          />
          <NumberField
            label="Szerokość linii w stopach"
            min={5}
            max={1000}
            value={draft.targeting.widthFeet}
            onChange={(n) => field('targeting', { ...draft.targeting, widthFeet: n })}
          />
          <NumberField
            label="Dodatkowy rozmiar za krąg"
            min={0}
            max={100}
            value={draft.targeting.extraSizePerSlot}
            onChange={(n) => field('targeting', { ...draft.targeting, extraSizePerSlot: n })}
          />
          <label className="sheet-check">
            <input
              type="checkbox"
              checked={draft.targeting.persistent}
              onChange={(e) =>
                field('targeting', { ...draft.targeting, persistent: e.target.checked })
              }
            />
            Zostaw obszar podczas koncentracji
          </label>
        </div>
      )}
      <div className="check-row">
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.saveHalf}
            onChange={(e) => field('saveHalf', e.target.checked)}
          />
          Po udanym save połowa obrażeń
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.repeatSave}
            onChange={(e) => field('repeatSave', e.target.checked)}
          />
          Ponawiaj save przeciw stanowi na końcu tury
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.targeting.scaleCantripTargets}
            onChange={(e) =>
              field('targeting', { ...draft.targeting, scaleCantripTargets: e.target.checked })
            }
          />
          Skaluj liczbę celów cantripa 5 / 11 / 17
        </label>
      </div>
      <DiceFields prefix="Efekt" value={draft.dice} change={(dice) => field('dice', dice)} />
      <div className="check-row">
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.addAbility}
            onChange={(e) => field('addAbility', e.target.checked)}
          />
          Dodaj atrybut rzucania do wyniku kości
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.scaleCantrip}
            onChange={(e) => field('scaleCantrip', e.target.checked)}
          />
          Skaluj cantrip na poziomach 5 / 11 / 17
        </label>
        <label className="sheet-check">
          <input
            type="checkbox"
            checked={draft.concentration}
            onChange={(e) => field('concentration', e.target.checked)}
          />
          Koncentracja
        </label>
      </div>
      <label className="sheet-field">
        <span>Opis zaklęcia</span>
        <select
          aria-label="Dodaj gotowy tag zaklęcia"
          value=""
          onChange={(e) => {
            if (e.target.value)
              field('effectTags', [...new Set([...draft.effectTags, e.target.value])]);
          }}
        >
          <option value="">Dodaj tag z listy…</option>
          {[
            ['magical-sleep', 'Magiczny sen'],
            ['haste', 'Haste'],
            ['hex', 'Hex'],
            ['bless', 'Bless'],
            ['spike-growth', 'Spike Growth'],
            ['difficult-terrain', 'Trudny teren'],
            ['fire', 'Ogień'],
            ['cold', 'Zimno'],
            ['healing', 'Leczenie'],
            ['summoning', 'Przywołanie'],
          ].map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <textarea
          maxLength={20000}
          value={draft.description}
          onChange={(e) => field('description', e.target.value)}
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      <div className="editor-footer">
        <button className="button secondary" type="button" onClick={close}>
          Anuluj
        </button>
        <button className="button primary" disabled={busy} type="submit">
          Zapisz zaklęcie
        </button>
      </div>
    </form>
  );
}
