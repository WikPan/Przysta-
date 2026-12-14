import type { Session } from './useSession';
export function TurnQueue({
  session,
  select,
  selected,
}: {
  session: Session;
  select: (id: string) => void;
  selected: string | null;
}) {
  const s = session.snapshot!,
    combat = s.combat;
  if (!combat.active) return null;
  const index = Math.max(
    0,
    combat.actors.findIndex((a) => a.id === combat.currentId),
  );
  const order = [...combat.actors.slice(index), ...combat.actors.slice(0, index)];
  return (
    <section className="turn-queue" aria-label="Kolejka tur DM">
      <header>
        <strong>{combat.phase === 'initiative' ? 'Inicjatywa' : 'Kolejka tur'}</strong>
        <span>Runda {combat.round}</span>
      </header>
      <p>
        {combat.phase === 'initiative'
          ? 'Oczekiwanie na zatwierdzenie rzutów.'
          : 'Bieżąca tura u góry. Po zakończeniu jednostka trafia na dół.'}
      </p>
      <ol>
        {order.map((actor, i) => {
          const token = s.scene.tokens.find((t) => t.id === actor.id),
            c = s.characters.find((c) => c.id === actor.id),
            own = c?.ownerId === s.me.id || !token?.ownerId,
            pending = s.chat.some(
              (e) =>
                e.roll?.review?.kind === 'initiative' &&
                e.roll.review.actorId === actor.id &&
                e.roll.review.status === 'pending',
            );
          return (
            <li key={actor.id}>
              <button
                className={`${actor.id === combat.currentId ? 'current' : ''} ${selected === actor.id ? 'selected' : ''}`}
                onClick={() => select(actor.id)}
                aria-label={`Tura: ${token?.name ?? 'Jednostka'}`}
              >
                <b>{pending ? '…' : actor.initiative}</b>
                <span>
                  <strong>{token?.name ?? 'Jednostka'}</strong>
                  <small>
                    {c?.summon ? 'Summon' : own ? 'DM · sterujesz' : 'Gracz'}
                    {!token?.visible ? ' · ukryty' : ''}
                  </small>
                </span>
                {i === 0 && combat.phase === 'active' && <i>TERAZ</i>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
