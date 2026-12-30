import { spread } from './creature-actions.js';
import { airGear } from '../shared/travel-rules.js';
import { areaContains, feetDistance } from '../shared/combat.js';
import { revertShape } from './wild-shape.js';
import { syncMindRings } from './mind-rings.js';
import { featureSchema } from '../shared/character-extras.js';
import { damageTypes } from '../shared/progression-schema.js';
import { wildForms } from '../shared/beast-forms.js';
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
  spread(state);
  syncMindRings(state);
  for (const c of state.characters) {
    if (!c.weapons.some((w) => w.equipped && w.id === c.domainTargets.sacredWeapon))
      state.combat.effects = state.combat.effects.filter(
        (e) => e.actorId !== c.id || !e.tags.includes('domain-sacredWeapon'),
      );
    if (
      c.wildShape?.itemSource?.startsWith('poly:') &&
      !state.combat.effects.some(
        (e) => e.actorId === c.id && 'poly:' + e.concentrationId === c.wildShape?.itemSource,
      )
    )
      revertShape(c, state);
    const resist = damageTypes.filter((t) =>
      state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('resist-' + t)),
    );
    const previous = c.features.find((f) => f.id === 'effect:potion-resistance');
    if ((previous?.damageResistances ?? []).join() !== resist.join()) {
      c.features = c.features.filter((f) => f !== previous);
      if (resist.length)
        c.features.push(
          featureSchema.parse({
            id: 'effect:potion-resistance',
            name: 'Odporność tymczasowa',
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
    if (
      c.creatureType === 'object' &&
      state.combat.effects.some(
        (e) => e.actorId === c.id && e.tags.includes('power-arcane-lock'),
      ) &&
      !state.combat.effects.some(
        (e) =>
          e.actorId === c.id &&
          (e.tags.includes('power-knock') || e.tags.includes('opened-by-caster')),
      )
    )
      c.objectOpen = false;
    for (const i of c.inventory)
      if (
        i.ward?.flags.includes('animate') &&
        i.protection?.rounds &&
        (!c.hp.current ||
          state.combat.effects.some(
            (e) =>
              e.actorId === c.id &&
              ['incapacitated', 'stunned', 'unconscious', 'petrified', 'paralyzed'].includes(
                e.condition,
              ),
          ))
      ) {
        i.protection.rounds = 0;
        i.equipped = false;
        c.revision++;
      }
    const previousFly = c.modifiers.some(
      (m) =>
        m.id === 'effect:gas' ||
        m.id === 'effect:ethereal' ||
        m.id === 'effect:fly' ||
        m.id === 'effect:wind-walk',
    );
    const flying =
      !!airGear(c) ||
      hasEffect(state.combat, c.id, 'flying') ||
      state.combat.effects.some(
        (e) =>
          e.actorId === c.id &&
          (e.tags.includes('power-wind-walk') ||
            e.dose?.kind === 'gas' ||
            e.dose?.kind === 'ethereal'),
      );
    if (flying) c.flight.active = true;
    if (!flying && previousFly)
      c.flight.active = !!wildForms.find((f) => f.id === c.wildShape?.formId)?.fly;
    const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
    const token = state.scene.tokens.find((t) => t.id === c.id);
    let size = sizes.indexOf(token?.declaredSize ?? c.size);
    if (hasEffect(state.combat, c.id, 'enlarged')) size = Math.min(5, size + 1);
    else if (hasEffect(state.combat, c.id, 'reduced')) size = Math.max(0, size - 1);
    if (token) {
      token.footprint = [0.5, 1, 1, 2, 3, 4][size];
      token.visualScale = [0.5, 0.75, 1, 2, 3, 4][size];
      token.flying = !!c.terrain?.descending || c.flight.active || !!token.naturalFlight;
      if (!token.flying) token.altitude = undefined;
      token.portrait = c.portrait;
    }

    if (!hasEffect(state.combat, c.id, 'haste')) {
      const actor = state.combat.actors.find((a) => a.id === c.id);
      if (actor) actor.hasteAction = false;
    }
    const before = JSON.stringify(c.modifiers.filter((m) => m.id.startsWith('effect:')));
    c.modifiers = c.modifiers.filter((m) => !m.id.startsWith('effect:'));
    if (state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('alter-water')))
      c.modifiers.push({
        id: 'effect:alterSwim',
        label: 'Alter Self',
        enabled: true,
        note: 'Skrzela',
        target: 'ac',
        value: 0,
      });
    for (const [tag, name] of [
      ['stone', 'stoneskin'],
      ['mist', 'gas'],
      ['nightSight', 'nightSight'],
    ])
      if (state.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('domain-' + tag)))
        c.modifiers.push({
          id: 'effect:' + name,
          label: 'Ki',
          enabled: true,
          note: tag,
          target: 'ac',
          value: 0,
        });
    const doses = state.combat.effects.filter((e) => e.actorId === c.id && e.dose);
    if (
      c.hp.tempSource &&
      !state.combat.effects.some(
        (e) =>
          e.actorId === c.id &&
          e.id === c.hp.tempSource &&
          (e.dose ||
            e.tags.includes('spell-temp') ||
            e.tags.some((t) => t.startsWith('hero-temp-'))),
      )
    ) {
      c.hp.temp = 0;
      delete c.hp.tempSource;
      c.revision++;
    }
    c.features = c.features.filter((f) => f.id !== 'effect:freedom');
    const buffs = state.combat.effects.filter((e) => e.actorId === c.id).flatMap((e) => e.tags);
    const best = (prefix: string) =>
      Math.max(
        0,
        ...buffs
          .filter((k) => k.startsWith(prefix))
          .map((k) => Number(k.slice(prefix.length)) || 0),
      );
    const vision = Math.min(300, best('vision-')),
      armor = Math.min(10, best('armor-')),
      mind = buffs.includes('mind-guard'),
      hero = buffs.some((t) => t.startsWith('hero-temp-'));
    c.features = c.features.filter((f) => f.id !== 'effect:protection');
    const hush =
      token &&
      state.combat.concentrations.some(
        (k) =>
          k.area &&
          k.tags?.includes('silence-zone') &&
          areaContains(k.area, token, state.scene.grid.size),
      );
    const pace = Math.min(30, best('pace-'));
    if (pace)
      c.modifiers.push({
        id: 'effect:pace',
        label: 'Szybkość',
        target: 'speed',
        value: pace,
        note: 'Zaklęcie',
        enabled: true,
      });
    for (const lamp of new Set(buffs.filter((t) => /^lamp-\d{1,3}-\d{1,3}$/.test(t))))
      c.modifiers.push({
        id: 'effect:' + lamp,
        label: 'Światło',
        target: 'ac',
        value: 0,
        note: 'Zaklęcie',
        enabled: true,
      });
    if (vision || mind || hero || hush || buffs.includes('poison-guard'))
      c.features.push(
        featureSchema.parse({
          name: 'Ochrona magiczna',
          id: 'effect:protection',
          enabled: true,
          source: 'item',
          description: 'Do wygaśnięcia zaklęcia',
          darkvision: vision ? { mode: 'minimum', feet: vision } : undefined,
          saveAdvantageDamageTypes: buffs.includes('poison-guard') ? ['poison'] : [],
          advantageConditions: buffs.includes('poison-guard') ? ['poisoned'] : [],
          damageImmunities: [...(mind ? ['psychic'] : []), ...(hush ? ['thunder'] : [])],
          immuneConditions: [...(mind ? ['charmed'] : []), ...(hero ? ['frightened'] : [])],
        }),
      );
    if (armor)
      c.modifiers.push({
        id: 'effect:spellArmor',
        label: 'Ochrona magiczna',
        enabled: true,
        target: 'ac',
        value: armor,
        note: 'Premia do KP',
      });
    if (buffs.includes('free-movement') || doses.some((e) => e.dose?.kind === 'freedom'))
      c.features.push(
        featureSchema.parse({
          name: 'Swoboda ruchu',
          id: 'effect:freedom',
          description: 'Olej',
          enabled: true,
          source: 'item',
          freeAction: true,
        }),
      );
    for (const e of doses) {
      const p = e.dose!;
      if (!['score', 'climb', 'water', 'gas', 'ethereal'].includes(p.kind)) continue;
      const id = 'effect:' + p.kind + (p.kind === 'score' ? e.id : '');
      if (!c.modifiers.some((m) => m.id === id))
        c.modifiers.push({
          id,
          label: e.label.slice(0, 80),
          enabled: true,
          note: e.label,
          target:
            p.kind === 'score'
              ? 'scoreFloor:' + p.ability
              : p.kind === 'climb'
                ? 'skillEdge:athletics'
                : 'ac',
          value: p.kind === 'score' ? p.value : 0,
        });
    }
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
    for (const tag of [
      'water',
      'nimbus',
      'light-spell',
      'barkskin',
      'stoneskin',
      'pass-without-trace',
      'branded',
      'wind-walk',
      'speak-with-plants',
      'speak-with-animals',
      'comprehend-languages',
    ]) {
      if (
        !state.combat.effects.some((e) => {
          if (e.actorId !== c.id || (!e.tags.includes(tag) && !e.tags.includes('power-' + tag)))
            return false;
          if (tag !== 'pass-without-trace') return true;
          const a = state.scene.tokens.find((t) => t.id === c.id),
            b = state.scene.tokens.find((t) => t.id === e.sourceId);
          return !!a && !!b && feetDistance(a, b, state.scene.grid.size) <= 30.01;
        })
      )
        continue;
      const stealth = tag === 'pass-without-trace';
      c.modifiers.push({
        id: 'effect:' + tag,
        label: tag,
        target: stealth ? 'skill:stealth' : 'ac',
        value: stealth ? 10 : 0,
        enabled: true,
        note: tag,
      });
    }
    if (before !== JSON.stringify(c.modifiers.filter((m) => m.id.startsWith('effect:'))))
      c.revision++;
  }
}
