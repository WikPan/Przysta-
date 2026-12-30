import { advanceInjuries } from './injuries.js';
import type { Campaign } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { regenerationSources, regenerationText } from '../shared/regeneration.js';
import { audit } from './rules-runtime.js';
import { receiveHealing } from './combat-rules.js';

// Keep fractional minutes as whole six-second rounds. Process all sources in time order.
export function advanceRegeneration(
  state: Campaign,
  c: Character,
  rounds: number,
  die: (sides: number) => number,
) {
  advanceInjuries(state, c, rounds, die);
  const sources = regenerationSources(c);
  if (!sources.length && !c.regenerationTimers?.length) return;
  const timers = new Map(c.regenerationTimers?.map((t) => [t.key, t.rounds]));
  const pending = sources.map((s) => ({
    ...s,
    interval: s.rule.minutes * 10,
    elapsed: timers.get(s.key) ?? 0,
    healed: 0,
    ticks: 0,
  }));
  c.regenerationTimers = pending.map((s) => ({
    key: s.key,
    rounds: (s.elapsed + rounds) % s.interval,
  }));
  c.revision++;
  if (!c.hp.current || c.lifeState === 'dead' || c.hp.current >= c.hp.max) return;
  const blocked = state.combat.effects.filter(
    (e) => e.actorId === c.id && e.condition === 'healingBlocked',
  );
  const until = Math.max(
    0,
    ...blocked.map((e) =>
      e.expiresRound === null ? Infinity : e.expiresRound - state.combat.round,
    ),
  );
  // A large time advance may outlast a temporary healing block.
  const firstTick = Math.min(...pending.map((s) => s.interval - s.elapsed));
  for (let t = firstTick; t <= rounds && c.hp.current < c.hp.max; t++) {
    if (t < until) continue;
    for (const s of pending) {
      if ((s.elapsed + t) % s.interval || c.hp.current >= c.hp.max) continue;
      const { amount, sides } = s.rule;
      let hp = sides ? 0 : amount;
      if (sides) for (let i = 0; i < amount; i++) hp += die(sides);
      const before = c.hp.current;
      receiveHealing(state, c, hp, t);
      s.healed += c.hp.current - before;
      s.ticks++;
    }
  }
  for (const s of pending)
    if (s.ticks)
      audit(
        state,
        `${c.name} · ${s.name} · ${regenerationText(s.rule)} · ${s.ticks} × leczenie · odzyskano ${s.healed} HP`,
        [c.id],
      );
}
