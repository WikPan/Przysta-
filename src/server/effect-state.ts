import {syncMindRings} from './mind-rings.js';
import { featureSchema } from '../shared/character-extras.js';
import { damageTypes } from '../shared/progression-schema.js';
import { beastForms } from '../shared/beast-forms.js';
import type { Campaign } from '../shared/model.js';
import { hasEffect } from '../shared/effects.js';
export function syncPersistentZones(state: Campaign) {
  state.combat.zones = state.combat.zones.filter((zone) => {
    if (zone.spellId !== 'tiny-hut') return true;
    const caster = state.scene.tokens.find((t) => t.id === zone.actorId);
    return (
      !!caster &&
      Math.hypot(caster.x - zone.area.x, caster.y - zone.area.y) <=
        (zone.area.sizeFeet / 5) * state.scene.grid.size + 0.01
    );
  });
}
export function syncEffectState(state: Campaign) {
  syncPersistentZones(state);
  syncMindRings(state);
  for (const c of state.characters) {
    const resist = damageTypes.filter((t) =>
      state.combat.effects.some(
        (e) => e.actorId === c.id && e.condition === 'resistance' && e.tags.includes('resist-' + t),
      ),
    );
    const previous = c.features.find((f) => f.id === 'effect:potion-resistance');
    if ((previous?.damageResistances ?? []).join() !== resist.join()) {
      c.features = c.features.filter((f) => f !== previous);
      if (resist.length)
        c.features.push(
          featureSchema.parse({
            id: 'effect:potion-resistance',
            name: 'Odporność z mikstury',
            description: 'Do wygaśnięcia efektu',
            source: 'item',
            enabled: true,
            damageResistances: resist,
          }),
        );
      c.revision++;
    }
    const woreArmor =
      (!c.wildShape &&
        !c.wildShape &&
        !c.wildShape &&
        c.inventory.some((i) => i.equipped && i.quantity > 0 && i.armorProfile)) ||
      (c.armor.category && c.armor.category !== 'none');
    if (woreArmor)
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== c.id || e.condition !== 'mageArmor',
      );
    const previousFly = c.modifiers.some((m) => m.id === 'effect:fly');
    const flying = hasEffect(state.combat, c.id, 'flying');
    if (flying) c.flight.active = true;
    if (!flying && previousFly)
      c.flight.active = !!beastForms.find((f) => f.id === c.wildShape?.formId)?.fly;
    const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
    const token = state.scene.tokens.find((t) => t.id === c.id);
    let size = sizes.indexOf(token?.declaredSize ?? c.size);
    if (hasEffect(state.combat, c.id, 'enlarged')) size = Math.min(5, size + 1);
    else if (hasEffect(state.combat, c.id, 'reduced')) size = Math.max(0, size - 1);
    if (token) {
      token.footprint = [0.5, 1, 1, 2, 3, 4][size];
      token.visualScale = [0.5, 0.75, 1, 2, 3, 4][size];
      token.flying = c.flight.active || !!token.naturalFlight;
      if (!token.flying) token.altitude = undefined;
      token.portrait = c.portrait;
    }

    if (!hasEffect(state.combat, c.id, 'haste')) {
      const actor = state.combat.actors.find((a) => a.id === c.id);
      if (actor) actor.hasteAction = false;
    }
    const before = JSON.stringify(c.modifiers.filter((m) => m.id.startsWith('effect:')));
    c.modifiers = c.modifiers.filter((m) => !m.id.startsWith('effect:'));
    if (hasEffect(state.combat, c.id, 'haste'))
      c.modifiers.push({
        id: 'effect:haste',
        label: 'Haste',
        target: 'ac',
        value: 2,
        enabled: true,
        note: 'Koncentracja · +2 KP',
      });
    for (const [condition, id, label] of [
      ['mageArmor', 'mage-armor', 'Mage Armor · 8 godzin'],
      ['flying', 'fly', 'Fly · lot 60 stóp'],
    ] as const)
      if (hasEffect(state.combat, c.id, condition))
        c.modifiers.push({
          id: `effect:${id}`,
          label,
          target: 'ac',
          value: 0,
          enabled: true,
          note: label,
        });
    if (before !== JSON.stringify(c.modifiers.filter((m) => m.id.startsWith('effect:'))))
      c.revision++;
  }
}
