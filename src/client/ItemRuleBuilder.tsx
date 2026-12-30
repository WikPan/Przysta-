import { catalogWeaponTags } from '../shared/item-catalog';
import { useState } from 'react';
import { Flame, ShieldPlus, Trash2, Plus, Copy, Blocks } from 'lucide-react';
import type { Character } from '../shared/characters';
import type { InventoryItem, ItemRule } from '../shared/character-extras';
import { characterTags, weaponTags } from '../shared/character-extras';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { frequencyNames, tagLabels, ruleText } from '../shared/item-rules';
import { spellSchools } from '../shared/spell-schools';
import { normalizeSpellTags } from '../shared/spell-tags';
import { createId } from './id';
import './item-blocks.css';

function Tags({
  label,
  choices,
  value,
  change,
  limit = 12,
}: {
  label: string;
  choices: string[];
  value: string[];
  change: (v: string[]) => void;
  limit?: number;
}) {
  const [custom, setCustom] = useState('');
  const add = () => {
    const t = normalizeSpellTags([custom])[0];
    if (!t || value.includes(t) || value.length >= limit) return;
    change([...value, t]);
    setCustom('');
  };
  return (
    <div className="rule-tags" role="group" aria-label={label}>
      {[...new Set([...choices, ...value])].filter(Boolean).map((tag) => (
        <button
          type="button"
          key={tag}
          title={tag}
          aria-pressed={value.includes(tag)}
          disabled={!value.includes(tag) && value.length >= limit}
          onClick={() =>
            change(value.includes(tag) ? value.filter((t) => t !== tag) : [...value, tag])
          }
        >
          {Object.hasOwn(tagLabels, tag) ? tagLabels[tag] : tag}
        </button>
      ))}
      <div>
        <input
          maxLength={60}
          aria-label={'Własny tag · ' + label}
          placeholder="Własny tag"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          disabled={!custom.trim() || value.length >= limit}
          onClick={add}
          aria-label={'Dodaj tag · ' + label}
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
export function ItemRuleBuilder({
  c,
  item,
  change,
}: {
  c?: Character;
  item: InventoryItem;
  change: (i: InventoryItem) => void;
}) {
  const rules = item.hitRules ?? [];
  const save = (hitRules: ItemRule[]) => change({ ...item, hitRules });
  const add = (effect: ItemRule['effect']) =>
    save([
      ...rules,
      {
        id: createId(),
        enabled: true,
        trigger: 'weapon',
        frequency: 'turn',
        criticalOnly: false,
        attackTags: [],
        ownerTags: [],
        targetTags: [],
        effect,
        type: 'fire',
        count: 1,
        sides: '6',
        bonus: 0,
      },
    ]);
  return (
    <section className="rule-builder" aria-label="Kreator efektów">
      <strong>
        <Blocks size={17} /> Kreator efektów <small>{rules.length}/6</small>
      </strong>
      <p>
        Wybierz gotowy efekt i zmień dowolny blok. Każdy efekt działa osobno po wyposażeniu
        przedmiotu.
      </p>
      <div className="rule-presets">
        <button type="button" disabled={rules.length >= 6} onClick={() => add('damage')}>
          <Flame size={16} /> Ogień · 1d6 raz na turę
        </button>
        <button type="button" disabled={rules.length >= 6} onClick={() => add('temp')}>
          <ShieldPlus size={16} /> Tymczasowe HP
        </button>
      </div>
      <details>
        <summary>Tagi przedmiotu · {item.tags?.length ?? 0}</summary>
        <Tags
          label="Przedmiot"
          choices={['magic', 'weapon', 'armor', 'wand', 'fire', 'two-weapon', 'amulet']}
          value={item.tags ?? []}
          limit={30}
          change={(tags) => change({ ...item, tags })}
        />
      </details>
      {rules.map((r, i) => {
        const patch = (p: Partial<ItemRule>) =>
          save(rules.map((x) => (x.id === r.id ? { ...x, ...p } : x)));
        const conditions = r.attackTags.length + r.targetTags.length + r.ownerTags.length;
        return (
          <article className="rule-chain" key={r.id}>
            <div className="rule-toolbar">
              <label>
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={(e) => patch({ enabled: e.target.checked })}
                />
                Efekt {i + 1}
              </label>
              <button
                type="button"
                aria-label={'Duplikuj efekt ' + (i + 1)}
                disabled={rules.length >= 6}
                onClick={() => save([...rules, { ...r, id: createId() }])}
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                aria-label={'Usuń efekt ' + (i + 1)}
                onClick={() => save(rules.filter((x) => x.id !== r.id))}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="rule-step">
              <b>Gdy</b>
              <div>
                <select
                  aria-label="Wyzwalacz"
                  value={r.trigger}
                  onChange={(e) =>
                    patch({ trigger: e.target.value as ItemRule['trigger'], attackTags: [] })
                  }
                >
                  <option value="weapon">Trafiam bronią</option>
                  <option value="spell">Trafiam atakiem czarem</option>
                </select>
                <label>
                  <input
                    type="checkbox"
                    disabled={!!r.natural20}
                    checked={r.criticalOnly}
                    onChange={(e) => patch({ criticalOnly: e.target.checked })}
                  />
                  Tylko trafienie krytyczne
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!r.natural20}
                    onChange={(e) => patch({ natural20: e.target.checked, criticalOnly: false })}
                  />
                  Naturalne 20 · bez podwojenia dodatkowych kości
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!r.whileLit}
                    onChange={(e) => patch({ whileLit: e.target.checked })}
                  />
                  Gdy przedmiot świeci
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!r.creaturesOnly}
                    onChange={(e) => patch({ creaturesOnly: e.target.checked })}
                  />
                  Tylko przeciw istotom
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!r.severAt}
                    onChange={(e) => patch({ severAt: e.target.checked ? 20 : undefined })}
                  />
                  Odcięcie części ciała
                </label>
                {r.severAt && (
                  <label>
                    Próg na dodatkowym k20
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={r.severAt}
                      onChange={(e) =>
                        patch({ severAt: Math.max(1, Math.min(20, Math.floor(+e.target.value))) })
                      }
                    />
                  </label>
                )}
              </div>
            </div>
            <div className="rule-step">
              <b>Jeśli</b>
              <details>
                <summary>
                  {conditions ? 'Wymagane tagi · ' + conditions : 'Bez warunków · wybierz tagi'}
                </summary>
                <p>Wszystkie zaznaczone tagi muszą pasować. Pusta grupa nie ogranicza efektu.</p>
                <strong>{r.trigger === 'weapon' ? 'Broń użyta do ataku' : 'Zaklęcie'}</strong>
                <Tags
                  label="Atak"
                  choices={
                    r.trigger === 'weapon'
                      ? [
                          'melee',
                          'ranged',
                          'finesse',
                          'magical',
                          'two-weapon',
                          'dagger',
                          'quarterstaff',
                          ...catalogWeaponTags,
                          ...(c?.weapons.flatMap(weaponTags) ?? []),
                        ]
                      : [...spellSchools.map(([id]) => 'school-' + id), ...damageTypes, 'cantrip']
                  }
                  value={r.attackTags}
                  change={(attackTags) => patch({ attackTags })}
                />
                <strong>Trafiony cel</strong>
                <Tags
                  label="Cel"
                  choices={[
                    'undead',
                    'humanoid',
                    'beast',
                    'fey',
                    'fiend',
                    'construct',
                    'dragon',
                    'elemental',
                  ]}
                  value={r.targetTags}
                  change={(targetTags) => patch({ targetTags })}
                />
                <strong>Właściciel przedmiotu</strong>
                <Tags
                  label="Właściciel"
                  choices={
                    c
                      ? characterTags(c).filter((t) => !t.startsWith('build-'))
                      : ['fey', 'humanoid', 'undead', 'two-weapon-fighting']
                  }
                  value={r.ownerTags}
                  change={(ownerTags) => patch({ ownerTags })}
                />
              </details>
            </div>
            <div className="rule-step">
              <b>Efekt</b>
              <div>
                <select
                  aria-label="Rodzaj efektu"
                  value={r.effect}
                  onChange={(e) => patch({ effect: e.target.value as ItemRule['effect'] })}
                >
                  <option value="damage">Dodatkowe obrażenia</option>
                  <option value="temp">Tymczasowe HP dla mnie</option>
                </select>
                <div className="rule-dice">
                  <select
                    aria-label="Liczba kości"
                    value={r.count}
                    onChange={(e) => patch({ count: +e.target.value })}
                  >
                    {Array.from({ length: 10 }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Kość efektu"
                    value={r.sides}
                    onChange={(e) => patch({ sides: e.target.value as ItemRule['sides'] })}
                  >
                    {['4', '6', '8', '10', '12', '20'].map((v) => (
                      <option key={v} value={v}>
                        d{v}
                      </option>
                    ))}
                  </select>
                  +{' '}
                  <input
                    type="number"
                    min={0}
                    max={30}
                    aria-label="Stała premia efektu"
                    value={r.bonus}
                    onChange={(e) => patch({ bonus: +e.target.value })}
                  />
                  {r.effect === 'damage' && (
                    <select
                      aria-label="Typ obrażeń efektu"
                      value={r.type}
                      onChange={(e) => patch({ type: e.target.value as ItemRule['type'] })}
                    >
                      {damageTypes.map((t) => (
                        <option key={t} value={t}>
                          {damageNames[t]}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
            <div className="rule-step">
              <b>Limit</b>
              <select
                aria-label="Częstotliwość"
                value={r.frequency}
                onChange={(e) => patch({ frequency: e.target.value as ItemRule['frequency'] })}
              >
                {Object.entries(frequencyNames).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <p className="rule-preview">
              {!r.enabled ? 'Wyłączony · ' : ''}
              {ruleText(r)}
            </p>
          </article>
        );
      })}
      {!!rules.length && (
        <p>
          Gra uruchamia efekt przy pierwszym pasującym trafieniu. Poza walką „raz na turę” działa na
          każde trafienie. Limit własnej tury wymaga walki.
        </p>
      )}
    </section>
  );
}
