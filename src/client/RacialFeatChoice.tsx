import { feats } from '../shared/rule-packs';
import type { Progression } from '../shared/progression-schema';
import { FeatRule } from './FeatRule';
export function RacialFeatChoice({
  plan: p,
  previous,
  packs,
  change,
}: {
  plan: Progression;
  previous?: Progression | null;
  packs: string[];
  change: (p: Progression) => void;
}) {
  const assigned = Object.entries(p.choices)
      .filter(([k, v]) => k.startsWith('asi:') && v[0] === 'feat')
      .map(([, v]) => v[1]),
    current = p.feats.find((id) => !assigned.includes(id)),
    locked = !!current && !!previous?.feats.includes(current),
    selected = feats.find((f) => f.id === current);
  return (
    <fieldset className="racial-feat-choice" disabled={locked}>
      <legend>Początkowy feat · wariant człowieka {locked ? '· zapisany' : ''}</legend>
      <select
        aria-label="Początkowy feat wariantu człowieka"
        value={current ?? ''}
        onChange={(e) =>
          change({
            ...p,
            feats: [
              ...p.feats.filter((id) => id !== current),
              ...(e.target.value ? [e.target.value] : []),
            ],
          })
        }
      >
        <option value="">Wybierz wymagany feat…</option>
        {feats
          .filter((f) => packs.includes(f.pack))
          .map((f) => (
            <option key={f.id} value={f.id} disabled={assigned.includes(f.id)}>
              {f.name}
            </option>
          ))}
      </select>
      {selected && <FeatRule feat={selected} />}
    </fieldset>
  );
}
