import type { InventoryItem } from './character-extras.js';
import type { Weapon } from './characters.js';
import { damageKey } from './progression-schema.js';
import { itemPowers, itemSpell, layHands } from './magic-items.js';
import { schoolKey } from './spell-schools.js';

export function bladeTags(w: Weapon) {
  const id = w.baseType ?? w.id;
  const group = (list: string) => list.split(' ').includes(id);
  return [
    ...new Set([
      'weapon',
      id,
      w.ranged || id === 'dart' ? 'ranged' : 'melee',
      w.heavy || group('greatclub shortbow light-crossbow') ? 'two-handed' : 'one-handed',
      ...(w.heavy ? ['heavy'] : []),
      ...(w.magical ? ['magical'] : []),
      ...(w.ability === 'finesse' ? ['finesse'] : []),
      ...(group('club dagger handaxe light-hammer sickle scimitar shortsword hand-crossbow')
        ? ['light']
        : []),
      ...(group('battleaxe longsword quarterstaff spear trident warhammer') ? ['versatile'] : []),
      ...(group('dagger handaxe javelin light-hammer spear trident dart') ? ['thrown'] : []),
      ...(group('glaive halberd lance pike whip') ? ['reach'] : []),
      ...(w.ammunition ? ['ammunition', w.ammunition] : []),
      ...(id.includes('crossbow') ? ['loading'] : []),
      damageKey(w.damage.type),
      ...(w.extraDamage ? [damageKey(w.extraDamage.type)] : []),
      ...(w.additionalDamage ?? []).map((d) => damageKey(d.type)),
      ...(w.attackBonus > 0 ? ['enhancement-' + w.attackBonus] : []),
    ]),
  ];
}
export function blockTags(i: InventoryItem, w?: Weapon) {
  const tags = new Set([i.category ?? 'gear', ...(w ? bladeTags(w) : []), ...(i.tags ?? [])]);
  if (
    i.features.length ||
    i.impact ||
    i.magicItemId ||
    tags.has('magic') ||
    i.grantedSpell ||
    i.consumable ||
    i.ammo?.magical
  )
    tags.add('magical');
  for (const f of i.ward?.flags ?? []) tags.add('ward-' + f);
  if (i.reservoir) tags.add('water-container');
  if (i.travel) {
    for (const f of i.travel.flags) tags.add('travel-' + f);
    for (const k of ['fly', 'swim', 'climb', 'descent', 'cold', 'rope', 'walk'] as const)
      if (i.travel[k]) tags.add('travel-' + k);
  }
  for (const r of i.arsenal?.rules ?? []) {
    tags.add('strike-' + r.kind);
    tags.add('trigger-' + r.trigger);
    if (r.returns) tags.add('returning');
    if (r.targets)
      for (const t of r.targets.split(','))
        if (t.trim().length < 40) tags.add('against-' + t.trim());
  }
  if (i.tier) tags.add('tier-' + i.tier.replace(' ', '-'));
  if (i.curse) {
    tags.add('cursed');
    tags.add('curse-' + i.curse.target);
    tags.add('magical');
  }
  for (const k of ['transformation', 'calling'] as const) {
    const power = i[k];
    if (power) {
      tags.add(k);
      const b = power.bond;
      if (b) {
        tags.add('bond-' + b.control);
        if (b.group.length) tags.add('bond-random');
        if (b.dice || b.count > 1) tags.add('bond-group');
        if (b.days) tags.add('bond-cooldown');
      }
      tags.add('form-' + power.form);
      tags.add('recharge-' + power.recharge);
      tags.add('magical');
    }
  }
  if (i.impact) {
    tags.add('on-hit');
    tags.add('inflict-' + i.impact.condition);
    if (i.impact.ability !== 'none') tags.add('save-' + i.impact.ability);
  }
  for (const f of i.features.filter((f) => f.enabled)) {
    if (f.exceptRace) tags.add('except-' + f.exceptRace);
    if (f.absorption) tags.add('absorption');
    if (f.burst) tags.add('charge-burst');
    if (f.light) tags.add('emits-light');
    if (f.maximizeObjects) tags.add('maximize-objects');
    if (f.regrowth) tags.add('regrowth');
    if (f.regeneration) tags.add('regeneration');
    if (f.darkvision) tags.add('darkvision');
    if (f.language) tags.add('language-' + f.language.toLowerCase().replaceAll(' ', '-'));
    if (f.dawnAppearance) tags.add('appearance-dawn');
    for (const d of f.saveAdvantageDamageTypes ?? []) tags.add('save-advantage-' + d);
    if (f.magicMissileImmunity) tags.add('immune-magic-missile');
    if (f.stabilizeDying) tags.add('stabilize-dying');
    if (f.doubleHitDieHealing) tags.add('double-hit-die-healing');
    if (f.criticalProtection) tags.add('critical-protection');
    if (f.freeAction) tags.add('free-action');
    if (f.mindShielding) tags.add('mind-shielding');
    if (f.magicResistance) tags.add('magic-resistance');
    for (const d of f.damageImmunities ?? []) tags.add('immune-' + d);
    for (const d of f.damageVulnerabilities ?? []) tags.add('vulnerable-' + d);
    for (const d of f.immuneConditions) tags.add('immune-' + d);
  }
  const enchant = i.bonuses.find((b) => b.enabled && b.id === 'armor-enchantment');
  if (enchant) {
    tags.add('enhancement-' + enchant.value);
    tags.add('magical');
  }
  if (i.reflectPercent) tags.add('reflection');
  if (i.requiresAttunement) tags.add('attunement');
  if (i.armorProfile) tags.add('armor-' + i.armorProfile.category);
  if (i.id === 'shield') tags.add('shield');
  for (const b of i.bonuses)
    if (b.enabled) {
      tags.add('bonus-' + b.target);
      for (const t of b.requiresTags ?? []) if (t.length <= 55) tags.add('when-' + t);
    }
  for (const f of i.features)
    if (f.enabled) for (const d of f.damageResistances ?? []) tags.add('resist-' + d);
  if (i.consumable) {
    tags.add('consumable');
    tags.add('single-use');
    tags.add(i.consumable.kind);
    if (i.consumable.kind === 'mix' && i.consumable.mix) {
      tags.add('dose-' + i.consumable.mix.mode);
      for (const p of i.consumable.mix.parts) tags.add('dose-' + p.kind);
    }
    if (i.consumable.kind === 'resistance')
      tags.add('resist-' + (i.consumable.resistance ?? 'fire'));
    tags.add('cost-' + i.consumable.cost);
  }
  if (i.ammo) {
    tags.add(i.ammo.kind);
    if (i.ammo.damageType) tags.add(i.ammo.damageType);
    if (i.ammo.attackBonus) tags.add('enhancement-' + i.ammo.attackBonus);
    tags.add('single-use');
    if (i.ammo.extraDamage) tags.add(damageKey(i.ammo.extraDamage.type));
  }
  if (i.componentKey) tags.add(i.componentKey);
  if (i.hitRules?.length) tags.add('on-hit');
  if (i.hitRules?.some((r) => r.enabled && r.natural20)) tags.add('natural-20');
  if (i.hitRules?.some((r) => r.enabled && r.severAt)) tags.add('sever');
  if (i.extraPowers?.some((p) => !p.pool)) tags.add('shared-pool');
  for (const p of itemPowers(i)) {
    const s = itemSpell(p, p.grantedSpell);
    if (!s) continue;
    tags.add('active');
    if (p.forge?.scroll) tags.add('scroll');
    if (p.chargeCasting?.baseCost === 0) tags.add('at-will');
    if (p.charges?.risk) tags.add('overdraw');
    if (p.charges) tags.add('recharge-' + (p.forge?.onKill ? 'kill' : p.charges.recharge));
    if (s.id === layHands) {
      tags.add('healing');
      tags.add(layHands);
      continue;
    }
    tags.add('spell-' + s.id);
    tags.add('school-' + schoolKey(s.school));
    if (s.kind === 'healing') tags.add('healing');
    if (s.dice.count && ['attack', 'save'].includes(s.kind)) tags.add(damageKey(s.dice.type));
  }
  return [...tags];
}
