import { classes, races, feats, packs } from '../shared/rule-packs';

export function RuleCatalogue() {
  const automatic = feats.filter((f) => f.automation === 'automatic').length;
  const partial = feats.filter((f) => f.automation === 'partial').length;
  return (
    <details className="rule-catalogue">
      <summary>Zakres katalogu D&D 2014</summary>
      <div className="catalogue-counts">
        <span>
          <b>{classes.length}</b> klas
        </span>
        <span>
          <b>{races.length}</b> ras
        </span>
        <span>
          <b>{races.reduce((n, r) => n + r.subraces.length, 0)}</b> wariantów/podras
        </span>
        <span>
          <b>{feats.length}</b> featów
        </span>
      </div>
      {packs.map((pack) => (
        <p key={pack.id}>
          <strong>{pack.name}</strong> ·{' '}
          {classes.flatMap((c) => c.subclasses).filter((s) => s.pack === pack.id).length} podklas · {feats.filter((feat)=>feat.pack===pack.id).length} featów
          <br />
          <small>{pack.description}</small>
        </p>
      ))}
      <p>
        Featy — automatyczne: {automatic}, częściowe: {partial}, ręczne:{' '}
        {feats.length - automatic - partial}. Wpis w katalogu nie oznacza pełnej automatyzacji.
      </p>
      <p>
        Pełne otwarte materiały pochodzą z SRD 5.1. Katalog PHB zawiera własne skróty. Paczki Tashy
        i Wildemount obejmują wymienione wybrane opcje; kolejne książki wymagają osobnego
        opracowania.
      </p>
    </details>
  );
}
