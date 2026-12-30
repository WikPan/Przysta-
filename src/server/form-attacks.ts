import { domainPower } from '../shared/domain-powers.js';
import type { Character } from '../shared/characters.js';
import type { Campaign } from '../shared/model.js';
import { feetDistance } from '../shared/combat.js';
import { hasEffect } from '../shared/effects.js';
type Profile = {
  distance?: number;
  dc?: number;
  bonusDice?: number;
  stomp?: number;
  ignite?: boolean;
};
const profiles: Record<string, Profile> = {
  wolf: { dc: 11 },
  panther: { distance: 20, dc: 12 },
  'giant-boar': { distance: 20, dc: 13, bonusDice: 2 },
  elephant: { distance: 20, dc: 12, stomp: 3 },
  mammoth: { distance: 20, dc: 18, stomp: 4 },
  'element-fire': { ignite: true },
};
export function formAttack(s: Campaign, c: Character, target: string, bonus: boolean) {
  const rush = !c.wildShape && domainPower(c, 'hornRush');
  const profile: Profile = rush
    ? { distance: 20, dc: 15, bonusDice: 2 }
    : profiles[c.wildShape?.formId ?? ''];
  if (!profile) return;
  const actor = s.combat.actors.find((a) => a.id === c.id),
    start = actor?.turnStart;
  if (bonus) {
    if (!profile.stomp || c.turnUses.trample !== target || !hasEffect(s.combat, target, 'prone'))
      return;
    return { stomp: { count: profile.stomp, sides: '10' as const, type: 'Obuchowe' } };
  }
  if (profile.distance) {
    const a = s.scene.tokens.find((t) => t.id === c.id),
      b = s.scene.tokens.find((t) => t.id === target);
    if (!start || !a || !b || s.combat.currentId !== c.id) return;
    const d = feetDistance(start, a, s.scene.grid.size);
    if (
      d + 0.01 < profile.distance ||
      Math.abs((actor.walked ?? 0) - d) > 0.01 ||
      feetDistance(start, b, s.scene.grid.size) - feetDistance(a, b, s.scene.grid.size) < d - 0.01
    )
      return;
  }
  return {
    trample: !!profile.stomp,
    extra: profile.bonusDice
      ? {
          count: profile.bonusDice,
          sides: rush ? ('8' as const) : ('6' as const),
          bonus: 0,
          type: 'Kłute',
        }
      : undefined,
    impact: profile.ignite
      ? {
          condition: 'burning' as const,
          ability: 'none' as const,
          rounds: 600,
          repeat: false,
          dc: 1,
        }
      : {
          condition: 'prone' as const,
          ability: 'str' as const,
          dc: profile.dc!,
          rounds: 600,
          repeat: false,
        },
  };
}
