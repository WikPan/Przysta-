import { useState } from 'react';
import { BookOpen, Shield, Heart, Sparkles, Award, Swords } from 'lucide-react';
import { classes, slotMaximums, pactMaximum } from '../shared/rule-packs';
import { progressionSchema } from '../shared/progression-schema';
import { classMilestones } from '../shared/class-milestones';
import { subclassFeatures } from '../shared/subclass-tracks';
import './class-guide.css';

export function ClassGuide({
  info: c,
  reference,
}: {
  info: (typeof classes)[number];
  reference?: string;
}) {
  const [branch, pick] = useState(c.subclasses[0]?.id ?? '');
  const features = subclassFeatures(branch);
  const rows = Array.from({ length: 20 }, (_, i) => {
    const level = i + 1;
    const slots = slotMaximums(
      progressionSchema.parse({
        raceId: 'human',
        classes: [{ classId: c.id, level, subclassId: level >= c.subclassLevel ? branch : '' }],
      }),
    );
    const pact = pactMaximum(level);
    return {
      level,
      slots:
        c.id === 'warlock'
          ? Array.from({ length: pact.level }, (_, i) => (i === pact.level - 1 ? pact.max : 0))
          : slots,
    };
  });
  const ranks = Math.max(...rows.map((x) => x.slots.length));
  return (
    <article className="library-detail class-guide">
      <header>
        <div>
          <small>KOMPENDIUM · KLASY I ROZWÓJ</small>
          <h2>{c.name}</h2>
        </div>
        <BookOpen size={36} />
      </header>
      <section>
        {(
          [
            [Heart, 'Kość wytrzymałości', 'k' + c.die],
            [Shield, 'Rzuty obronne', c.saves.join(' · ').toUpperCase()],
            [Swords, 'Broń', c.weapons.join(' · ')],
            [Award, 'Podklasa', c.subclassLevel + '. poziom'],
            [Sparkles, 'Magia', c.spell?.toUpperCase() ?? (ranks ? 'INT' : '—')],
          ] as const
        ).map(([Icon, label, value]) => (
          <div key={label}>
            <small>
              <Icon size={14} />
              {label}
            </small>
            <b>{value}</b>
          </div>
        ))}
      </section>
      <div className="guide-branches">
        {c.subclasses.map((x) => (
          <button key={x.id} aria-pressed={x.id === branch} onClick={() => pick(x.id)}>
            {x.name}
          </button>
        ))}
      </div>
      {!features.length && (
        <p>Szczegółowy wykaz zdolności tej podklasy nie jest jeszcze dostępny.</p>
      )}
      <div className="guide-scroll">
        <table className="class-level-table">
          <thead>
            <tr>
              <th>Poz.</th>
              <th>Biegłość</th>
              <th>Zdolności klasy</th>
              <th>Podklasa</th>
              {ranks > 0 && (
                <th colSpan={ranks}>
                  {c.id === 'warlock' ? 'Sloty paktu' : 'Sloty czarów'} · krąg
                </th>
              )}
            </tr>
            {ranks > 0 && (
              <tr>
                <th colSpan={4} />
                {Array.from({ length: ranks }, (_, i) => (
                  <th key={i}>{i + 1}</th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map(({ level, slots }) => (
              <tr key={level}>
                <td>{level}</td>
                <td>+{2 + Math.floor((level - 1) / 4)}</td>
                <td>{classMilestones[c.id][level - 1] || '—'}</td>
                <td>
                  {features
                    .filter((f) => f.level === level)
                    .map((f) => (
                      <span key={f.name}>{f.name}</span>
                    ))}
                </td>
                {Array.from({ length: ranks }, (_, i) => (
                  <td key={i}>{slots[i] ? <b>{slots[i]}</b> : '·'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Tekst źródłowy · SRD 5.1</summary>
        <pre className="class-reference">{reference ?? 'Wczytywanie…'}</pre>
      </details>
    </article>
  );
}
