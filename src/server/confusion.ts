import { route } from '../shared/route.js';
import { indifferent } from './attitudes.js';
import { randomUUID } from 'node:crypto';
import type { Character } from '../shared/characters.js';
import { movementBudget } from '../shared/effects.js';
import { domainDistance } from '../shared/domain-powers.js';
import { snapPosition, type Campaign } from '../shared/model.js';
import { crossesWall } from '../shared/utility-powers.js';
import { spendMovement, movementAllowed, isIncapacitated, combatLog } from './combat-rules.js';
import { RuleError } from './errors.js';
import { sheetActionSchema } from './character-actions.js';
import { submitAction } from './action-workflow.js';
export function confusedTurn(
  s: Campaign,
  c: Character,
  roll: number,
  d20: () => number,
  die: (sides: number) => number,
) {
  const b = s.scene.tokens.find((t) => t.id === c.id);
  if (!b || !c.hp.current || isIncapacitated(s, c.id)) return;
  try {
    if (roll === 1) {
      const angle = ((die(8) - 1) * Math.PI) / 4,
        g = s.scene.grid.size,
        budget = movementBudget(c, s.combat);
      let dest = { x: b.x, y: b.y };
      for (let feet = 5; feet <= budget; feet += 5) {
        const next = snapPosition(
          { x: b.x + (Math.cos(angle) * feet * g) / 5, y: b.y + (Math.sin(angle) * feet * g) / 5 },
          s.scene,
        );
        if (
          crossesWall(s, b, next) ||
          s.scene.tokens.some((t) => t !== b && t.x === next.x && t.y === next.y) ||
          route(s.scene, s.combat, c, b, next, !!b.flying || !!c.jumpMode).cost > budget + 0.01
        )
          break;
        dest = next;
      }
      if (dest.x === b.x && dest.y === b.y) return;
      movementAllowed(s, c.id);
      if (!spendMovement(s, c.id, b, { ...dest, altitude: b.altitude })) {
        Object.assign(b, dest);
        b.revision++;
      }
    } else if (roll === 7 || roll === 8) {
      const w = c.weapons.find((w) => w.equipped && !w.ranged && !w.ammunition);
      const possible = s.characters.filter(
        (v) =>
          v !== c &&
          !indifferent(s, c.id, v.id) &&
          !v.plane &&
          v.creatureType !== 'object' &&
          v.lifeState !== 'dead' &&
          domainDistance(s, c.id, v.id) <= Number(w?.range.match(/\d+/)?.[0] ?? 5) + 0.01 &&
          s.scene.tokens.some((t) => t.id === v.id && !crossesWall(s, b, t)),
      );
      if (!possible.length) return;
      const t = possible[die(possible.length) - 1];
      const input = sheetActionSchema.parse({
        requestId: randomUUID(),
        characterId: c.id,
        kind: 'weapon',
        key: w?.id ?? 'basic-unarmed',
        mode: 'normal',
        targetIds: [t.id],
        targeted: true,
        combatRevision: s.combat.revision,
      });
      submitAction(
        s,
        s.identities.find((i) => i.role === 'dm')!,
        input,
        d20,
        die,
      );
    }
  } catch (e) {
    if (!(e instanceof RuleError)) throw e;
    combatLog(s, 'Confusion · ' + e.message, [c.id]);
  }
}
