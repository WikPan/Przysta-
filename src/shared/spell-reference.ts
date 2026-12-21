import { spellLibrary, spellSchema, type Spell } from './characters.js';
export type ReferenceSpell = {
  id: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  description: string;
  page: number;
};
export function referenceSpell(s: ReferenceSpell): Spell {
  const known = spellLibrary.find((spell) => spell.id === s.id);
  if (known) return structuredClone(known);
  const cost = s.components.match(/(?:worth |at least )?([\d,]+)\s*(gp|sp)/i),
    consumed = /consum/i.test(s.components);
  return spellSchema.parse({
    id: s.id,
    name: s.name,
    level: s.level,
    school: s.school.replace(/^.*level /, '').replace(/ cantrip.*$/, ''),
    castingTime: s.castingTime.slice(0, 60),
    range: s.range.slice(0, 60),
    components: s.components.slice(0, 120),
    description: s.description.slice(0, 20000),
    duration: s.duration.slice(0, 80),
    concentration: /concentration/i.test(s.duration),
    prepared: false,
    effectTags:
      s.id === 'detect-thoughts'
        ? ['mind-reading']
        : s.id === 'telepathic-bond'
          ? ['telepathy']
          : [],
    kind: 'utility',
    saveAbility: 'dex',
    dice: { count: 0, sides: '6', bonus: 0, type: '' },
    addAbility: false,
    upcastDice: 0,
    scaleCantrip: false,
    ritual: /ritual/i.test(s.school),
    cost: /bonus action/i.test(s.castingTime)
      ? 'bonus'
      : /reaction/i.test(s.castingTime)
        ? 'reaction'
        : 'action',
    targeting: {
      kind: /^self/i.test(s.range) ? 'self' : 'creatures',
      rangeFeet: Number(s.range.match(/\d+/)?.[0] ?? 5),
    },
    automation: 'manual',
    materials:
      cost || consumed
        ? [
            {
              key: `material-${s.id}`,
              label: s.components.replace(/^.*?M\s*\(/, '').slice(0, 80),
              quantity: 1,
              costGP: cost
                ? Number(cost[1].replaceAll(',', '')) / (cost[2].toLowerCase() === 'sp' ? 10 : 1)
                : 0,
              consumed,
              perSlot: 0,
            },
          ]
        : [],
  });
}
