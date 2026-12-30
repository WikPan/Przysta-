import { domainPower } from './domain-powers.js';
import { effectiveFeatures, itemActive } from './character-extras.js';
import type { Character } from './characters.js';
export const mentalKinds = [
  'mind-reading',
  'lie-detection',
  'alignment-detection',
  'creature-type-detection',
  'telepathy',
] as const;
export type MentalKind = (typeof mentalKinds)[number];
export function mentalWardReason(
  target: Character,
  kind: MentalKind,
  sourceId: string,
  magical = true,
) {
  if (kind === 'mind-reading' && domainPower(target, 'thoughtShield')) return 'Thought Shield';
  if (target.wildShape) return null;
  if (kind === 'telepathy') {
    const rings = target.inventory.filter(
      (i) => itemActive(i) && i.features.some((f) => f.enabled && f.mindShielding),
    );
    if (rings.some((i) => i.mindState?.soul?.actorId === sourceId)) return null;
    if (rings.some((i) => !i.mindState?.allowedSenders.includes(sourceId)))
      return 'Brak zgody na telepatię';
    return null;
  }
  return magical && effectiveFeatures(target).some((f) => f.mindShielding) ? 'Osłona umysłu' : null;
}
