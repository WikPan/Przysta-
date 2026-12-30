import { useState } from 'react';
import { bondTraining } from '../shared/bonds';
import { forms } from '../shared/called-forms';
import { BondEditor } from './BondEditor';
import { bondSchema, bondLabel } from '../shared/bonds';
import { PawPrint, Skull, Orbit } from 'lucide-react';
import { beastForms } from '../shared/beast-forms';
import { itemActive, type InventoryItem, type RelicPower } from '../shared/character-extras';
import { damageNames, damageTypes } from '../shared/progression-schema';
import type { Character } from '../shared/characters';
import { events } from '../shared/forge-powers';
import type { Session } from './useSession';
import { createId } from './id';
export const relicLabels = { curse: 'Klątwa', transformation: 'Przemiana', calling: 'Przywołanie' };
export type RelicKey = keyof typeof relicLabels;
type Curse = NonNullable<InventoryItem['curse']>;
const penalties = {
  binding: 'Samo związanie',
  attack: 'Atak',
  damage: 'Obrażenia',
  saves: 'Rzuty obronne',
  ac: 'KP',
  initiative: 'Inicjatywa',
  vulnerability: 'Podatność',
};
export const icons = { curse: Skull, calling: PawPrint, transformation: Orbit };
export function describeCurse(p: Curse) {
  return (
    penalties[p.target] +
    (p.target === 'binding'
      ? ''
      : p.target === 'vulnerability'
        ? ' · ' +
          damageNames[p.damage] +
          (p.secondDamage ? ' / ' + damageNames[p.secondDamage] : '')
        : ' −' + p.value)
  );
}
export const newRelic = (k: RelicKey) =>
  k === 'curse'
    ? ({ target: 'saves', value: 1, damage: 'fire', note: '' } as const)
    : ({
        form: k === 'calling' ? 'wolf' : 'giant-eagle',
        minutes: 10,
        max: 1,
        remaining: 1,
        cost: 'action',
        recharge: 'long',
        mode: 'after-owner',
      } as const);
const number = (s: string, max: number) => Math.max(1, Math.min(max, Math.floor(+s) || 1));
import type { CreatureTemplate } from '../shared/creature-template';
export function RelicEditor({
  creatures,
  item,
  kind,
  change,
}: {
  item: InventoryItem;
  kind: RelicKey;
  creatures: { id: string; template: CreatureTemplate }[];
  change: (i: InventoryItem) => void;
}) {
  const remove = (
    <button onClick={() => change({ ...item, [kind]: undefined })}>Usuń bloczek</button>
  );
  if (kind === 'curse') {
    const c = item.curse!;
    const patch = (v: Partial<Curse>) => change({ ...item, curse: { ...c, ...v } });
    return (
      <div className="fb-dose relic-settings">
        <label>
          Skutek
          <select
            value={c.target}
            onChange={(e) => patch({ target: e.target.value as Curse['target'] })}
          >
            {Object.entries(penalties).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {c.target === 'vulnerability' ? (
          <label>
            Typ obrażeń
            <select
              value={c.damage}
              onChange={(e) =>
                patch({
                  damage: e.target.value as Curse['damage'],
                  secondDamage: c.secondDamage === e.target.value ? undefined : c.secondDamage,
                })
              }
            >
              {damageTypes.map((t) => (
                <option key={t} value={t}>
                  {damageNames[t]}
                </option>
              ))}
            </select>
          </label>
        ) : c.target !== 'binding' ? (
          <label>
            Kara
            <input
              type="number"
              min={1}
              max={10}
              value={c.value}
              onChange={(e) => patch({ value: number(e.target.value, 10) })}
            />
          </label>
        ) : (
          <span />
        )}
        {c.target === 'vulnerability' && (
          <label className="relic-wide">
            Dodatkowa podatność
            <select
              value={c.secondDamage ?? ''}
              onChange={(e) =>
                patch({ secondDamage: (e.target.value as Curse['damage']) || undefined })
              }
            >
              <option value="">Brak</option>
              {damageTypes
                .filter((t) => t !== c.damage)
                .map((t) => (
                  <option key={t} value={t}>
                    {damageNames[t]}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label className="relic-wide">
          Opis klątwy
          <input value={c.note} maxLength={200} onChange={(e) => patch({ note: e.target.value })} />
        </label>
        <small>Wiąże po wyposażeniu i wymaganym dostrojeniu. Zdejmuje MG.</small>
        {remove}
      </div>
    );
  }
  const p = item[kind]!,
    form = beastForms.find((f) => f.id === p.form);
  const patch = (v: Partial<RelicPower>) => change({ ...item, [kind]: { ...p, ...v } });
  return (
    <div className="fb-dose relic-settings">
      <label>
        Forma
        <select
          value={p.template ? 'stored' : p.form}
          onChange={(e) => {
            const key = e.target.value.slice(8);
            if (e.target.value.startsWith('profile:') && Object.hasOwn(forms, key)) {
              const profile = forms[key];
              patch({
                form: key,
                template: profile.template,
                bond: bondSchema.parse({
                  ...p.bond,
                  group: [],
                  multi: profile.multi,
                  flight: profile.flight,
                }),
              });
              return;
            }
            const entry = creatures.find((v) => 'template:' + v.id === e.target.value);
            if (entry)
              patch({
                form: ['creature:zombie', 'creature:skeleton'].includes(entry.id)
                  ? 'undead'
                  : entry.id === 'creature:wolf'
                    ? 'beast'
                    : entry.id.startsWith('creature:')
                      ? 'humanoid'
                      : 'other',
                template: entry.template,
                bond: p.bond ? { ...p.bond, group: [], multi: 1, flight: false } : undefined,
              });
            else if (e.target.value !== 'stored')
              patch({
                form: e.target.value,
                template: undefined,
                bond: p.bond ? { ...p.bond, group: [], multi: 1, flight: false } : undefined,
              });
          }}
        >
          {p.template && <option value="stored">{p.template.name} · kopia</option>}
          {kind === 'calling' && (
            <optgroup label="Kompendium">
              {creatures.map(({ id, template }) => (
                <option key={id} value={'template:' + id}>
                  {template.name} · KP {template.ac}
                </option>
              ))}
            </optgroup>
          )}
          {kind === 'calling' && (
            <optgroup label="Profile przywołań">
              {Object.entries(forms).map(([id, v]) => (
                <option key={id} value={'profile:' + id}>
                  {v.template.name}
                </option>
              ))}
            </optgroup>
          )}
          {beastForms.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Minuty
        <input
          type="number"
          min={1}
          max={1440}
          value={p.minutes}
          onChange={(e) => patch({ minutes: number(e.target.value, 1440) })}
        />
      </label>
      <label>
        Koszt
        <select
          value={p.cost}
          onChange={(e) => patch({ cost: e.target.value as RelicPower['cost'] })}
        >
          <option value="action">Akcja</option>
          <option value="bonus">Bonus akcja</option>
        </select>
      </label>
      <label>
        Użycia
        <input
          type="number"
          min={1}
          max={100}
          value={p.max}
          onChange={(e) =>
            patch({ max: number(e.target.value, 100), remaining: number(e.target.value, 100) })
          }
        />
      </label>
      <label>
        Odnowa
        <select
          value={p.recharge}
          onChange={(e) => patch({ recharge: e.target.value as RelicPower['recharge'] })}
        >
          {(['short', 'long', 'dawn', 'none'] as const).map((v) => (
            <option key={v} value={v}>
              {v === 'none' ? 'Bez odnowy' : events[v]}
            </option>
          ))}
        </select>
      </label>
      {kind === 'calling' ? (
        <label>
          Inicjatywa
          <select
            value={p.mode}
            onChange={(e) => patch({ mode: e.target.value as RelicPower['mode'] })}
          >
            <option value="after-owner">Po właścicielu</option>
            <option value="own">Własna</option>
          </select>
        </label>
      ) : (
        <small>Powrót za bonus akcję lub przy 0 HP formy.</small>
      )}
      <small>
        {p.template?.hp ?? form?.hp} HP · KP {p.template?.ac ?? form?.ac} ·{' '}
        {form?.fly ? 'lot ' : ''}
        {p.template?.speed ?? (form?.fly || form?.speed)} stóp
      </small>
      {remove}
      <BondEditor p={p} patch={patch} calling={kind === 'calling'} />
    </div>
  );
}
export function RelicActions({
  c,
  item,
  session,
  notify,
}: {
  c: Character;
  item: InventoryItem;
  session: Session;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!;
  const [chargeCount, setChargeCount] = useState(1);
  const spend = Math.max(1, Math.min(item.calling?.remaining ?? 1, chargeCount));
  const send = (kind: string, targetId = item.id, name = '') =>
    session
      .request('character:manage', {
        requestId: createId(),
        characterId: c.id,
        revision: c.revision,
        kind,
        targetId,
        name,
        amount: kind === 'calling' ? spend : 1,
        classId: kind === 'wildShape' ? 'revert' : '',
      })
      .catch((e) => notify(e.message));
  const active = itemActive(item);
  if (!item.curse && !item.transformation && !item.calling) return null;
  return (
    <div className="relic-actions">
      {item.curse && (
        <div className="relic-curse">
          <Skull size={15} /> {active ? 'Klątwa wiąże' : 'Klątwa'} · {describeCurse(item.curse)}{' '}
          {item.curse.note}
          {s.me.role === 'dm' && (
            <button className="button secondary" onClick={() => void send('breakCurse')}>
              Zdejmij klątwę
            </button>
          )}
        </div>
      )}
      {(['transformation', 'calling'] as const).map((k) => {
        const power = item[k];
        if (!power) return null;
        const bond = power.bond;
        const pets = s.characters.filter(
          (p) => p.summon?.parentId === c.id && p.summon.itemSource === item.id,
        );
        const pet = pets[0];
        const revert = k === 'transformation' && c.wildShape?.itemSource === item.id;
        const Icon = icons[k];
        const reason = !active
          ? 'Wyposaż i dostrój'
          : c.wildShape
            ? 'Trwa przemiana'
            : bond?.building
              ? 'Budowa · ' + Math.ceil(bond.building / 14400) + ' dni'
              : bond?.wait
                ? 'Odnowa · ' + Math.ceil(bond.wait / 10) + ' min'
                : bond?.buildDays
                  ? bond.progress
                    ? 'Dokończ budowę'
                    : 'Rozpocznij · ' + bond.gold + ' gp'
                  : k === 'calling' && pet && !bond?.parallel
                    ? pet.summon?.remainingRounds === undefined
                      ? 'Aktywne przywołanie'
                      : 'Przywołanie · ' + pet.summon.remainingRounds + ' rund'
                    : bond?.bothActions
                      ? 'Akcja i bonus'
                      : power.cost === 'action'
                        ? 'Akcja'
                        : 'Bonus akcja';
        return (
          <div className="bond-actions" key={k}>
            {bond && !bondTraining(c, bond) && (
              <small>
                {bond.training === 'wind'
                  ? 'Brak biegłości w instrumencie dętym.'
                  : 'Brak biegłości · istoty będą wrogie!'}
              </small>
            )}
            {bond?.perCharge && power.remaining > 0 && (
              <label>
                Wydaj ładunki{' '}
                <select value={spend} onChange={(e) => setChargeCount(+e.target.value)}>
                  {Array.from({ length: power.remaining }, (_, n) => (
                    <option key={n}>{n + 1}</option>
                  ))}
                </select>
              </label>
            )}
            {k === 'calling' &&
              pets.map((p) => (
                <div key={p.id}>
                  <button
                    className="button secondary"
                    disabled={s.combat.currentId === p.id}
                    onClick={() => void send('dismiss', p.id)}
                  >
                    Odeślij · {p.name} · {p.hp.current}/{p.hp.max} PŻ{' '}
                    {p.summon?.remainingRounds !== undefined
                      ? ' · ' + p.summon.remainingRounds + ' rund'
                      : ''}
                  </button>
                  {bond && (
                    <label>
                      Rozkaz {bond.order === 'bonus' ? '· bonus' : ''}
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) void send('order', p.id, e.target.value);
                        }}
                      >
                        <option value="">{p.summon?.order ?? 'Wybierz…'}</option>
                        {['Atakuj', 'Broń się', 'Podążaj', 'Pilnuj miejsca'].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              ))}
            <button
              key={k}
              className="button secondary"
              disabled={
                !revert &&
                (!active ||
                  !!bond?.building ||
                  !!bond?.wait ||
                  !power.remaining ||
                  !!c.wildShape ||
                  (k === 'calling' && !!pet && !bond?.parallel))
              }
              onClick={() => void send(revert ? 'wildShape' : k)}
            >
              <Icon size={17} />
              <span>
                {revert
                  ? 'Zakończ przemianę'
                  : relicLabels[k] +
                    ' · ' +
                    (bond?.group.length
                      ? 'Losowa forma'
                      : (power.template?.name ??
                        beastForms.find((f) => f.id === power.form)?.name))}
                <small>
                  {item.name} · {power.remaining}/{power.max} ·{' '}
                  {bond?.days ? bond.days + ' dni' : events[power.recharge]}
                </small>
                <small>
                  {revert
                    ? c.wildShape?.name +
                      ' · ' +
                      Math.ceil((c.wildShape?.remainingMinutes ?? 0) * 10) +
                      ' rund · bonus akcja'
                    : reason + (bond && bond.end !== 'time' ? '' : ' · ' + power.minutes + ' min')}
                </small>
              </span>
            </button>
            {bond && <small>{bondLabel(bond)}</small>}
          </div>
        );
      })}
    </div>
  );
}
