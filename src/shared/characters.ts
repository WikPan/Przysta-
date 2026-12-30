import { domainPower } from './domain-powers.js';
import { landscape } from './travel.js';
import { abilityScore } from './character-extras.js';
import { spellTags } from './spell-tags.js';
import { z } from 'zod';
import {
  stepsSchema,
  relationSchema,
  conditionIds,
  defaultTargeting,
  targetingSchema,
} from './combat.js';
import { characterRulesSchema, classIds } from './progression-schema.js';
import { familiarSchema } from './encounter-schema.js';
import {
  activeBenefitItems,
  bonusTotal,
  hasShield,
  weaponProficient,
  weaponTags,
  featureLibrary,
  featureSchema,
  inventoryItemSchema,
  materialSchema,
  namedBonusSchema,
} from './character-extras.js';

export const abilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof abilities)[number];
export const abilityNames: Record<Ability, string> = {
  str: 'Siła',
  dex: 'Zręczność',
  con: 'Kondycja',
  int: 'Inteligencja',
  wis: 'Mądrość',
  cha: 'Charyzma',
};
export const skills = {
  acrobatics: ['Akrobatyka', 'dex'],
  animalHandling: ['Opieka nad zwierzętami', 'wis'],
  arcana: ['Wiedza tajemna', 'int'],
  athletics: ['Atletyka', 'str'],
  deception: ['Oszustwo', 'cha'],
  history: ['Historia', 'int'],
  insight: ['Intuicja', 'wis'],
  intimidation: ['Zastraszanie', 'cha'],
  investigation: ['Śledztwo', 'int'],
  medicine: ['Medycyna', 'wis'],
  nature: ['Natura', 'int'],
  perception: ['Percepcja', 'wis'],
  performance: ['Występy', 'cha'],
  persuasion: ['Perswazja', 'cha'],
  religion: ['Religia', 'int'],
  sleightOfHand: ['Zwinne dłonie', 'dex'],
  stealth: ['Skradanie', 'dex'],
  survival: ['Przetrwanie', 'wis'],
} as const;
export type Skill = keyof typeof skills;
const bounded = z.number().int().min(-30).max(30);
import { diceSpecSchema, weaponSchema } from './creature-template.js';
export { diceSpecSchema, weaponSchema };
export const spellSchema = z.object({
  steps: stepsSchema.optional(),
  relation: relationSchema.optional(),
  forgeLayout: z
    .record(
      z.string().regex(/^(root|aim|cast|ground|time|state|dice|school|type|fx\d{1,3})$/),
      z.object({ x: z.number().min(0).max(20000), y: z.number().min(0).max(20000) }),
    )
    .optional(),
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(60),
  level: z.number().int().min(0).max(9),
  school: z.string().max(40),
  castingTime: z.string().max(60),
  range: z.string().max(60),
  components: z.string().max(120),
  description: z.string().max(20000),
  tags: z
    .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
    .max(30)
    .optional(),
  canonicalId: z.string().max(80).optional(),
  automation: z.enum(['automatic', 'manual']).optional(),
  duration: z.string().max(80),
  concentration: z.boolean(),
  prepared: z.boolean(),
  kind: z.enum(['attack', 'save', 'healing', 'utility', 'pool']),
  saveAbility: z.enum(abilities),
  dice: diceSpecSchema.extend({ bonus: z.number().int().min(-30).max(100) }),
  moveZoneFeet: z.number().int().min(0).max(500).optional(),
  driftFeet: z.number().int().min(0).max(100).optional(),
  alternativeCondition: z.enum(conditionIds).optional(),
  flatPerSlot: z.number().int().min(0).max(30).optional(),
  addAbility: z.boolean(),
  castingClass: z.enum(classIds).optional(),
  castingAbility: z.enum(abilities).optional(),
  upcastDice: z.number().int().min(0).max(10),
  scaleCantrip: z.boolean(),
  cost: z.enum(['action', 'bonus', 'reaction', 'free']).default('action'),
  targeting: targetingSchema.default(defaultTargeting),
  condition: z.enum(conditionIds).nullable().default(null),
  saveHalf: z.boolean().default(false),
  durationRounds: z.number().int().min(0).max(14400).default(0),
  repeatSave: z.boolean().default(false),
  ritual: z.boolean().default(false),
  materials: z
    .array(materialSchema)
    .max(8)
    .refine(
      (items) => new Set(items.map((i) => i.key.trim().toLowerCase())).size === items.length,
      'Każdy składnik powinien mieć osobny klucz.',
    )
    .default([]),
  effectTags: z
    .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
    .max(10)
    .default([]),
  twinnable: z.boolean().optional(),
  separateAttacks: z.boolean().optional(),
});
export const characterSchema = z
  .object({
    ...characterRulesSchema,
    personalLink: z
      .object({
        profileId: z.string().uuid(),
        sourceId: z.string().max(80),
        sourceRevision: z.number().int().nonnegative(),
      })
      .optional(),
    lifeState: z.enum(['alive', 'unconscious', 'dead']).optional(),
    familiar: familiarSchema.nullable().optional(),
    background: z.string().max(80).optional(),
    wildShape: z
      .object({
        itemSource: z.string().optional(),
        formId: z.string(),
        name: z.string(),
        hp: z.number().min(0),
        maxHP: z.number().min(1),
        remainingMinutes: z.number().min(0),
        original: z.object({
          creatureType: z
            .enum([
              'giant',
              'plant',
              'aberration',
              'object',
              'humanoid',
              'undead',
              'construct',
              'beast',
              'fey',
              'fiend',
              'celestial',
              'dragon',
              'elemental',
              'other',
            ])
            .optional(),
          abilities: z.object({
            str: z.number(),
            dex: z.number(),
            con: z.number(),
            int: z.number(),
            wis: z.number(),
            cha: z.number(),
          }),
          armor: z.object({
            base: z.number(),
            addDex: z.boolean(),
            dexCap: z.number().nullable(),
            shield: z.number(),
            bonus: z.number(),
            category: z.enum(['none', 'light', 'medium', 'heavy']).optional(),
            label: z.string(),
          }),
          weapons: z.array(weaponSchema),
          speed: z.number(),
          size: z.enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']),
          attacksPerAction: z.number(),
          flight: z.object({ active: z.boolean(), expiresRound: z.number().nullable() }),
        }),
      })
      .nullable()
      .default(null),
    terrain: landscape.optional(),
    jumpMode: z.object({ standing: z.boolean() }).nullable().default(null),
    arcana: z
      .object({
        surge: z.array(z.number().int().min(1).max(100)).max(2).optional(),
        resist: z.string().optional(),
        resistLocked: z.boolean().optional(),
        escape: z.string().optional(),
        hell: z.string().optional(),
        wish: z.number().int().min(0).max(4).optional(),
        vessel: z.string().optional(),
        minutes: z.number().optional(),
        ward: z.number().int().nonnegative().nullable().default(null),
        channels: z.number().int().nonnegative().default(0),
        eye: z.enum(['dark', 'ether', 'read', 'see']).optional(),
        stone: z
          .enum(['dark', 'speed', 'con', 'acid', 'cold', 'fire', 'lightning', 'thunder'])
          .optional(),
        change: z.boolean().default(false),
        gazed: z.array(z.string()).default([]),
        immuneCharm: z.array(z.string()).default([]),
        resisted: z.array(z.string()).default([]),
      })
      .default({
        ward: null,
        channels: 0,
        change: false,
        gazed: [],
        immuneCharm: [],
        resisted: [],
      }),
    domainTargets: z.record(z.string().regex(/^[a-zA-Z]+$/), z.string().max(80)).default({}),
    autoTraits: z
      .record(
        z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
        z.enum(['on', 'off', 'cold', 'fire', 'lightning', 'thunder']),
      )
      .default({}),
    recoveryPenalty: z.number().int().min(0).max(4).optional(),
    turnUses: z.record(z.string(), z.string()).default({}),
    money: z.object({ gp: z.number().min(0).max(10000000) }).default({ gp: 0 }),
    deathSaves: z
      .object({
        successes: z.number().int().min(0).max(3),
        failures: z.number().int().min(0).max(3),
        stable: z.boolean(),
        lastTurn: z.string(),
      })
      .default({ successes: 0, failures: 0, stable: false, lastTurn: '' }),
    commanded: z.object({ owner: z.string(), caster: z.string(), minutes: z.number() }).optional(),
    pendingRise: z
      .object({ casterId: z.string(), form: z.enum(['zombie', 'skeleton']) })
      .optional(),
    remains: z.enum(['dust', 'raised']).optional(),
    undeadControl: z
      .object({
        casterId: z.string(),
        permanent: z.boolean().optional(),
        remainingMinutes: z.number().min(0).max(1440),
        controlled: z.boolean(),
      })
      .nullable()
      .default(null),
    surname: z.string().max(60).default(''),
    portrait: z
      .string()
      .max(350000)
      .regex(/^(|\/assets\/portraits\/[a-f0-9]+\.png|data:image\/png;base64,[A-Za-z0-9+/=]+)$/)
      .default(''),
    size: z.enum(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan']).default('medium'),
    id: z.string().min(1).max(80),
    ownerId: z.string().max(80),
    revision: z.number().int().nonnegative(),
    name: z.string().trim().min(1).max(60),
    className: z.string().max(60),
    subclass: z.string().max(60),
    alignment: z.enum(['good', 'neutral', 'evil']).optional(),
    ancestry: z.string().max(60),
    injuries: z
      .array(
        z.object({
          id: z.string().uuid(),
          part: z.string().trim().min(1).max(60),
          source: z.string().max(512).optional(),
          duration: z.number().int().positive().optional(),
          remaining: z.number().int().nonnegative().optional(),
        }),
      )
      .max(32)
      .optional(),
    regenerationTimers: z
      .array(z.object({ key: z.string().max(512), rounds: z.number().int().min(0).max(14399) }))
      .max(1500)
      .optional(),
    beard: z.enum(['unable', 'none', 'full', 'thick']).optional(),
    appearanceChanges: z.array(z.string().max(50)).max(40).optional(),
    level: z.number().int().min(1).max(20),
    abilities: z.object({
      str: z.number().int().min(1).max(30),
      dex: z.number().int().min(1).max(30),
      con: z.number().int().min(1).max(30),
      int: z.number().int().min(1).max(30),
      wis: z.number().int().min(1).max(30),
      cha: z.number().int().min(1).max(30),
    }),
    saveProficiencies: z.array(z.enum(abilities)).max(6),
    skillRanks: z.record(z.string(), z.number().int().min(0).max(2)),
    hp: z.object({
      current: z.number().int().min(0).max(9999),
      max: z.number().int().min(1).max(9999),
      temp: z.number().int().min(0).max(9999),
      restOnly: z.number().int().nonnegative().optional(),
      tempSource: z.string().optional(),
    }),
    speed: z.number().int().min(0).max(300),
    initiativeBonus: bounded,
    attacksPerAction: z.number().int().min(1).max(10).default(1),
    armor: z.object({
      category: z.enum(['none', 'light', 'medium', 'heavy']).optional(),
      base: z.number().int().min(0).max(30),
      addDex: z.boolean(),
      dexCap: z.number().int().min(0).max(10).nullable(),
      shield: z.number().int().min(0).max(10),
      bonus: bounded,
      label: z.string().max(80),
    }),
    spellAbility: z.enum(abilities),
    spellBonus: bounded,
    slots: z
      .array(
        z.object({
          max: z.number().int().min(0).max(20),
          remaining: z.number().int().min(0).max(20),
        }),
      )
      .length(9),
    weapons: z.array(weaponSchema).max(20),
    spells: z.array(spellSchema).max(350),
    pinned: z.array(z.string().max(90)).max(40),
    concentration: z.string().max(60).nullable(),
    notes: z.string().max(3000),
    modifiers: z.array(namedBonusSchema).max(40).default([]),
    features: z.array(featureSchema).max(200).default([]),
    inventory: z.array(inventoryItemSchema).max(150).default([]),
    languages: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    proficiencies: z
      .object({
        armor: z.array(z.string().max(60)).max(30),
        weapons: z.array(z.string().max(60)).max(30),
        tools: z.array(z.string().max(60)).max(30),
      })
      .default(() => ({ armor: [], weapons: [], tools: [] })),
    componentMode: z.enum(['pouch', 'focus', 'strict', 'none']).default('pouch'),
    ritualCasting: z.enum(['none', 'prepared', 'book']).default('none'),
    objectOpen: z.boolean().optional(),
    plane: z.object({ name: z.string().max(60), visible: z.boolean() }).optional(),
    creatureType: z
      .enum([
        'giant',
        'plant',
        'aberration',
        'object',
        'humanoid',
        'undead',
        'construct',
        'beast',
        'fey',
        'fiend',
        'celestial',
        'dragon',
        'elemental',
        'other',
      ])
      .default('humanoid'),
  })
  .superRefine((value, ctx) => {
    if (value.hp.current > value.hp.max)
      ctx.addIssue({ code: 'custom', message: 'HP przekracza maksimum.', path: ['hp', 'current'] });
    value.slots.forEach((slot, index) => {
      if (slot.remaining > slot.max)
        ctx.addIssue({
          code: 'custom',
          message: 'Sloty przekraczają maksimum.',
          path: ['slots', index],
        });
    });
    for (const key of ['weapons', 'spells', 'modifiers', 'features', 'inventory'] as const) {
      if (new Set(value[key].map((item) => item.id)).size !== value[key].length)
        ctx.addIssue({
          code: 'custom',
          message: 'Identyfikatory wpisów muszą być unikalne.',
          path: [key],
        });
    }
  });
export type Character = z.infer<typeof characterSchema>;
export type Weapon = z.infer<typeof weaponSchema>;
export type Spell = z.infer<typeof spellSchema>;
export type DiceSpec = z.infer<typeof diceSpecSchema>;
export const modifier = (score: number) => Math.floor((score - 10) / 2);
export const proficiency = (character: Character) =>
  2 + Math.floor((character.level - 1) / 4) + bonusTotal(character, 'proficiency');
export const signed = (value: number) => (value >= 0 ? `+${value}` : String(value));
export function armorClass(c: Character) {
  const dex = c.armor.addDex
    ? Math.min(modifier(abilityScore(c, 'dex')), c.armor.dexCap ?? Infinity)
    : 0;
  let base = c.armor.base + dex;
  const unarmored = !c.armor.category || c.armor.category === 'none';
  if (unarmored) {
    if (c.modifiers.some((m) => m.id === 'effect:mage-armor') || domainPower(c, 'scales'))
      base = Math.max(base, 13 + modifier(abilityScore(c, 'dex')));
    const first = c.progression?.classes.find((cl) => ['barbarian', 'monk'].includes(cl.classId));
    if (first?.classId === 'barbarian')
      base = Math.max(
        base,
        10 + modifier(abilityScore(c, 'dex')) + modifier(abilityScore(c, 'con')),
      );
    if (first?.classId === 'monk' && !hasShield(c))
      base = Math.max(
        base,
        10 + modifier(abilityScore(c, 'dex')) + modifier(abilityScore(c, 'wis')),
      );
  }
  const gear = activeBenefitItems(c);
  if (unarmored)
    for (const i of gear)
      if (i.ward?.ac) base = Math.max(base, i.ward.ac + modifier(abilityScore(c, 'dex')));
  const total =
    base +
    gear.reduce(
      (n, i) => n + (i.ward?.flags.includes('transfer') ? (i.protection?.allocation ?? 0) : 0),
      0,
    ) +
    c.armor.shield +
    (!unarmored && domainPower(c, 'extraStyle') && c.domainTargets.extraStyle === 'Defense'
      ? 1
      : 0) +
    c.armor.bonus +
    bonusTotal(c, 'ac');
  return c.modifiers.some((m) => m.id === 'effect:barkskin') ? Math.max(total, 16) : total;
}
export function weaponAbility(c: Character, w: Weapon): Ability {
  return w.ability === 'finesse'
    ? abilityScore(c, 'dex') >= abilityScore(c, 'str')
      ? 'dex'
      : 'str'
    : w.ability;
}
export function attackBonus(c: Character, w: Weapon) {
  return (
    modifier(abilityScore(c, weaponAbility(c, w))) +
    (weaponProficient(c, w) ? proficiency(c) : 0) +
    (w.ranged && domainPower(c, 'extraStyle') && c.domainTargets.extraStyle === 'Archery' ? 2 : 0) +
    w.attackBonus +
    bonusTotal(c, 'attack', weaponTags(w))
  );
}
export function spellCastingAbility(c: Character, spell?: Spell): Ability {
  const mapping: Record<string, Ability> = {
    bard: 'cha',
    cleric: 'wis',
    druid: 'wis',
    paladin: 'cha',
    ranger: 'wis',
    sorcerer: 'cha',
    warlock: 'cha',
    wizard: 'int',
    fighter: 'int',
    rogue: 'int',
  };
  if (spell?.castingAbility) return spell.castingAbility;
  return spell?.castingClass ? (mapping[spell.castingClass] ?? c.spellAbility) : c.spellAbility;
}
export function spellAttack(c: Character, spell?: Spell) {
  return (
    modifier(abilityScore(c, spellCastingAbility(c, spell))) +
    proficiency(c) +
    c.spellBonus +
    bonusTotal(c, 'spellAttack', spell ? spellTags(spell) : [])
  );
}
export const spellDC = (c: Character, spell?: Spell) =>
  8 +
  modifier(abilityScore(c, spellCastingAbility(c, spell))) +
  proficiency(c) +
  c.spellBonus +
  bonusTotal(c, 'spellDC', spell ? spellTags(spell) : []);
export const trainedSave = (c: Character, key: Ability) =>
  c.saveProficiencies.includes(key) || bonusTotal(c, 'saveTraining:' + key) > 0;
export const skillRank = (c: Character, key: string) =>
  Math.max(c.skillRanks[key] ?? 0, bonusTotal(c, 'skillTraining:' + key) > 0 ? 1 : 0);
export const saveBonus = (c: Character, key: Ability) =>
  modifier(abilityScore(c, key)) +
  (trainedSave(c, key) || (key === 'con' && c.arcana.stone === 'con') ? proficiency(c) : 0) +
  bonusTotal(c, 'saves') +
  bonusTotal(c, `save:${key}`);
export const jackBonus = (c: Character) =>
  c.progression?.classes.some((cl) => cl.classId === 'bard' && cl.level >= 2)
    ? Math.floor(proficiency(c) / 2)
    : 0;
export const physicalTraining = (c: Character, k: string) =>
  ['str', 'dex', 'con'].includes(k) && domainPower(c, 'athlete')
    ? Math.ceil(proficiency(c) / 2)
    : jackBonus(c);
export const abilityBonus = (c: Character, key: Ability) =>
  modifier(abilityScore(c, key)) +
  bonusTotal(c, `ability:${key}`) +
  bonusTotal(c, 'checks') +
  physicalTraining(c, key);
export const skillBonus = (c: Character, key: Skill) =>
  modifier(abilityScore(c, skills[key][1])) +
  (skillRank(c, key) ? proficiency(c) * skillRank(c, key) : physicalTraining(c, skills[key][1])) +
  bonusTotal(c, `skill:${key}`) +
  bonusTotal(c, 'checks') +
  bonusTotal(c, `ability:${skills[key][1]}`);
export function formula(dice: DiceSpec) {
  return `${dice.count}d${dice.sides}${dice.bonus ? ` ${signed(dice.bonus)}` : ''}`;
}
export function spellDice(c: Character, spell: Spell, slotLevel: number): DiceSpec {
  const scale =
    spell.level === 0 && spell.scaleCantrip
      ? c.level >= 17
        ? 4
        : c.level >= 11
          ? 3
          : c.level >= 5
            ? 2
            : 1
      : 1;
  return {
    ...spell.dice,
    count:
      spell.dice.count * scale +
      (spell.level > 0 ? Math.max(0, slotLevel - spell.level) * spell.upcastDice : 0),
    bonus:
      spell.dice.bonus +
      (spell.level ? Math.max(0, slotLevel - spell.level) * (spell.flatPerSlot ?? 0) : 0) +
      (spell.addAbility ? modifier(abilityScore(c, spellCastingAbility(c, spell))) : 0),
  };
}

export const spell = (
  value: Partial<Spell> & Pick<Spell, 'id' | 'name' | 'level' | 'kind' | 'description'>,
): Spell => ({
  school: 'Evocation',
  castingTime: 'Akcja',
  range: '60 stóp',
  components: 'V, S',
  duration: 'Natychmiast',
  concentration: false,
  prepared: true,
  saveAbility: 'dex',
  dice: { count: 0, sides: '6', bonus: 0, type: '' },
  addAbility: false,
  upcastDice: 0,
  scaleCantrip: false,
  cost: 'action',
  targeting: defaultTargeting(),
  condition: null,
  saveHalf: false,
  durationRounds: 0,
  repeatSave: false,
  ritual: false,
  materials: [],
  effectTags: [],
  ...value,
});
// Short summaries and mechanical parameters from SRD 5.1 (CC BY 4.0); attribution in public/credits.html.
export const spellLibrary: Spell[] = [
  spell({
    id: 'fire-bolt',
    name: 'Fire Bolt',
    level: 0,
    kind: 'attack',
    range: '120 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 120 },
    description: 'Dystansowy atak zaklęciem. Po trafieniu zadaje obrażenia ognia.',
    dice: { count: 1, sides: '10', bonus: 0, type: 'Ogień' },
    scaleCantrip: true,
  }),
  spell({
    id: 'ray-of-frost',
    name: 'Ray of Frost',
    level: 0,
    kind: 'attack',
    description: 'Dystansowy atak zimnem. Spowolnienie celu rozstrzyga DM.',
    dice: { count: 1, sides: '8', bonus: 0, type: 'Zimno' },
    scaleCantrip: true,
  }),
  spell({
    id: 'cure-wounds',
    name: 'Cure Wounds',
    level: 1,
    kind: 'healing',
    range: 'Dotyk',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    description: 'Rzut leczenia; zastosowanie na celu potwierdza DM.',
    dice: { count: 1, sides: '8', bonus: 0, type: 'Leczenie' },
    addAbility: true,
    upcastDice: 1,
  }),
  spell({
    id: 'healing-word',
    name: 'Healing Word',
    level: 1,
    kind: 'healing',
    castingTime: 'Bonus akcja',
    cost: 'bonus',
    components: 'V',
    description: 'Leczenie widocznego celu. Wynik pojawia się w czacie.',
    dice: { count: 1, sides: '4', bonus: 0, type: 'Leczenie' },
    addAbility: true,
    upcastDice: 1,
  }),
  spell({
    id: 'burning-hands',
    name: 'Burning Hands',
    level: 1,
    kind: 'save',
    range: 'Stożek 15 stóp',
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      origin: 'caster',
      rangeFeet: 0,
      shape: 'cone',
      sizeFeet: 15,
    },
    saveHalf: true,
    description: 'Cele wykonują save na DEX. Po sukcesie połowa obrażeń; cele rozstrzyga DM.',
    components: 'V, S',
    dice: { count: 3, sides: '6', bonus: 0, type: 'Ogień' },
    upcastDice: 1,
  }),
  spell({
    id: 'sleep',
    name: 'Sleep',
    level: 1,
    kind: 'pool',
    school: 'Enchantment',
    range: '90 stóp · promień 20 stóp',
    components: 'V, S, M',
    duration: '1 minuta',
    effectTags: ['magical-sleep'],
    targeting: { ...defaultTargeting(), kind: 'area', rangeFeet: 90, sizeFeet: 20 },
    condition: 'unconscious',
    durationRounds: 10,
    description:
      'Wynik to pula HP, nie obrażenia. DM wybiera objęte istoty według aktualnego HP i odporności.',
    dice: { count: 5, sides: '8', bonus: 0, type: 'Pula HP' },
    upcastDice: 2,
  }),
  spell({
    id: 'remove-curse',
    name: 'Remove Curse',
    level: 3,
    kind: 'utility',
    school: 'Abjuration',
    range: 'Dotyk',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    description:
      'Zrywa więź z przeklętym przedmiotem. Przedmiot trafia do plecaka i zachowuje klątwę. Wyposażenie i ponowne dostrojenie przywróci jej działanie.',
  }),
  spell({
    id: 'mage-armor',
    name: 'Mage Armor',
    level: 1,
    kind: 'utility',
    school: 'Abjuration',
    range: 'Dotyk',
    components: 'V, S, M',
    duration: '8 godzin',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    condition: 'mageArmor',
    durationRounds: 4800,
    effectTags: ['mage-armor'],
    description:
      'Nieopancerzony cel: KP 13 + DEX przez 8 godzin. Założenie pancerza kończy efekt. Inne wzory KP nie sumują się.',
  }),
  spell({
    id: 'shield',
    name: 'Shield',
    level: 1,
    kind: 'utility',
    school: 'Abjuration',
    range: 'Na siebie',
    castingTime: 'Reakcja',
    cost: 'reaction',
    targeting: { ...defaultTargeting(), kind: 'self', rangeFeet: 0 },
    duration: '1 runda',
    description:
      '+5 KP do początku następnej tury. Reakcję zgłoś przed zastosowaniem obrażeń; osłony i szczególne wyjątki rozstrzyga DM.',
  }),
  spell({
    id: 'counterspell',
    name: 'Counterspell',
    level: 3,
    kind: 'utility',
    school: 'Abjuration',
    castingTime: 'Reakcja',
    cost: 'reaction',
    range: '60 stóp',
    components: 'S',
    targeting: { ...defaultTargeting(), rangeFeet: 60 },
    description:
      'Reakcja na rzucane zaklęcie. Wystarczający krąg przerywa je; wyższy krąg wymaga testu atrybutu przeciw DC 10 + krąg. Widoczność rzucania potwierdza DM.',
  }),
  spell({
    id: 'invisibility',
    name: 'Invisibility',
    level: 2,
    kind: 'utility',
    school: 'Illusion',
    range: 'Dotyk',
    components: 'V, S, M',
    concentration: true,
    duration: 'Do 1 godziny',
    targeting: { ...defaultTargeting(), rangeFeet: 5, extraTargetsPerSlot: 1 },
    condition: 'invisible',
    durationRounds: 600,
    description: 'Wymaga koncentracji. Widoczność, cele i zakończenie efektu rozstrzyga DM.',
  }),
  spell({
    id: 'hold-person',
    name: 'Hold Person',
    level: 2,
    kind: 'save',
    school: 'Enchantment',
    description:
      'Paraliż humanoida po nieudanym save WIS. Ponowny save na końcu tury. DM sprawdza rodzaj istoty i odporności.',
    saveAbility: 'wis',
    condition: 'paralyzed',
    concentration: true,
    durationRounds: 10,
    repeatSave: true,
    targeting: { ...defaultTargeting(), extraTargetsPerSlot: 1 },
  }),
  spell({
    id: 'fireball',
    name: 'Fireball',
    level: 3,
    kind: 'save',
    description:
      'Obszar ognia; save DEX, przy sukcesie połowa obrażeń. DM rozstrzyga osłony i widoczność.',
    saveHalf: true,
    targeting: { ...defaultTargeting(), kind: 'area', rangeFeet: 150, sizeFeet: 20 },
    dice: { count: 8, sides: '6', bonus: 0, type: 'Ogień' },
    upcastDice: 1,
  }),
  spell({
    id: 'fog-cloud',
    name: 'Fog Cloud',
    level: 1,
    kind: 'utility',
    school: 'Conjuration',
    description:
      'Chmura mgły. Obszar jest mocno zasłonięty; widoczność i wpływ na ataki rozstrzyga DM.',
    concentration: true,
    durationRounds: 600,
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      rangeFeet: 120,
      sizeFeet: 20,
      extraSizePerSlot: 20,
      persistent: true,
    },
  }),
  spell({
    id: 'detect-magic',
    name: 'Detect Magic',
    level: 1,
    kind: 'utility',
    school: 'Divination',
    ritual: true,
    concentration: true,
    durationRounds: 100,
    range: 'Na siebie · 30 stóp',
    description: 'Wyczuwasz magię w pobliżu. Rytuał nie zużywa slotu; wynik obserwacji ustala DM.',
    targeting: { ...defaultTargeting(), kind: 'self', rangeFeet: 0 },
  }),
  spell({
    id: 'identify',
    name: 'Identify',
    level: 1,
    kind: 'utility',
    school: 'Divination',
    ritual: true,
    castingTime: '1 minuta',
    range: 'Dotyk',
    components: 'V, S, M (perła 100 gp i pióro)',
    description:
      'Identyfikacja właściwości przedmiotu. Perła nie jest zużywana; informacje przekazuje DM.',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    materials: [
      { key: 'pearl', label: 'Perła', quantity: 1, costGP: 100, consumed: false, perSlot: 0 },
    ],
  }),
  spell({
    id: 'grease',
    name: 'Grease',
    level: 1,
    kind: 'save',
    school: 'Conjuration',
    saveAbility: 'dex',
    condition: 'prone',
    durationRounds: 10,
    description:
      'Śliski obszar. Save DEX może spowodować powalenie. Trudny teren i kolejne wejścia rozstrzyga DM.',
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      rangeFeet: 60,
      shape: 'cube',
      sizeFeet: 10,
      persistent: true,
    },
  }),
  spell({
    id: 'charm-person',
    name: 'Charm Person',
    level: 1,
    kind: 'save',
    school: 'Enchantment',
    saveAbility: 'wis',
    condition: 'charmed',
    effectTags: ['charm'],
    durationRounds: 600,
    description:
      'Zauroczenie humanoida po nieudanym save WIS. Cel walczący z rzucającym ma advantage (potwierdza DM).',
    targeting: { ...defaultTargeting(), rangeFeet: 30, extraTargetsPerSlot: 1 },
  }),
  spell({
    id: 'revivify',
    name: 'Revivify',
    level: 3,
    kind: 'healing',
    range: 'Dotyk',
    components: 'V, S, M (diamenty 300 gp, zużywane)',
    description:
      'Przywrócenie niedawno zmarłej istoty do 1 HP. Warunki sprawdza DM. Składnik zostaje zużyty.',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    dice: { count: 0, sides: '4', bonus: 1, type: 'Leczenie' },
    materials: [
      {
        key: 'revivify-diamond',
        label: 'Diamenty do Revivify',
        quantity: 1,
        costGP: 300,
        consumed: true,
        perSlot: 0,
      },
    ],
  }),
  spell({
    id: 'haste',
    name: 'Haste',
    level: 3,
    school: 'Transmutation',
    kind: 'utility',
    description:
      'Koncentracja: podwójna szybkość, +2 KP, advantage na save DEX i dodatkowa ograniczona akcja. Po zakończeniu: osłabienie do końca następnej tury.',
    range: '30 stóp',
    components: 'V, S, M',
    duration: '1 minuta',
    durationRounds: 10,
    concentration: true,
    condition: 'haste',
    twinnable: true,
    effectTags: ['haste'],
    targeting: { ...defaultTargeting(), rangeFeet: 30 },
  }),
  spell({
    id: 'spike-growth',
    name: 'Spike Growth',
    level: 2,
    school: 'Transmutation',
    kind: 'utility',
    description:
      'Trudny teren w promieniu 20 stóp. Przemieszczanie przez obszar zadaje 2d4 kłutych za każde przebyte 5 stóp. Efekt nie zadaje obrażeń w chwili rzucenia.',
    range: '150 stóp',
    components: 'V, S, M',
    duration: '10 minut',
    durationRounds: 100,
    concentration: true,
    effectTags: ['spike-growth', 'difficult-terrain'],
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      rangeFeet: 150,
      sizeFeet: 20,
      persistent: true,
    },
  }),
  spell({
    id: 'find-familiar',
    name: 'Find Familiar',
    level: 1,
    school: 'Conjuration',
    kind: 'utility',
    description:
      'Wybierz formę ducha. Rzucanie trwa godzinę, rytuał 70 minut. Zużywa składniki o wartości 10 gp w mosiężnym palenisku. Familiar ma własną inicjatywę i nie może atakować. Możesz go schować lub wystawić ponownie za akcję.',
    range: '10 stóp',
    castingTime: '1 godzina',
    components: 'V, S, M',
    duration: 'Trwałe przywołanie',
    ritual: true,
    targeting: { ...defaultTargeting(), kind: 'self', rangeFeet: 10 },
    materials: [
      {
        key: 'familiar-incense',
        label: 'Węgiel, kadzidło i zioła',
        quantity: 1,
        costGP: 10,
        consumed: true,
        perSlot: 0,
      },
      {
        key: 'brass-brazier',
        label: 'Mosiężne palenisko',
        quantity: 1,
        costGP: 0,
        requiredTool: true,
        consumed: false,
        perSlot: 0,
      },
    ],
  }),
  spell({
    id: 'hex',
    name: 'Hex',
    level: 1,
    school: 'Enchantment',
    kind: 'utility',
    description:
      'Bonus akcja, koncentracja. +1d6 nekrotycznych przy trafieniu przeklętego celu. Gdy cel spadnie do 0 HP, przenieś klątwę za bonus akcję bez kolejnego slotu. Wybrany atrybut ma disadvantage na testy, nie na save’y.',
    range: '90 stóp',
    duration: '1 godzina',
    durationRounds: 600,
    concentration: true,
    cost: 'bonus',
    condition: 'hexed',
    effectTags: ['hex'],
    targeting: { ...defaultTargeting(), rangeFeet: 90 },
  }),
  spell({
    id: 'bless',
    name: 'Bless',
    level: 1,
    school: 'Enchantment',
    kind: 'utility',
    description: 'Koncentracja: cele dodają 1d4 do ataków i rzutów obronnych.',
    range: '30 stóp',
    duration: '1 minuta',
    durationRounds: 10,
    concentration: true,
    condition: 'blessed',
    effectTags: ['bless'],
    targeting: { ...defaultTargeting(), rangeFeet: 30, baseTargets: 3, extraTargetsPerSlot: 1 },
  }),
  spell({
    id: 'enlarge-reduce',
    name: 'Enlarge/Reduce',
    level: 2,
    school: 'Transmutation',
    kind: 'save',
    saveAbility: 'con',
    range: '30 stóp',
    components: 'V, S, M',
    duration: 'Koncentracja, 1 minuta',
    concentration: true,
    condition: 'enlarged',
    durationRounds: 10,
    effectTags: ['enlarge-reduce'],
    targeting: { ...defaultTargeting(), rangeFeet: 30 },
    description:
      'Wybierz powiększenie lub pomniejszenie. Chętny cel nie rzuca save; niechętny broni się CON. Zmiana o jedną kategorię rozmiaru i kość obrażeń broni.',
  }),
  spell({
    id: 'fly',
    name: 'Fly',
    level: 3,
    school: 'Transmutation',
    kind: 'utility',
    range: 'Dotyk',
    components: 'V, S, M',
    duration: 'Koncentracja, 10 minut',
    concentration: true,
    condition: 'flying',
    durationRounds: 100,
    effectTags: ['fly'],
    targeting: { ...defaultTargeting(), rangeFeet: 5, extraTargetsPerSlot: 1 },
    description:
      'Szybkość lotu 60 stóp. Dodatkowy cel za każdy krąg powyżej 3. Po utracie lotu upadek rozstrzyga DM.',
  }),
  spell({
    id: 'animate-dead',
    name: 'Animate Dead',
    level: 3,
    school: 'Necromancy',
    kind: 'utility',
    castingTime: '1 minuta',
    range: '10 stóp',
    components: 'V, S, M',
    duration: 'Natychmiast; kontrola 24 godziny',
    effectTags: ['animate-dead'],
    targeting: { ...defaultTargeting(), rangeFeet: 10, extraTargetsPerSlot: 2 },
    description:
      'Szkielet z kości albo zombie ze zwłok małego / średniego humanoida. Możesz wskazać zwłoki na mapie albo zgłosić fabularne zwłoki do akceptacji DM-a. Odnowienie kontroli: do 4 + 2 za wyższy krąg, przed upływem 24 godzin.',
  }),
  spell({
    id: 'eldritch-blast',
    name: 'Eldritch Blast',
    level: 0,
    kind: 'attack',
    range: '120 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 120, scaleCantripTargets: true },
    separateAttacks: true,
    twinnable: false,
    dice: { count: 1, sides: '10', bonus: 0, type: 'Moc' },
    description:
      'Oddzielny atak dla każdego promienia. 2 / 3 / 4 promienie od 5 / 11 / 17 poziomu postaci; można wybrać ten sam cel wiele razy.',
  }),
  spell({
    id: 'scorching-ray',
    name: 'Scorching Ray',
    level: 2,
    kind: 'attack',
    range: '120 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 120, baseTargets: 3, extraTargetsPerSlot: 1 },
    separateAttacks: true,
    twinnable: false,
    dice: { count: 2, sides: '6', bonus: 0, type: 'Ogień' },
    description:
      'Trzy promienie i jeden za każdy wyższy krąg. Każdy ma osobny atak i 2d6 ognia; promienie mogą trafić tę samą istotę.',
  }),
  spell({
    id: 'shatter',
    name: 'Shatter',
    level: 2,
    kind: 'save',
    school: 'Evocation',
    range: '60 stóp · promień 10 stóp',
    components: 'V, S, M',
    saveAbility: 'con',
    saveHalf: true,
    targeting: { ...defaultTargeting(), kind: 'area', rangeFeet: 60, sizeFeet: 10 },
    dice: { count: 3, sides: '8', bonus: 0, type: 'Grzmot' },
    upcastDice: 1,
    description:
      'CON save, połowa przy sukcesie. Istoty z materii nieorganicznej mają disadvantage (potwierdza DM); wpływ na przedmioty rozlicza DM.',
  }),
  spell({
    id: 'lightning-bolt',
    name: 'Lightning Bolt',
    level: 3,
    kind: 'save',
    range: 'Linia 100 × 5 stóp',
    components: 'V, S, M',
    saveAbility: 'dex',
    saveHalf: true,
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      origin: 'caster',
      shape: 'line',
      rangeFeet: 100,
      sizeFeet: 100,
      widthFeet: 5,
    },
    dice: { count: 8, sides: '6', bonus: 0, type: 'Błyskawice' },
    upcastDice: 1,
    description: 'DEX save i połowa przy sukcesie. Zapalenie przedmiotów rozstrzyga DM.',
  }),
  spell({
    id: 'sacred-flame',
    name: 'Sacred Flame',
    level: 0,
    kind: 'save',
    saveAbility: 'dex',
    range: '60 stóp',
    dice: { count: 1, sides: '8', bonus: 0, type: 'Promieniste' },
    scaleCantrip: true,
    description: 'DEX save, bez obrażeń przy sukcesie. Cel nie korzysta z osłony przy tym rzucie.',
  }),
  spell({
    id: 'poison-spray',
    name: 'Poison Spray',
    level: 0,
    kind: 'save',
    school: 'Conjuration',
    saveAbility: 'con',
    range: '10 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 10 },
    dice: { count: 1, sides: '12', bonus: 0, type: 'Trucizna' },
    scaleCantrip: true,
    description: 'CON save, bez obrażeń przy sukcesie.',
  }),
  spell({
    id: 'inflict-wounds',
    name: 'Inflict Wounds',
    level: 1,
    kind: 'attack',
    school: 'Necromancy',
    range: 'Dotyk',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    dice: { count: 3, sides: '10', bonus: 0, type: 'Nekrotyczne' },
    upcastDice: 1,
    twinnable: true,
    description: 'Atak zaklęciem wręcz. 3d10 nekrotycznych + 1d10 za każdy wyższy krąg.',
  }),
  spell({
    id: 'guiding-bolt',
    name: 'Guiding Bolt',
    level: 1,
    kind: 'attack',
    range: '120 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 120 },
    dice: { count: 4, sides: '6', bonus: 0, type: 'Promieniste' },
    upcastDice: 1,
    twinnable: true,
    effectTags: ['guiding-bolt'],
    description:
      'Atak dystansowy, 4d6 promienistych + 1d6 za wyższy krąg. Następny atak przeciw trafionemu celowi ma advantage przed końcem kolejnej tury rzucającego.',
  }),
  spell({
    id: 'false-life',
    name: 'False Life',
    level: 1,
    kind: 'utility',
    school: 'Necromancy',
    range: 'Na siebie',
    targeting: { ...defaultTargeting(), kind: 'self', rangeFeet: 0 },
    components: 'V, S, M',
    duration: '1 godzina',
    description: '1d4 + 4 tymczasowych HP; +5 za każdy wyższy krąg. Tymczasowe HP nie sumują się.',
  }),
  spell({
    id: 'spare-the-dying',
    name: 'Spare the Dying',
    level: 0,
    kind: 'utility',
    school: 'Necromancy',
    range: 'Dotyk',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    description: 'Żywa istota z 0 HP staje się stabilna. Nie działa na nieumarłych ani konstrukty.',
  }),
  spell({
    id: 'chill-touch',
    name: 'Chill Touch',
    level: 0,
    school: 'Necromancy',
    kind: 'attack',
    range: '120 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 120 },
    dice: { count: 1, sides: '8', bonus: 0, type: 'necrotic' },
    scaleCantrip: true,
    condition: 'healingBlocked',
    durationRounds: 1,
    effectTags: ['chill-touch'],
    description:
      'Atak dystansowy: 1d8 nekrotycznych. Trafiony cel nie może odzyskiwać HP do początku następnej tury rzucającego; nieumarły ma w tym czasie disadvantage na ataki przeciw rzucającemu.',
  }),
  spell({
    id: 'shocking-grasp',
    name: 'Shocking Grasp',
    level: 0,
    school: 'Evocation',
    kind: 'attack',
    range: 'Dotyk',
    targeting: { ...defaultTargeting(), rangeFeet: 5 },
    dice: { count: 1, sides: '8', bonus: 0, type: 'lightning' },
    scaleCantrip: true,
    condition: 'shocked',
    durationRounds: 1,
    effectTags: ['melee-spell-attack'],
    description:
      'Atak zaklęciem wręcz: 1d8 błyskawic. Trafiony cel nie może używać reakcji do początku następnej tury rzucającego. Advantage, gdy cel nosi metalowy pancerz; nieznany materiał potwierdź z DM-em.',
  }),
  spell({
    id: 'thorn-whip',
    name: 'Thorn Whip',
    level: 0,
    school: 'Transmutation',
    kind: 'attack',
    range: '30 stóp',
    components: 'V, S, M',
    targeting: { ...defaultTargeting(), rangeFeet: 30 },
    dice: { count: 1, sides: '6', bonus: 0, type: 'piercing' },
    scaleCantrip: true,
    effectTags: ['melee-spell-attack'],
    description:
      'Atak zaklęciem wręcz na 30 stóp: 1d6 kłutych. Opcjonalnie przyciągnij trafiony cel o rozmiarze Large lub mniejszym do 10 stóp w swoją stronę.',
  }),
  spell({
    id: 'produce-flame',
    name: 'Produce Flame',
    level: 0,
    school: 'Conjuration',
    kind: 'attack',
    range: '30 stóp',
    targeting: { ...defaultTargeting(), rangeFeet: 30 },
    dice: { count: 1, sides: '8', bonus: 0, type: 'fire' },
    scaleCantrip: true,
    description:
      'Rzucenie płomieniem wymaga ataku dystansowego i zadaje 1d8 ognia. Ten przycisk rozlicza atak; wariant trzymania płomienia jako światła trwa do 10 minut i rozstrzyga go DM.',
  }),
  spell({
    id: 'magic-missile',
    name: 'Magic Missile',
    level: 1,
    kind: 'utility',
    range: '120 stóp',
    school: 'Evocation',
    dice: { count: 1, sides: '4', bonus: 1, type: 'force' },
    description:
      'Trzy samonaprowadzające pociski, każdy zadaje 1d4+1 obrażeń mocy bez rzutu ataku i save. Dodatkowy pocisk za każdy wyższy krąg. Rozdziel je licznikami między widoczne cele. Shield blokuje pociski.',
    targeting: { ...defaultTargeting(), rangeFeet: 120, baseTargets: 3, extraTargetsPerSlot: 1 },
    separateAttacks: true,
    twinnable: false,
    effectTags: ['automatic-hit'],
    automation: 'automatic',
  }),
  spell({
    id: 'tiny-hut',
    name: 'Tiny Hut',
    level: 3,
    school: 'Evocation',
    range: 'Na siebie (półkula 10 stóp)',
    castingTime: '1 minuta',
    duration: '8 godzin',
    durationRounds: 4800,
    ritual: true,
    kind: 'utility',
    components: 'V, S, M',
    automation: 'automatic',
    description:
      'Nieruchoma kopuła o promieniu 10 stóp wokół rzucającego. Znika po 8 godzinach lub gdy rzucający wyjdzie poza nią. Przepuszczanie istot i przedmiotów oraz blokowanie czarów rozstrzyga DM.',
    targeting: {
      ...defaultTargeting(),
      kind: 'area',
      rangeFeet: 0,
      origin: 'caster',
      shape: 'circle',
      sizeFeet: 10,
      persistent: true,
    },
    effectTags: ['tiny-hut'],
  }),
];
export function blankCharacter(id: string, ownerId: string, name = 'Nowa postać'): Character {
  return characterSchema.parse({
    id,
    ownerId,
    revision: 0,
    name,
    className: 'Własna klasa',
    subclass: '',
    ancestry: '',
    level: 1,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saveProficiencies: [],
    skillRanks: {},
    hp: { current: 10, max: 10, temp: 0 },
    speed: 30,
    initiativeBonus: 0,
    attacksPerAction: 1,
    armor: { base: 10, addDex: true, dexCap: null, shield: 0, bonus: 0, label: 'Bez pancerza' },
    spellAbility: 'int',
    spellBonus: 0,
    slots: Array.from({ length: 9 }, () => ({ max: 0, remaining: 0 })),
    weapons: [],
    spells: [],
    pinned: [],
    concentration: null,
    notes: '',
    modifiers: [],
    features: [],
    inventory: [],
    languages: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    componentMode: 'pouch',
    ritualCasting: 'none',
    creatureType: 'humanoid',
  });
}
export function starterCharacters(): Character[] {
  const lira = blankCharacter('lira', 'lira', 'Lira');
  Object.assign(lira, {
    className: 'Rogue',
    subclass: 'Thief',
    ancestry: 'Półelfka',
    level: 3,
    abilities: { str: 10, dex: 16, con: 14, int: 12, wis: 13, cha: 10 },
    saveProficiencies: ['dex', 'int'],
    skillRanks: { stealth: 2, sleightOfHand: 2, acrobatics: 1, perception: 1 },
    hp: { current: 24, max: 24, temp: 0 },
    armor: { ...lira.armor, base: 11, label: 'Skórzana zbroja' },
  });
  lira.weapons = [
    {
      id: 'rapier',
      name: 'Rapier',
      ability: 'finesse',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '8', bonus: 0, type: 'Kłute' },
      range: '5 stóp',
    },
    {
      id: 'shortbow',
      name: 'Krótki łuk',
      ability: 'dex',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '6', bonus: 0, type: 'Kłute' },
      range: '80 / 320 stóp',
    },
  ];
  lira.pinned = ['weapon:rapier', 'weapon:shortbow'];
  lira.features = [structuredClone(featureLibrary[0])];
  lira.languages = ['Common', 'Elvish'];
  lira.proficiencies = {
    armor: ['Lekki pancerz'],
    weapons: ['Broń prosta', 'Rapier', 'Krótki łuk'],
    tools: ['Narzędzia złodziejskie'],
  };
  lira.notes = 'Przykładowa karta. Zdolności klasy, w tym Sneak Attack, rozlicza na razie DM.';
  const borin = blankCharacter('borin', 'borin', 'Borin');
  Object.assign(borin, {
    className: 'Wizard',
    subclass: 'School of Evocation',
    ancestry: 'Krasnolud',
    level: 3,
    abilities: { str: 10, dex: 14, con: 14, int: 16, wis: 12, cha: 8 },
    saveProficiencies: ['int', 'wis'],
    skillRanks: { arcana: 1, history: 1, investigation: 1 },
    hp: { current: 20, max: 20, temp: 0 },
  });
  borin.slots[0] = { max: 4, remaining: 4 };
  borin.languages = ['Common', 'Dwarvish'];
  borin.ritualCasting = 'book';
  borin.proficiencies = { armor: [], weapons: ['Kostur', 'Sztylet'], tools: [] };
  borin.slots[1] = { max: 2, remaining: 2 };
  borin.weapons = [
    {
      id: 'staff',
      name: 'Kostur',
      ability: 'str',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '6', bonus: 0, type: 'Obuchowe' },
      range: '5 stóp',
    },
  ];
  borin.spells = spellLibrary
    .filter((s) => !['cure-wounds', 'healing-word'].includes(s.id))
    .map((s) => structuredClone(s));
  borin.pinned = ['spell:fire-bolt', 'spell:sleep', 'spell:shield', 'weapon:staff'];
  return [lira, borin];
}

export function usesBlastInvocations(s?: Spell) {
  return (
    !!s &&
    (s.id === 'eldritch-blast' ||
      s.canonicalId === 'eldritch-blast' ||
      (s.effectTags.includes('blast-invocations') &&
        s.kind === 'attack' &&
        s.level === 0 &&
        s.separateAttacks === true &&
        s.targeting.kind === 'creatures'))
  );
}
