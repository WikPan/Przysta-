import { proficiency } from '../shared/characters.js';
import type { Character } from '../shared/characters.js';
import { genieKind, genieDamage, riderTurn, wrathAvailable } from '../shared/attack-riders.js';
import type { Campaign, ChatEntry } from '../shared/model.js';
import { addCondition, applyMovementZones, combatLog } from './combat-rules.js';

export function addGenieWrath(state: Campaign, entry: ChatEntry, target: Character) {
  const action = entry.action!,
    c = state.characters.find((c) => c.id === action.characterId);
  if (
    !action.damageByType?.length ||
    action.targets?.length !== 1 ||
    !c ||
    !action.genieWrath ||
    action.resolution !== 'attack' ||
    !wrathAvailable(state, c)
  )
    return;
  const type = genieDamage[genieKind(c)!],
    amount = proficiency(c);
  c.turnUses.genieWrath = riderTurn(state);
  c.revision++;
  action.damageTotal = (action.damageTotal ?? 0) + amount;
  action.damageByType ??= [];
  action.damageByType.push({ type, amount });
  combatLog(
    state,
    `${c.name}: Genie’s Wrath → ${target.name}, +${amount} ${type} (raz we własnej turze).`,
    [c.id, target.id],
  );
}

export function applyCrusher(
  state: Campaign,
  entry: ChatEntry,
  target: Character,
  bludgeoningDealt: boolean,
) {
  const action = entry.action!,
    caster = state.characters.find((c) => c.id === action.characterId);
  if (
    !caster?.progression?.feats.includes('crusher') ||
    !state.combat.active ||
    action.resolution !== 'attack' ||
    !bludgeoningDealt ||
    !target.hp.current
  )
    return;
  if (action.critical) {
    state.combat.effects = state.combat.effects.filter(
      (e) =>
        !(
          e.actorId === target.id &&
          e.sourceId === caster.id &&
          e.tags.includes('crusher-critical')
        ),
    );
    if (
      state.combat.effects.length < 150 &&
      addCondition(
        state,
        target.id,
        'crusherExposed',
        'Crusher · advantage do początku następnej tury atakującego',
        caster.id,
        null,
        0,
        null,
        10,
        'start',
        ['crusher-critical'],
      )
    )
      combatLog(
        state,
        `${target.name}: krytyczny Crusher — advantage na kolejne ataki do początku następnej tury ${caster.name}.`,
        [caster.id, target.id],
      );
  }
  if (
    !action.crusherDirection ||
    action.crusherDirection === 'none' ||
    caster.turnUses.crusherMove === riderTurn(state)
  )
    return;
  const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
  const effectiveSize = (c: Character) =>
    Math.min(
      5,
      Math.max(
        0,
        sizes.indexOf(c.size) +
          (state.combat.effects.some((e) => e.actorId === c.id && e.condition === 'enlarged')
            ? 1
            : state.combat.effects.some((e) => e.actorId === c.id && e.condition === 'reduced')
              ? -1
              : 0),
      ),
    );
  if (effectiveSize(target) > effectiveSize(caster) + 1) {
    combatLog(state, `${target.name}: Crusher — cel jest za duży na przesunięcie.`, [
      caster.id,
      target.id,
    ]);
    return;
  }
  const token = state.scene.tokens.find((t) => t.id === target.id);
  if (!token) return;
  const vectors = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] } as const;
  const [dx, dy] = vectors[action.crusherDirection],
    grid = state.scene.grid.size;
  const to = { x: token.x + dx * grid, y: token.y + dy * grid },
    half = ((token.footprint ?? 1) * grid) / 2;
  const occupied = state.scene.tokens.some(
    (other) =>
      other.id !== token.id &&
      Math.abs(other.x - to.x) < ((other.footprint ?? 1) * grid) / 2 + half - 0.01 &&
      Math.abs(other.y - to.y) < ((other.footprint ?? 1) * grid) / 2 + half - 0.01,
  );
  if (
    occupied ||
    to.x < half ||
    to.x > state.scene.width - half ||
    to.y < half ||
    to.y > state.scene.height - half
  ) {
    combatLog(
      state,
      `${target.name}: Crusher — wybrane miejsce jest zajęte albo poza mapą. Limit przesunięcia pozostaje dostępny.`,
      [caster.id, target.id],
    );
    return;
  }
  caster.turnUses.crusherMove = riderTurn(state);
  caster.revision++;
  const from = { x: token.x, y: token.y };
  Object.assign(token, to, { revision: token.revision + 1 });
  applyMovementZones(state, target.id, from, to);
  combatLog(state, `${target.name}: Crusher — przesunięcie o 5 stóp, bez ataków okazyjnych.`, [
    caster.id,
    target.id,
  ]);
}
