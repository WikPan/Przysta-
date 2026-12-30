import { bondSchema, type Bond } from '../shared/bonds';
import { forms } from '../shared/called-forms';
import type { RelicPower } from '../shared/character-extras';
export function BondEditor({
  p,
  patch,
  calling,
}: {
  p: RelicPower;
  patch: (v: Partial<RelicPower>) => void;
  calling: boolean;
}) {
  const b = p.bond ?? bondSchema.parse({});
  function set(data: Partial<Bond>) {
    patch({ bond: { ...b, ...data }, ...(data.days ? { recharge: 'none' } : {}) });
  }
  function field(key: keyof Bond, label: string, max: number, min = 0) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          value={Number(b[key])}
          onChange={(e) =>
            set({ [key]: Math.min(max, Math.max(min, Math.trunc(+e.target.value))) })
          }
        />
      </label>
    );
  }
  return (
    <div className="relic-wide fb-dose bond-options" onWheel={(e) => e.stopPropagation()}>
      <label>
        Kontrola
        <select
          value={b.control}
          onChange={(e) => set({ control: e.target.value as Bond['control'] })}
        >
          <option value="normal">Bez koncentracji</option>
          <option value="focus">Koncentracja · koniec</option>
          {calling && (
            <>
              <option value="release">Utrata koncentracji → MG</option>
              <option value="dm">Steruje MG</option>
              <option value="bottle">Los k100 · ifryt</option>
            </>
          )}
        </select>
      </label>
      {field('days', 'Odnowa po dniach', 365)}
      {calling && (
        <>
          <label>
            Czas istnienia
            <select value={b.end} onChange={(e) => set({ end: e.target.value as Bond['end'] })}>
              <option value="time">Według minut</option>
              <option value="dawn">Do świtu</option>
              <option value="indefinite">Bezterminowo</option>
            </select>
          </label>
          {field('multi', 'Ataków na akcję', 8, 1)}
          {field('count', 'Liczba stała', 25)}
          {field('dice', 'Dodatkowe kości liczby', 5)}
          <label>
            Kość liczby
            <select
              aria-label="Kość liczby"
              value={b.sides}
              onChange={(e) => set({ sides: e.target.value as Bond['sides'] })}
            >
              {['4', '6', '8', '10', '12'].map((x) => (
                <option key={x} value={x}>
                  k{x}
                </option>
              ))}
            </select>
          </label>
          {field('restoreDie', 'Kość odnowy (0 = pełna)', 20)}
          <label>
            Rozkaz
            <select
              value={b.order}
              onChange={(e) => set({ order: e.target.value as Bond['order'] })}
            >
              <option value="free">Bez akcji</option>
              <option value="bonus">Akcja dodatkowa</option>
            </select>
          </label>
          {field('range', 'Zasięg rozkazu (0 = ∞)', 1000)}
          {(
            ['parallel', 'flight', 'breaks', 'consume', 'bonusReturn', 'refillReturn'] as const
          ).map((k, n) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={b[k]}
                onChange={(e) => set({ [k]: e.target.checked })}
              />
              {
                [
                  'Wiele użyć naraz',
                  'Lot',
                  'Zniszcz przy 0 PŻ',
                  'Zużyj sztukę',
                  'Powrót za bonus',
                  'Odnów po powrocie',
                ][n]
              }
            </label>
          ))}
          <label className="relic-wide">
            Biegłość do kontroli
            <select
              value={b.training}
              onChange={(e) => set({ training: e.target.value as Bond['training'] })}
            >
              <option value="none">Bez wymogu</option>
              <option value="simple">Broń prosta</option>
              <option value="martial">Broń bojowa</option>
              <option value="medium">Pancerz średni</option>
              <option value="wind">Instrument dęty · wymóg użycia</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={b.perCharge}
              onChange={(e) => set({ perCharge: e.target.checked })}
            />
            Grupa za ładunek
          </label>
          <label>
            <input
              type="checkbox"
              checked={b.bothActions}
              onChange={(e) => set({ bothActions: e.target.checked })}
            />
            Akcja i bonus
          </label>
          {b.buildDays > 0 && (
            <>
              {field('slotCount', 'Sloty wymagane', 10)}
              {field('slotLevel', 'Krąg slotów', 9, 1)}
              {field('backlash', 'Kara (liczba k6)', 20)}
            </>
          )}
          {field('buildDays', 'Budowa (dni)', 365)}
          {field('gold', 'Koszt budowy (gp)', 1000000)}
          <label className="relic-wide">
            Losuj jedną z form ({b.group.length})
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) set({ group: [...b.group, e.target.value] });
              }}
            >
              <option value="">Dodaj do tabeli…</option>
              {Object.entries(forms)
                .filter(([id]) => !b.group.includes(id) && b.group.length < 32)
                .map(([id, f]) => (
                  <option key={id} value={id}>
                    {f.template.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="relic-wide">
            {b.group.map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => set({ group: b.group.filter((k) => k !== id) })}
              >
                {forms[id]?.template?.name} ×
              </button>
            ))}
          </div>
        </>
      )}
      <label className="relic-wide">
        Warunek sprawdzany przez MG
        <input
          maxLength={120}
          value={b.requirement}
          onChange={(e) => set({ requirement: e.target.value })}
        />
      </label>
    </div>
  );
}
