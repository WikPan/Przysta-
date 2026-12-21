import { PortraitPicker } from './PortraitPicker';
import { useState, type FormEvent } from 'react';
import { Save, X } from 'lucide-react';
import {
  abilities,
  abilityNames,
  characterSchema,
  skills,
  type Character,
} from '../shared/characters';

export function NumberField({
  label,
  value,
  onChange,
  min = -30,
  max = 9999,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="sheet-field">
      <span>{label}</span>
      <input
        aria-label={label}
        required
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
export function CharacterEditor({
  character,
  busy,
  save,
  close,
}: {
  character: Character;
  busy: boolean;
  save: (c: Character) => Promise<boolean>;
  close: () => void;
}) {
  const [draft, setDraft] = useState(() => structuredClone(character));
  const [error, setError] = useState('');
  const field = <K extends keyof Character>(key: K, value: Character[K]) =>
    setDraft((c) => ({ ...c, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = characterSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (await save(parsed.data)) close();
  };
  return (
    <form className="character-editor" onSubmit={submit}>
      <PortraitPicker value={draft.portrait} change={(value) => field('portrait', value)} />
      <label className="sheet-field">
        Nazwisko / przydomek
        <input
          aria-label="Nazwisko postaci"
          value={draft.surname}
          maxLength={60}
          onChange={(e) => field('surname', e.target.value)}
        />
      </label>
      <div className="sheet-section-heading">
        <div>
          <h2>Edytuj kartę</h2>
          <p>Ustaw wartości swojej postaci. Bonusy do rzutów zostaną przeliczone.</p>
        </div>
        <button type="button" className="icon-button" aria-label="Anuluj edycję" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Imię postaci</span>
          <input
            required
            maxLength={60}
            value={draft.name}
            onChange={(e) => field('name', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Klasa</span>
          <input
            maxLength={60}
            value={draft.className}
            onChange={(e) => field('className', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Podklasa</span>
          <input
            maxLength={60}
            value={draft.subclass}
            onChange={(e) => field('subclass', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          <span>Pochodzenie</span>
          <input
            maxLength={60}
            value={draft.ancestry}
            onChange={(e) => field('ancestry', e.target.value)}
          />
        </label>
        <label className="sheet-field">
          Zarost
          <select
            value={draft.beard ?? 'none'}
            onChange={(e) => field('beard', e.target.value as Character['beard'])}
          >
            <option value="none">Bez brody · może zapuścić</option>
            <option value="unable">Nie może zapuścić brody</option>
            <option value="full">Pełna broda</option>
            <option value="thick">Gęsta broda</option>
          </select>
        </label>
        <NumberField
          label="Poziom postaci"
          min={1}
          max={20}
          value={draft.level}
          onChange={(n) => field('level', n)}
        />
        <NumberField
          label="Szybkość w stopach"
          min={0}
          max={300}
          value={draft.speed}
          onChange={(n) => field('speed', n)}
        />
        <NumberField
          label="Ataki w jednej akcji Atak"
          min={1}
          max={10}
          value={draft.attacksPerAction}
          onChange={(n) => field('attacksPerAction', n)}
        />
        <NumberField
          label="Aktualne HP"
          min={0}
          value={draft.hp.current}
          onChange={(n) => field('hp', { ...draft.hp, current: n })}
        />
        <NumberField
          label="Maksymalne HP"
          min={1}
          value={draft.hp.max}
          onChange={(n) => field('hp', { ...draft.hp, max: n })}
        />
        <NumberField
          label="Tymczasowe HP"
          min={0}
          value={draft.hp.temp}
          onChange={(n) => field('hp', { ...draft.hp, temp: n })}
        />
      </div>
      <h3 className="editor-title">Atrybuty i rzuty obronne</h3>
      <div className="ability-edit-grid">
        {abilities.map((key) => (
          <div key={key}>
            <NumberField
              label={abilityNames[key]}
              min={1}
              max={30}
              value={draft.abilities[key]}
              onChange={(n) => field('abilities', { ...draft.abilities, [key]: n })}
            />
            <label className="sheet-check">
              <input
                type="checkbox"
                checked={draft.saveProficiencies.includes(key)}
                onChange={(e) =>
                  field(
                    'saveProficiencies',
                    e.target.checked
                      ? [...draft.saveProficiencies, key]
                      : draft.saveProficiencies.filter((a) => a !== key),
                  )
                }
              />
              Biegłość w save
            </label>
          </div>
        ))}
      </div>
      <h3 className="editor-title">Pancerz i dodatkowe bonusy</h3>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Rodzaj pancerza</span>
          <select
            aria-label="Rodzaj pancerza"
            value={draft.armor.category ?? 'none'}
            onChange={(e) => field('armor', { ...draft.armor, category: e.target.value as 'none' })}
          >
            <option value="none">Bez pancerza</option>
            <option value="light">Lekki</option>
            <option value="medium">Średni</option>
            <option value="heavy">Ciężki</option>
          </select>
        </label>
        <label className="sheet-field">
          <span>Źródło pancerza</span>
          <input
            maxLength={80}
            value={draft.armor.label}
            onChange={(e) => field('armor', { ...draft.armor, label: e.target.value })}
          />
        </label>
        <NumberField
          label="Podstawa KP"
          min={0}
          max={30}
          value={draft.armor.base}
          onChange={(n) => field('armor', { ...draft.armor, base: n })}
        />
        <NumberField
          label="Bonus tarczy"
          min={0}
          max={10}
          value={draft.armor.shield}
          onChange={(n) => field('armor', { ...draft.armor, shield: n })}
        />
        <NumberField
          label="Inne modyfikatory KP"
          max={30}
          value={draft.armor.bonus}
          onChange={(n) => field('armor', { ...draft.armor, bonus: n })}
        />
        <label className="sheet-field">
          <span>Limit DEX do KP</span>
          <input
            type="number"
            min={0}
            max={10}
            placeholder="Bez limitu"
            value={draft.armor.dexCap ?? ''}
            onChange={(e) =>
              field('armor', {
                ...draft.armor,
                dexCap: e.target.value === '' ? null : Number(e.target.value),
              })
            }
          />
        </label>
        <NumberField
          label="Dodatkowy bonus inicjatywy"
          max={30}
          value={draft.initiativeBonus}
          onChange={(n) => field('initiativeBonus', n)}
        />
      </div>
      <label className="sheet-check">
        <input
          type="checkbox"
          checked={draft.armor.addDex}
          onChange={(e) => field('armor', { ...draft.armor, addDex: e.target.checked })}
        />
        Dodawaj modyfikator DEX do KP
      </label>
      <h3 className="editor-title">Biegłości umiejętności</h3>
      <div className="skill-edit-grid">
        {Object.entries(skills).map(([key, [label]]) => (
          <label className="sheet-field" key={key}>
            <span>{label}</span>
            <select
              value={draft.skillRanks[key] ?? 0}
              onChange={(e) =>
                field('skillRanks', { ...draft.skillRanks, [key]: Number(e.target.value) })
              }
            >
              <option value={0}>Bez biegłości</option>
              <option value={1}>Biegłość</option>
              <option value={2}>Ekspertyza</option>
            </select>
          </label>
        ))}
      </div>
      <h3 className="editor-title">Rzucanie zaklęć</h3>
      <div className="editor-grid">
        <label className="sheet-field">
          <span>Atrybut rzucania zaklęć</span>
          <select
            value={draft.spellAbility}
            onChange={(e) => field('spellAbility', e.target.value as Character['spellAbility'])}
          >
            {abilities.map((key) => (
              <option key={key} value={key}>
                {abilityNames[key]}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label="Dodatkowy bonus zaklęć"
          max={30}
          value={draft.spellBonus}
          onChange={(n) => field('spellBonus', n)}
        />
      </div>
      <p className="field-note">
        Maksymalne sloty ustaw według klasy i poziomu. Poziom nie zmienia automatycznie HP,
        wyposażenia ani zdolności klasowych.
      </p>
      <div className="slot-editor">
        {draft.slots.map((slot, index) => (
          <div key={index}>
            <strong>Poziom {index + 1}</strong>
            <NumberField
              label={`Maksimum slotów ${index + 1}`}
              min={0}
              max={20}
              value={slot.max}
              onChange={(n) =>
                field(
                  'slots',
                  draft.slots.map((s, i) =>
                    i === index ? { max: n, remaining: Math.min(s.remaining, n) } : s,
                  ),
                )
              }
            />
            <NumberField
              label={`Pozostałe sloty ${index + 1}`}
              min={0}
              max={slot.max}
              value={slot.remaining}
              onChange={(n) =>
                field(
                  'slots',
                  draft.slots.map((s, i) => (i === index ? { ...s, remaining: n } : s)),
                )
              }
            />
          </div>
        ))}
      </div>
      <h3 className="editor-title">Notatki</h3>
      <textarea
        aria-label="Notatki postaci"
        maxLength={3000}
        value={draft.notes}
        onChange={(e) => field('notes', e.target.value)}
      />
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <div className="editor-footer">
        <button type="button" className="button secondary" onClick={close}>
          Anuluj
        </button>
        <button className="button primary" type="submit" disabled={busy}>
          <Save size={15} /> Zapisz kartę
        </button>
      </div>
    </form>
  );
}
