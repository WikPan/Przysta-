import { itemCatalog } from '../shared/item-catalog';
import type { InventoryItem } from '../shared/character-extras';
import { abilities, abilityNames, skills } from '../shared/characters';
import { spellSchools } from '../shared/spell-schools';
import { tagLabels } from '../shared/item-rules';
import { damageNames } from '../shared/progression-schema';
import { X } from 'lucide-react';
type Bonus = InventoryItem['bonuses'][number];
export const targets: Record<string, string> = {
  proficiency: 'Premia do biegłości',
  ac: 'Klasa pancerza',
  attack: 'Atak bronią',
  damage: 'Obrażenia broni',

  spellAttack: 'Atak czarem',
  spellDC: 'DC czarów',
  spellHalfCover: 'Pomiń półosłonę czarem',
  initiative: 'Inicjatywa',
  checks: 'Testy cech i umiejętności',
  saves: 'Rzuty obronne',
  speed: 'Ruch pieszy',
  minSpeed: 'Minimalny ruch',
  jumpMultiplier: 'Mnożnik skoku',
  ...Object.fromEntries(
    abilities.flatMap((a) => [
      ['save:' + a, 'Obrona · ' + abilityNames[a]],
      ['ability:' + a, 'Test · ' + abilityNames[a]],
    ]),
  ),
  ...Object.fromEntries(Object.entries(skills).map(([k, [name]]) => ['skill:' + k, name])),
};
const flags = ['weaponTraining', 'spellHalfCover'];
const choices: Record<string, string> = {
  ...Object.fromEntries(
    [
      'unarmored',
      'no-shield',
      'armored',
      'with-shield',
      'bow',
      'longbow',
      'shortbow',
      'melee',
      'ranged',
      'one-handed',
      'two-handed',
      'light',
      'thrown',
      'heavy',
      'finesse',
      'magical',
    ].map((k) => [k, tagLabels[k] ?? k]),
  ),
  ...Object.fromEntries(spellSchools.map(([k, , n]) => ['school-' + k, n])),
  ...damageNames,
};
const weaponChoices: Record<string, string> = {
  weapon: 'Wszystkie bronie',
  bow: 'Łuki',
  melee: 'Broń wręcz',
  ranged: 'Broń dystansowa',
  ...Object.fromEntries(
    itemCatalog
      .filter((e) => e.weapon?.baseType === e.item.id)
      .map((e) => [e.item.id, e.item.name]),
  ),
};
const skillChoices = Object.fromEntries(Object.entries(skills).map(([k, [n]]) => [k, n]));
const armorTags = ['unarmored', 'no-shield', 'armored', 'with-shield'];
const trainingKinds: Record<string, string> = {
  weaponTraining: 'Broń',
  skillTraining: 'Umiejętność',
  saveTraining: 'Rzut obronny',
};
const checkKinds: Record<string, string> = { skillEdge: 'Przewaga', skillPlus: 'Premia' };
const scoreKinds: Record<string, string> = { scoreFloor: 'Ustaw na', scoreAdd: 'Dodaj' };
export function bonusTitle(target: string) {
  const k = target.split(':')[0];
  if (Object.hasOwn(scoreKinds, k)) return 'Modyfikacja cechy';
  return Object.hasOwn(trainingKinds, k)
    ? 'Biegłość'
    : Object.hasOwn(checkKinds, k)
      ? 'Test sytuacyjny'
      : 'Premia';
}
function fields(b: Bonus) {
  const [kind, key] = b.target.split(':');
  const training = Object.hasOwn(trainingKinds, kind);
  const isWeapon = kind === 'weaponTraining';
  const options: Record<string, string> = isWeapon
    ? weaponChoices
    : kind === 'saveTraining' || Object.hasOwn(scoreKinds, kind)
      ? abilityNames
      : skillChoices;
  const choice = isWeapon
    ? (b.requiresTags?.find((t) => Object.hasOwn(weaponChoices, t)) ?? 'weapon')
    : key;
  return {
    kind,
    training,
    options,
    choice,
    conditions: (b.requiresTags ?? []).filter((t) => !isWeapon || t !== choice),
  };
}
export function bonusSummary(b: Bonus) {
  if (bonusTitle(b.target) !== 'Premia') {
    const { kind, training, options, choice, conditions } = fields(b);
    if (Object.hasOwn(scoreKinds, kind))
      return [
        options[choice] +
          (kind === 'scoreFloor'
            ? ' min. ' + b.value
            : ' +' + b.value + ' (maks. ' + (b.scoreCap ?? 20) + ')'),
        ...conditions.map((t) => choices[t] ?? t),
      ].join(' · ');
    return [
      training
        ? 'Biegłość'
        : kind === 'skillPlus'
          ? 'Premia ' + (b.value >= 0 ? '+' : '') + b.value
          : 'Przewaga',
      kind === 'saveTraining' ? 'Obrona · ' + options[choice] : options[choice],
      ...conditions.map((t) => choices[t] ?? t),
      !training && b.note,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const scope = b.requiresTags?.map((k) => choices[k] ?? tagLabels[k] ?? k).join(' + ');
  const v = flags.includes(b.target)
    ? ''
    : b.target === 'jumpMultiplier'
      ? ' ×' + b.value
      : b.target === 'minSpeed'
        ? ' ' + b.value + ' stóp'
        : ' ' + (b.value >= 0 ? '+' : '') + b.value;
  return b.label + v + (scope ? ' · ' + scope : '');
}
export function ForgeBonus({
  b,
  change,
  remove,
}: {
  b: Bonus;
  change: (b: Bonus) => void;
  remove: () => void;
}) {
  const { kind, training, options, choice, conditions } = fields(b);
  const score = Object.hasOwn(scoreKinds, kind);
  const special = bonusTitle(b.target) !== 'Premia';
  const tags = special ? conditions : (b.requiresTags ?? []);
  const update = (k: string, key: string) => {
    if (score) {
      change({
        ...b,
        target: k + ':' + key,
        value: k === kind ? b.value : k === 'scoreAdd' ? 2 : 19,
        scoreCap: k === 'scoreAdd' ? (b.scoreCap ?? 20) : undefined,
      });
      return;
    }
    const weapon = k === 'weaponTraining';
    change({
      ...b,
      target: weapon ? k : k + ':' + key,
      label: training ? 'Biegłość' : checkKinds[k],
      value: k === 'skillPlus' ? b.value : 1,
      requiresTags: [...(weapon ? [key] : []), ...conditions.filter((t) => armorTags.includes(t))],
    });
  };
  const weapon = ['attack', 'damage', 'weaponTraining'].includes(b.target);
  const spell = ['spellAttack', 'spellDC', 'spellHalfCover'].includes(b.target);
  const applicable = (tag: string) =>
    ['unarmored', 'no-shield', 'armored', 'with-shield'].includes(tag) ||
    (tag in damageNames ? weapon || spell : tag.startsWith('school-') ? spell : weapon);
  const min = score || ['minSpeed', 'jumpMultiplier'].includes(b.target) ? 1 : -30;
  return (
    <div className="forge-bonus">
      {special ? (
        <div className="bonus-selectors">
          <select
            aria-label="Dziedzina bloczka"
            value={kind}
            onChange={(e) => {
              const k = e.target.value;
              update(
                k,
                k === 'weaponTraining'
                  ? 'weapon'
                  : k === 'saveTraining'
                    ? 'str'
                    : training
                      ? 'athletics'
                      : choice,
              );
            }}
          >
            {Object.entries(score ? scoreKinds : training ? trainingKinds : checkKinds).map(
              ([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ),
            )}
          </select>
          <select
            aria-label="Zakres bloczka"
            value={choice}
            onChange={(e) => update(kind, e.target.value)}
          >
            {Object.entries(options).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <select
          aria-label="Rodzaj premii"
          value={b.target}
          onChange={(e) => {
            const target = e.target.value;
            change({
              ...b,
              label: targets[target],
              requiresTags: tags.filter(
                (t) =>
                  ['unarmored', 'no-shield', 'armored', 'with-shield'].includes(t) ||
                  (weapon && ['attack', 'damage', 'weaponTraining'].includes(target)) ||
                  (spell && ['spellAttack', 'spellDC', 'spellHalfCover'].includes(target)),
              ),
              target,
              value: flags.includes(target)
                ? 1
                : target === 'minSpeed'
                  ? 30
                  : target === 'jumpMultiplier'
                    ? 2
                    : b.value,
            });
          }}
        >
          {Object.entries(targets).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      )}
      {special && !score && kind !== 'skillPlus' ? (
        <small>✓</small>
      ) : flags.includes(b.target) ? (
        <small>Aktywne</small>
      ) : (
        <input
          type="number"
          aria-label="Wartość premii"
          value={b.value}
          min={min}
          max={30}
          onChange={(e) =>
            change({ ...b, value: Math.max(min, Math.min(30, Math.floor(+e.target.value))) })
          }
        />
      )}
      <button aria-label="Usuń premię" onClick={remove}>
        <X size={14} />
      </button>
      {score && (
        <div className="bonus-wide score-limit">
          {kind === 'scoreAdd' ? (
            <label>
              Limit cechy
              <input
                type="number"
                aria-label="Limit cechy"
                min={1}
                max={30}
                value={b.scoreCap ?? 20}
                onChange={(e) =>
                  change({ ...b, scoreCap: Math.min(30, Math.max(1, Math.floor(+e.target.value))) })
                }
              />
            </label>
          ) : (
            <small>Wyższa wartość cechy zostaje bez zmian.</small>
          )}
        </div>
      )}
      {special && !training && !score && (
        <input
          className="bonus-wide"
          aria-label="Okoliczność testu"
          placeholder="Kiedy użyć? Np. podczas wspinaczki"
          maxLength={300}
          value={b.note}
          onChange={(e) => change({ ...b, note: e.target.value })}
        />
      )}
      <select
        aria-label="Dodaj warunek premii"
        className="bonus-wide"
        value=""
        disabled={tags.length >= 12}
        onChange={(e) =>
          change({ ...b, requiresTags: [...(b.requiresTags ?? []), e.target.value] })
        }
      >
        <option value="">
          {tags.length ? '+ Wymagaj też…' : '+ Warunek · domyślnie po wyposażeniu'}
        </option>
        {Object.entries(choices)
          .filter(([v]) => (special ? armorTags.includes(v) : applicable(v)) && !tags.includes(v))
          .map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
      </select>
      <div className="bonus-wide bonus-requires">
        {tags.map((t, i) => (
          <button
            key={i}
            title="Usuń warunek"
            onClick={() =>
              change({ ...b, requiresTags: (b.requiresTags ?? []).filter((k) => k !== t) })
            }
          >
            {choices[t] ?? tagLabels[t] ?? t} ×
          </button>
        ))}
      </div>
    </div>
  );
}
