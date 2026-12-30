import type { Character } from './characters.js';
import { unlocked } from './designs.js';
import { genieKind, genieDamage } from './attack-riders.js';
import { damageNames } from './progression-schema.js';
export function grantedInvocations(c: Character) {
  const p = c.progression;
  return [
    ...new Set([
      ...(p?.choices.invocations ?? []),
      ...(p
        ? unlocked(p)
            .filter((x) => x.b.effect === 'invocation')
            .map((x) => x.b.key)
        : []),
    ]),
  ];
}
export type HitTrait = {
  id: string;
  name: string;
  hint: string;
  own?: boolean;
  elements?: boolean;
  defaultOn?: boolean;
  dice?: {
    count: number;
    sides: '4' | '6' | '8' | '10' | '12';
    type: string;
    trigger: 'weapon' | 'spell' | 'both';
  };
};
export function traitChoices(c: Character) {
  const out: HitTrait[] = [],
    kind = genieKind(c),
    inv = grantedInvocations(c);
  if (kind)
    out.push({
      id: 'genieWrath',
      name: 'Genie’s Wrath',
      hint:
        'Pierwsze trafienie w swojej turze dodaje premię z biegłości. ' +
        damageNames[genieDamage[kind]] +
        ' · ' +
        kind +
        '.',
      own: true,
    });
  if (inv.includes('Grasp of Hadar'))
    out.push({
      id: 'hadar',
      name: 'Grasp of Hadar',
      hint: 'Pierwszy cel trafiony Eldritch Blast w twojej turze zostanie przyciągnięty do 10 stóp. Zastępuje automatyczne odpychanie.',
      own: true,
    });
  if (inv.includes('Repelling Blast'))
    out.push({
      id: 'repel',
      name: 'Repelling Blast',
      hint: 'Każdy trafiony promień Eldritch Blast odpycha cel do 10 stóp. Zastępuje automatyczne przyciąganie.',
    });
  if (inv.includes('Agonizing Blast'))
    out.push({
      id: 'agonizing',
      name: 'Agonizing Blast',
      hint: 'Dodaje modyfikator CHA do obrażeń każdego promienia Eldritch Blast.',
      defaultOn: true,
    });
  const p = c.progression,
    cl = p?.classes.find((x) => x.classId === 'cleric');
  if (cl && cl.level >= 8) {
    const types: Record<string, string> = {
      life: 'radiant',
      tempest: 'thunder',
      war: 'weapon',
      trickery: 'poison',
      nature: 'cold',
    };
    const sub = cl.subclassId,
      type = types[sub];
    if (type && Object.hasOwn(types, sub)) {
      const count = cl.level >= 14 ? 2 : 1;
      out.push({
        id: 'divine',
        name: 'Divine Strike',
        defaultOn: true,
        own: true,
        elements: sub === 'nature',
        hint:
          'Pierwsze trafienie bronią w swojej turze dodaje ' +
          count +
          'k8 · ' +
          (sub === 'nature' ? 'wybrany żywioł' : (damageNames[type] ?? 'typ broni')) +
          '.',
        dice: { count, sides: '8', type, trigger: 'weapon' },
      });
    }
    if (['knowledge', 'light'].includes(sub))
      out.push({
        id: 'potent',
        name: 'Potent Spellcasting',
        hint: 'Modyfikator WIS do obrażeń sztuczek kleryka.',
        defaultOn: true,
      });
  }
  if (p)
    for (const { b, id } of unlocked(p)) {
      if (b.effect !== 'strikeDice') continue;
      const own = b.frequency !== 'every',
        trigger = b.trigger ?? 'weapon',
        sides = b.sides ?? '6';
      out.push({
        id,
        name: b.name,
        own,
        defaultOn: true,
        dice: { count: b.value, type: b.key, trigger, sides },
        hint: [
          { weapon: 'Broń', spell: 'Atak czarem', both: 'Broń lub atak czarem' }[trigger],
          b.value + 'k' + sides,
          damageNames[b.key],
          own ? 'Raz we własnej turze' : 'Każde trafienie',
          b.note,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }
  return out;
}
export function enabledTrait(c: Character, t: HitTrait) {
  return (c.autoTraits?.[t.id] ?? (t.defaultOn ? 'on' : 'off')) !== 'off';
}
