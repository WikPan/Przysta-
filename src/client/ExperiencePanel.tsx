import { useState } from 'react';
import { Trophy } from 'lucide-react';
import { experienceProgress } from '../shared/experience';
import type { Character } from '../shared/characters';
import type { Session } from './useSession';
import { createId } from './id';
import './adventure-tools.css';
export function ExperienceProgress({
  c,
  session,
  advance,
}: {
  c: Character;
  session: Session;
  advance: () => void;
}) {
  const p = experienceProgress(c.level, c.experience);
  return (
    <section className="experience-progress" aria-label="Doświadczenie postaci">
      <Trophy size={20} />
      <div>
        <strong>
          {c.experience.toLocaleString('pl-PL')} XP · poziom {c.level}
        </strong>
        <small>
          {session.snapshot!.settings.advancement === 'xp'
            ? p.next === null
              ? 'Maksymalny poziom'
              : p.ready
                ? 'Możesz awansować w kreatorze'
                : `Do poziomu ${c.level + 1}: ${p.remaining.toLocaleString('pl-PL')} XP`
            : 'Awans według kamieni milowych · decyzja DM-a'}
        </small>
        <progress max={1} value={p.progress} />
      </div>
      {p.ready && session.snapshot!.settings.advancement === 'xp' && (
        <button className="button secondary" onClick={advance}>
          Awansuj za XP
        </button>
      )}
    </section>
  );
}
export function ExperienceAwards({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const heroes = session.snapshot!.characters.filter(
    (c) =>
      !c.summon &&
      !c.familiar &&
      session.snapshot!.scene.tokens.some((t) => t.id === c.id && t.kind === 'hero'),
  );
  const [recipients, setRecipients] = useState<string[]>([]),
    [amount, setAmount] = useState(300),
    [split, setSplit] = useState(true),
    [reason, setReason] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <details className="xp-awards">
      <summary>
        <Trophy size={15} /> Przyznaj doświadczenie · DM
      </summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            await session.request('character:manage', {
              requestId: createId(),
              kind: 'experience',
              xpAmount: amount,
              xpRecipients: recipients,
              splitXP: split,
              xpReason: reason,
            });
            notify('Doświadczenie przyznane i zapisane.');
          } catch (error) {
            notify((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Pula XP
          <input
            aria-label="Pula XP"
            type="number"
            min={-1000000}
            max={1000000}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <label>
          <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} />
          Podziel pulę po równo (reszta nie jest przyznawana)
        </label>
        {heroes.map((c) => (
          <label key={c.id}>
            <input
              type="checkbox"
              checked={recipients.includes(c.id)}
              onChange={(e) =>
                setRecipients(
                  e.target.checked ? [...recipients, c.id] : recipients.filter((id) => id !== c.id),
                )
              }
            />
            {c.name} · {c.experience} XP
          </label>
        ))}
        <label>
          Za co? (wymagane przy korekcie)
          <input
            aria-label="Powód przyznania XP"
            maxLength={160}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <small>
          Na postać:{' '}
          {recipients.length ? (split ? Math.trunc(amount / recipients.length) : amount) : 0} XP.
          Ujemna pula koryguje XP. Zmiana XP nie wybiera automatycznie cech i klasy.
        </small>
        <button
          className="button secondary"
          disabled={busy || !recipients.length || session.status !== 'online'}
        >
          Przyznaj XP
        </button>
      </form>
    </details>
  );
}
