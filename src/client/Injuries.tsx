import type { Character } from '../shared/characters';
import { regrowthSources, regrowthText } from '../shared/regeneration';

function duration(rounds: number) {
  const minutes = Math.floor(rounds / 10);
  return [
    Math.floor(minutes / 1440) + ' dni',
    (Math.floor(minutes / 60) % 24) + ' godz.',
    (minutes % 60) + ' min',
    (rounds % 10) * 6 + ' s',
  ]
    .filter((v) => !v.startsWith('0 '))
    .join(' ');
}
export function Injuries({
  c,
  dm,
  busy,
  change,
}: {
  c: Character;
  dm: boolean;
  busy: boolean;
  change: (name: string, targetId?: string) => Promise<boolean>;
}) {
  const sources = regrowthSources(c);
  const injuries = c.injuries ?? [];
  if (!dm && !injuries.length && !sources.length) return null;
  return (
    <details className="injury-panel" open={injuries.length > 0}>
      <summary>Urazy i odrastanie · {injuries.length}</summary>
      {sources.map((s) => (
        <p key={s.key}>
          {s.name} · {regrowthText(s.rule)} · wymaga ciągłego noszenia i co najmniej 1 HP
        </p>
      ))}
      {injuries.map((w) => {
        const source = sources.find((s) => s.key === w.source);
        return (
          <div key={w.id}>
            <p>
              <b>{w.part}</b> ·{' '}
              {!c.hp.current
                ? 'Wstrzymane do odzyskania HP'
                : !sources.length
                  ? 'Brak aktywnego źródła odrastania'
                  : !source || !w.remaining
                    ? 'Odliczanie rozpocznie się przy upływie czasu'
                    : source.name + ' · pozostało ' + duration(w.remaining)}
            </p>
            {dm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void change(String(new FormData(e.currentTarget).get('part')).trim(), w.id);
                }}
              >
                <input
                  name="part"
                  aria-label="Nazwa urazu"
                  defaultValue={w.part}
                  required
                  pattern=".*\S.*"
                  maxLength={60}
                />
                <button className="button secondary" disabled={busy}>
                  Zmień nazwę
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void change('', w.id)}
                >
                  Usuń uraz
                </button>
              </form>
            )}
          </div>
        );
      })}
      {dm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await change(String(new FormData(form).get('part')).trim())) form.reset();
          }}
        >
          <input
            name="part"
            aria-label="Utracona część ciała"
            placeholder="Np. lewa dłoń"
            required
            maxLength={60}
          />
          <button className="button secondary" disabled={busy}>
            Dodaj uraz
          </button>
        </form>
      )}
    </details>
  );
}
