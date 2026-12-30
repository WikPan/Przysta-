import { guardOptions } from '../shared/ward-rules';
import { traits } from '../shared/ward';
import { absorbOptions } from '../shared/charge-reactions';
import { useState } from 'react';
import type { Session } from './useSession';
import { feetDistance, type CastIntent } from '../shared/combat';
import { createId } from './id';
export function ReactionPanel({
  session,
  notify,
  onIntent,
}: {
  session: Session;
  notify: (text: string) => void;
  onIntent: (intent: CastIntent) => void;
}) {
  const s = session.snapshot!,
    [busy, setBusy] = useState(false),
    [dismissed, setDismissed] = useState<string[]>([]),
    [open, setOpen] = useState(true);
  const opportunities = s.characters
    .flatMap((c) => {
      const actor = s.combat.actors.find((a) => a.id === c.id),
        origin = s.scene.tokens.find((t) => t.id === c.id);
      if (
        s.combat.effects.some((e) => e.actorId === c.id && e.condition === 'shocked') ||
        !origin ||
        c.hp.current === 0 ||
        (s.combat.active && (!actor || !actor.reaction)) ||
        c.rage.active
      )
        return [];
      return s.chat
        .filter((e) => e.action?.reactionOpen && !e.action.cancelled)
        .filter(
          (e, i, all) =>
            all.findIndex(
              (other) => (other.action?.castId ?? other.id) === (e.action?.castId ?? e.id),
            ) === i,
        )
        .flatMap((entry) => {
          const parent = entry.action!,
            caster = s.scene.tokens.find((t) => t.id === parent.characterId);
          return c.spells
            .filter(
              (spell) =>
                spell.prepared &&
                ((spell.id === 'shield' &&
                  (parent.resolution === 'attack' ||
                    parent.sourceType === 'weapon' ||
                    parent.sourceId === 'magic-missile') &&
                  parent.targets?.some((t) => t.id === c.id && !t.applied)) ||
                  (spell.id === 'counterspell' &&
                    parent.sourceType === 'spell' &&
                    parent.characterId !== c.id &&
                    !parent.targets?.some((t) => t.applied) &&
                    caster &&
                    feetDistance(origin, caster, s.scene.grid.size) <= 60)),
            )
            .map((spell) => {
              const slots: { level: number; source: 'spellcasting' | 'pact' }[] = c.slots.flatMap(
                (slot, i) =>
                  i + 1 >= spell.level && slot.remaining
                    ? [{ level: i + 1, source: 'spellcasting' as const }]
                    : [],
              );
              if (c.pactSlots.remaining && c.pactSlots.level >= spell.level)
                slots.push({ level: c.pactSlots.level, source: 'pact' });
              return { key: `${entry.id}:${c.id}:${spell.id}`, c, spell, entry, slots };
            })
            .filter((o) => o.slots.length && !dismissed.includes(o.key));
        });
    })
    .slice(-6);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const melee =
    s.combat.opportunities?.filter((o) => s.characters.some((c) => c.id === o.actorId)) ?? [];
  const parries = s.characters.flatMap((c) => {
    const actor = s.combat.actors.find((a) => a.id === c.id);
    if (
      !actor?.reaction ||
      !c.hp.current ||
      !c.resources.some(
        (r) => r.id === 'superiority' && r.remaining && r.selections.includes('Parry'),
      )
    )
      return [];
    return s.chat
      .filter(
        (e) =>
          e.action?.reactionOpen &&
          e.action.sourceType === 'weapon' &&
          e.action.targets?.some((t) => t.id === c.id && !t.applied) &&
          e.action.reductions?.[c.id] === undefined,
      )
      .map((e) => ({ c, e }));
  });
  const absorbs = s.characters
    .flatMap((c) =>
      s.combat.active && !s.combat.actors.some((a) => a.id === c.id && a.reaction)
        ? []
        : s.chat.flatMap((e) =>
            absorbOptions(c, e).map((v) => ({
              ...v,
              c,
              e,
              key: [c.id, v.item.id, e.action?.castId ?? e.id].join(':'),
            })),
          ),
    )
    .filter(
      (v, i, all) => !dismissed.includes(v.key) && all.findIndex((w) => w.key === v.key) === i,
    );
  const defenses = s.chat
    .flatMap((e) => {
      const op = e.action?.wardWindow;
      return op && e.action?.waitingReactions
        ? s.characters.flatMap((c) =>
            guardOptions(s, c, e, op).map((i) => ({
              i,
              c,
              e,
              op,
              key: [op, e.id, c.id, i.id].join(':'),
            })),
          )
        : [];
    })
    .filter((v) => !dismissed.includes(v.key));
  if (
    !defenses.length &&
    !absorbs.length &&
    !opportunities.length &&
    !melee.length &&
    !parries.length
  )
    return s.combat.pendingMovement ? (
      <section className="reaction-panel" aria-label="Ruch wstrzymany">
        <strong>Ruch wstrzymany</strong>
        <p>DM rozlicza ataki okazyjne. Token dokończy ruch po rozstrzygnięciu reakcji.</p>
      </section>
    ) : null;
  return (
    <section className="reaction-panel" aria-label="Możliwe reakcje">
      <header>
        <strong>
          Możliwe reakcje ·{' '}
          {defenses.length + absorbs.length + opportunities.length + melee.length + parries.length}
        </strong>
        <button aria-label="Zwiń reakcje" onClick={() => setOpen(!open)}>
          {open ? '−' : '+'}
        </button>
      </header>
      {open && (
        <>
          <p>
            Reaguj przed zatwierdzeniem skutku przez DM-a. Widoczność i wyzwalacz potwierdza
            prowadzący.
          </p>
          {defenses.map(({ i, c, e, op, key }) => (
            <article key={key}>
              <strong>
                {c.name} · {i.name}
              </strong>
              <small>
                {e.action?.label} · reakcja{' '}
                {op === 'snare' ? ' · wolna ręka' : i.ward!.max ? ' · 1 ładunek' : ''}
              </small>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await session.request('character:action', {
                      characterId: c.id,
                      kind: 'item',
                      mode: 'normal',
                      key: i.id,
                      requestId: createId(),
                      reactionTo: e.id,
                      ward: { op, id: i.id, entry: e.id },
                      combatRevision: s.combat.revision,
                    });
                    setDismissed((v) => [...v, key]);
                  } catch (err) {
                    notify((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {traits[op]}
              </button>
            </article>
          ))}
          {absorbs.map(({ item, pool, c, e, explode, total, key }) => (
            <article key={key}>
              <strong>
                {c.name} · {item.name}
              </strong>
              <small>
                {e.action?.label} · {pool.remaining} → {explode ? total : Math.min(total, pool.max)}
                /{pool.max}
                {explode ? ' · UWAGA! Eksplozja zniszczy przedmiot.' : ''}
              </small>
              <button
                disabled={busy}
                onClick={async () => {
                  if (
                    explode &&
                    !window.confirm(
                      'Przepełnienie zniszczy przedmiot i wywoła eksplozję. Pochłonąć?',
                    )
                  )
                    return;
                  setBusy(true);
                  try {
                    await session.request('character:manage', {
                      requestId: createId(),
                      kind: 'absorb',
                      characterId: c.id,
                      itemId: item.id,
                      targetId: e.id,
                      revision: c.revision,
                    });
                    setDismissed((v) => [...v, key]);
                  } catch (err) {
                    notify((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Pochłoń · reakcja
              </button>
              <button onClick={() => setDismissed((v) => [...v, key])}>Pomiń</button>
            </article>
          ))}
          {parries.map(({ c, e }) => (
            <article key={`parry:${c.id}:${e.id}`}>
              <strong>{c.name} · Parry</strong>
              <small>
                Reakcja + Superiority Die · redukcja obrażeń od broni wręcz. DM potwierdza
                wyzwalacz.
              </small>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await session.request('character:action', {
                      requestId: createId(),
                      kind: 'special',
                      characterId: c.id,
                      key: 'parry',
                      mode: 'normal',
                      reactionTo: e.id,
                    });
                  } catch (error) {
                    notify((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Użyj Parry
              </button>
            </article>
          ))}
          {melee.map((o) => (
            <article key={o.id}>
              <strong>{s.characters.find((c) => c.id === o.actorId)?.name} · atak okazyjny</strong>
              <small>
                {s.scene.tokens.find((t) => t.id === o.targetId)?.name} opuszcza zasięg. DM
                potwierdza wrogość i widoczność.
              </small>
              <button
                disabled={busy}
                onClick={() =>
                  onIntent({
                    characterId: o.actorId,
                    kind: 'weapon',
                    key: o.weaponId,
                    mode: 'normal',
                    targetIds: [o.targetId],
                    opportunityId: o.id,
                  })
                }
              >
                Atak okazyjny · reakcja
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  try {
                    await session.request('combat:command', {
                      requestId: createId(),
                      kind: 'opportunityPass',
                      revision: s.combat.revision,
                      id: o.id,
                    });
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                Przepuść ruch
              </button>
            </article>
          ))}
          {opportunities.map((o) => (
            <article key={o.key}>
              <strong>
                {o.c.name} · {o.spell.name}
              </strong>
              <small>
                Na: {o.entry.author} · {o.entry.action!.label}
              </small>
              <select
                aria-label={`Slot reakcji ${o.c.name} ${o.spell.name}`}
                value={choices[o.key] ?? 0}
                onChange={(e) => setChoices({ ...choices, [o.key]: Number(e.target.value) })}
              >
                {o.slots.map((slot, i) => (
                  <option key={i} value={i}>
                    {slot.source === 'pact' ? 'Pact Magic' : 'Slot'} {slot.level}
                  </option>
                ))}
              </select>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const slot = o.slots[choices[o.key] ?? 0];
                    await session.request('character:action', {
                      requestId: createId(),
                      characterId: o.c.id,
                      kind: 'spell',
                      key: o.spell.id,
                      mode: 'normal',
                      slotLevel: slot.level,
                      slotSource: slot.source,
                      targeted: true,
                      targetIds: [o.spell.id === 'shield' ? o.c.id : o.entry.action!.characterId],
                      reactionTo: o.entry.id,
                      combatRevision: s.combat.active ? s.combat.revision : undefined,
                    });
                  } catch (e) {
                    notify((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Użyj reakcji
              </button>
              <button disabled={busy} onClick={() => setDismissed([...dismissed, o.key])}>
                Nie teraz
              </button>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
