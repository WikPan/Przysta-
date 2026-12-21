import { abilityScore } from '../shared/character-extras.js';
import { targetCount } from '../shared/combat.js';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { magicStoreSchema } from '../shared/magic-items.js';
import {
  spellSchema,
  spellAttack,
  spellDC,
  spellDice,
  spellCastingAbility,
  modifier,
} from '../shared/characters.js';
import { inventoryItemSchema, materialsFor } from '../shared/character-extras.js';
import type { Campaign, Identity } from '../shared/model.js';
import { RuleError } from './errors.js';
import { ownCharacter } from './character-actions.js';
import { combatLog } from './combat-rules.js';

export function storeSpell(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof magicStoreSchema>,
) {
  if (state.combat.active)
    throw new RuleError('Ładuj pierścień poza walką, z czasem na rzucenie zaklęcia.');
  const caster = ownCharacter(state, person, input.characterId);
  const wearer = ownCharacter(state, person, input.targetCharacterId ?? caster.id);
  const item = wearer.inventory.find(
    (i) => i.id === input.itemId && i.quantity > 0 && i.spellStoring,
  );
  if (!item?.spellStoring) throw new RuleError('Nie ma takiego pierścienia magazynującego czary.');
  const spell = caster.spells.find((s) => s.id === input.spellId);
  if (
    !spell ||
    !spell.prepared ||
    spell.level < 1 ||
    spell.level > 5 ||
    input.slotLevel < spell.level
  )
    throw new RuleError('Wybierz dostępny czar 1.–5. kręgu i odpowiedni slot.');
  if (
    caster.rage.active ||
    (caster.wildShape &&
      (caster.progression?.classes.find((cl) => cl.classId === 'druid')?.level ?? 0) < 18)
  )
    throw new RuleError('Ta postać nie może teraz rzucać czarów.');
  const used = item.spellStoring.spells.reduce((sum, s) => sum + s.slotLevel, 0);
  if (used + input.slotLevel > item.spellStoring.capacity)
    throw new RuleError(`Przedmiot mieści łącznie najwyżej ${item.spellStoring.capacity} kręgów.`);
  const source = input.slotSource === 'pact' ? caster.pactSlots : caster.slots[input.slotLevel - 1];
  if (
    !source?.remaining ||
    (input.slotSource === 'pact' && caster.pactSlots.level !== input.slotLevel)
  )
    throw new RuleError('Brak odpowiedniego slotu do załadowania pierścienia.');
  const materials = materialsFor(caster, spell, input.slotLevel);
  if (!materials.possible) throw new RuleError(`Brak składników: ${materials.missing.join('; ')}`);
  const snapshot = structuredClone(spell);
  snapshot.dice = spellDice(caster, spell, input.slotLevel);
  // Store the already-scaled dice and original ability bonus, avoiding the wearer's modifier.
  snapshot.targeting.baseTargets = targetCount(
    spell.targeting,
    spell.level,
    input.slotLevel,
    caster.level,
  );
  snapshot.targeting.extraTargetsPerSlot = 0;
  snapshot.targeting.scaleCantripTargets = false;
  snapshot.targeting.sizeFeet =
    spell.targeting.sizeFeet +
    Math.max(0, input.slotLevel - spell.level) * spell.targeting.extraSizePerSlot;
  snapshot.targeting.extraSizePerSlot = 0;
  snapshot.castingAbility = spellCastingAbility(caster, spell);
  snapshot.level = input.slotLevel;
  snapshot.addAbility = false;
  snapshot.upcastDice = 0;
  snapshot.scaleCantrip = false;
  snapshot.prepared = true;
  const parsedSnapshot = spellSchema.safeParse(snapshot);
  if (!parsedSnapshot.success)
    throw new RuleError('Parametry czaru wykraczają poza obsługiwany zakres pierścienia.');
  const entry = {
    id: randomUUID(),
    name: spell.name,
    spell: parsedSnapshot.data as unknown as Record<string, unknown>,
    slotLevel: input.slotLevel,
    saveDC: spellDC(caster, spell),
    attackBonus: spellAttack(caster, spell),
    abilityModifier: modifier(abilityScore(caster, spellCastingAbility(caster, spell))),
    casterName: caster.name,
    casterLevel: caster.level,
  };
  const checked = inventoryItemSchema.safeParse({
    ...item,
    spellStoring: { ...item.spellStoring, spells: [...item.spellStoring.spells, entry] },
  });
  if (!checked.success)
    throw new RuleError('Parametry rzucającego wykraczają poza obsługiwany zakres pierścienia.');
  Object.assign(item, checked.data);
  source.remaining--;
  for (const use of materials.uses)
    if (use.consumed) caster.inventory.find((i) => i.id === use.itemId)!.quantity -= use.quantity;
  caster.revision++;
  if (wearer !== caster) wearer.revision++;
  combatLog(
    state,
    `${caster.name}: zapisano ${spell.name} (${input.slotLevel}. krąg) w ${item.name}; zajęto ${used + input.slotLevel}/${item.spellStoring.capacity} kręgów.`,
    [caster.id, wearer.id],
  );
}
