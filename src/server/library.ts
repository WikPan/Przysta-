import { lineageSchema } from '../shared/progression-schema.js';
import { classes, races } from '../shared/rule-packs.js';
import { abilityScore } from '../shared/character-extras.js';
import { randomUUID, randomInt } from 'node:crypto';
import { z } from 'zod';
import { compendiumEntrySchema, fogSchema, fogCell } from '../shared/encounter-schema.js';
import { blankCharacter, spellSchema, weaponSchema } from '../shared/characters.js';
import { inventoryItemSchema } from '../shared/character-extras.js';
import { gridSchema, snapPosition, type Campaign, type Identity } from '../shared/model.js';
import { ownCharacter } from './character-actions.js';
import { RuleError } from './errors.js';
import { creatureTemplateSchema } from '../shared/creature-template.js';
export { creatureTemplateSchema };
export const libraryCommandSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum(['save', 'apply', 'spawn']),
  entry: compendiumEntrySchema.optional(),
  id: z.string().max(80).default(''),
  characterId: z.string().max(80).default(''),
  point: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
});
export function libraryCommand(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof libraryCommandSchema>,
) {
  if (input.kind === 'save') {
    if (!input.entry) throw new RuleError('Brak wpisu kompendium.');
    const value = compendiumEntrySchema.parse({ ...input.entry, ownerId: person.id }),
      old = state.compendium.find((e) => e.id === value.id);
    if (old && old.ownerId !== person.id) throw new RuleError('Możesz zmieniać własne wpisy.');
    if (!old && state.compendium.length >= 1000) throw new RuleError('Limit 1000 wpisów kampanii.');
    if (value.kind === 'races' || value.kind === 'classes') {
      const d = lineageSchema.parse(value.data),
        base = classes.find((cl) => cl.id === d.base);
      if (
        (value.kind === 'races') !== (d.type === 'race') ||
        (d.type === 'race' ? d.base !== 'custom' && !races.some((r) => r.id === d.base) : !base) ||
        (d.type === 'subclass' &&
          d.branch !== 'custom' &&
          !base?.subclasses.some((sub) => sub.id === d.branch))
      )
        throw new RuleError('Niezgodny wzorzec postaci.');
      value.data = d;
      value.name = d.name;
      value.tags = d.tags;
    }
    if (value.kind === 'spell') value.data = spellSchema.parse(value.data);
    if (value.kind === 'item') {
      const extra = value.data;
      value.data = {
        ...inventoryItemSchema.parse(extra),
        ...(extra.weapon ? { weapon: weaponSchema.parse(extra.weapon) } : {}),
        ...(extra.armor
          ? {
              armor: z
                .object({
                  base: z.number().min(0).max(30),
                  addDex: z.boolean(),
                  dexCap: z.number().nullable(),
                  category: z.enum(['light', 'medium', 'heavy']),
                })
                .parse(extra.armor),
            }
          : {}),
      };
    }
    if (value.kind === 'creature') value.data = creatureTemplateSchema.parse(value.data);
    if (value.kind === 'map' && person.role !== 'dm') throw new RuleError('Mapy dodaje DM.');
    state.compendium = [...state.compendium.filter((e) => e.id !== value.id), value];
    return value.id;
  }
  const entry = input.entry
    ? compendiumEntrySchema.parse({ ...input.entry, ownerId: person.id })
    : state.compendium.find((e) => e.id === input.id && (e.ownerId === person.id || e.shared));
  if (!entry) throw new RuleError('Brak dostępu do wpisu.');
  if (entry.kind === 'classes' || entry.kind === 'races')
    throw new RuleError('Wybierz ten wpis w kreatorze postaci.');
  if (entry.kind === 'creature') {
    if (person.role !== 'dm') throw new RuleError('Przeciwników wystawia DM.');
    const t = creatureTemplateSchema.parse(entry.data);
    const escaped = t.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      pattern = new RegExp(`^${escaped} (\\d+)$`);
    const sequence =
      1 + Math.max(0, ...state.scene.tokens.map((t) => Number(t.name.match(pattern)?.[1] ?? 0)));
    const c = blankCharacter(randomUUID(), person.id, `${t.name} ${sequence}`);
    if (state.characters.length >= 50) throw new RuleError('Limit 50 jednostek.');
    c.className = 'Przeciwnik';
    c.hp = { current: t.hp, max: t.hp, temp: 0 };
    c.abilities = t.abilities;
    c.speed = t.speed;
    c.armor = { base: t.ac, addDex: false, dexCap: null, shield: 0, bonus: 0, label: 'Statblock' };
    c.weapons = t.weapons;
    c.notes = t.description;
    c.pinned = c.weapons.map((w) => `weapon:${w.id}`);
    c.features = [
      {
        id: 'creature-resistances',
        name: 'Odporności jednostki',
        description: 'Z szablonu potwora',
        enabled: true,
        source: 'custom',
        immuneConditions: [],
        advantageConditions: [],
        immuneTags: [],
        damageResistances: t.resistances as never[],
        nonmagicalResistances: t.nonmagicalResistances as never[],
      },
    ];
    state.characters.push(c);
    state.scene.tokens.push({
      id: c.id,
      name: c.name,
      subtitle: 'Przeciwnik',
      initials: c.name.slice(0, 2),
      kind: 'creature',
      color: '#bb847d',
      ownerId: person.id,
      ...snapPosition(
        input.point ?? { x: state.scene.grid.size * 6.5, y: state.scene.grid.size * 4.5 },
        state.scene,
      ),
      revision: 0,
      visible: true,
    });
    if (state.combat.active) {
      state.combat.actors.push({
        id: c.id,
        initiative: Math.floor((abilityScore(c, 'dex') - 10) / 2) + randomInt(1, 21),
        action: true,
        bonus: true,
        reaction: true,
        attacks: c.attacksPerAction,
        attackAction: false,
        moved: 0,
        turnStart: null,
        bonusSpell: false,
        incompatibleSpell: false,
      });
      state.combat.actors.sort((a, b) => b.initiative - a.initiative);
      state.combat.revision++;
    }
    return c.id;
  }
  if (entry.kind === 'map') {
    if (person.role !== 'dm') throw new RuleError('Scenę zmienia DM.');
    const map = z
      .object({
        mapUrl: z.string().regex(/^\/assets\/maps\/[a-f0-9]+\.png$/),
        grid: gridSchema.optional(),
        width: z.number().int().min(256).max(8192),
        height: z.number().int().min(256).max(8192),
      })
      .parse(entry.data);
    if (state.combat.active) throw new RuleError('Zakończ walkę przed zmianą mapy.');
    Object.assign(state.scene, map, {
      grid: map.grid ?? state.scene.grid,
      name: entry.name,
      drawings: [],
      fog: { enabled: false, revealed: [] },
    });
    for (const t of state.scene.tokens)
      Object.assign(t, snapPosition(t, state.scene), { revision: t.revision + 1 });
    return;
  }
  const c = ownCharacter(state, person, input.characterId);
  if (entry.kind === 'spell') {
    const spell = spellSchema.parse(entry.data);
    if (c.spells.some((s) => s.id === spell.id))
      throw new RuleError('Ta karta ma już to zaklęcie. Utwórz wariant, aby dodać inną wersję.');
    if (c.spells.length >= 350) throw new RuleError('Limit 350 zaklęć.');
    c.spells.push(spell);
  } else if (entry.kind === 'item') {
    if (c.inventory.length >= 150) throw new RuleError('Limit 150 stosów wyposażenia.');
    const id = randomUUID(),
      item = inventoryItemSchema.parse({
        ...entry.data,
        id,
        armorProfile: entry.data.armor ?? entry.data.armorProfile,
        location: entry.data.category === 'component' ? 'components' : entry.data.location,
      });
    c.inventory.push(item);
    if (entry.data.weapon) {
      if (c.weapons.length >= 20) throw new RuleError('Limit 20 broni.');
      c.weapons.push(
        weaponSchema.parse({ ...(entry.data.weapon as object), id, equipped: item.equipped }),
      );
    }
  }
  c.revision++;
  return c.id;
}
export const fogCommandSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum(['cover', 'clear', 'paint']),
  reveal: z.boolean().default(true),
  x: z.number().finite().default(0),
  y: z.number().finite().default(0),
  radius: z.number().int().min(0).max(10).default(1),
});
export function fogCommand(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof fogCommandSchema>,
) {
  if (person.role !== 'dm') throw new RuleError('Mgłą wojny zarządza DM.');
  if (input.kind === 'clear') {
    state.scene.fog = fogSchema.parse({ enabled: false });
    return;
  }
  if (input.kind === 'cover') {
    state.scene.fog = fogSchema.parse({ enabled: true });
    return;
  }
  const fog = state.scene.fog ?? fogSchema.parse({ enabled: true }),
    [x, y] = fogCell(input, state.scene.grid).split(',').map(Number),
    cells = new Set(fog.revealed);
  for (let a = -input.radius; a <= input.radius; a++)
    for (let b = -input.radius; b <= input.radius; b++) {
      const key = `${x + a},${y + b}`;
      if (input.reveal) cells.add(key);
      else cells.delete(key);
    }
  if (cells.size > 50000) throw new RuleError('Odkryto zbyt wiele kratek. Użyj Odkryj całą mapę.');
  state.scene.fog = { enabled: true, revealed: [...cells] };
}
