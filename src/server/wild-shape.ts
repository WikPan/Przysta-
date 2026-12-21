import type { Campaign } from '../shared/model.js';

import { modifier, type Character } from '../shared/characters.js';

import { beastForms } from '../shared/beast-forms.js';

import { classLevel, hasSubclass } from '../shared/rule-packs.js';

import { consumeAction, combatLog, isIncapacitated } from './combat-rules.js';

import { RuleError } from './errors.js';

export function revertShape(c: Character) {
  const shape = c.wildShape;
  if (!shape) return;
  Object.assign(c, structuredClone(shape.original));
  c.wildShape = null;
  c.revision++;
}

export function wildShape(state: Campaign, c: Character, formId: string) {
  if (!c.hp.current || c.lifeState === 'dead' || isIncapacitated(state, c.id))
    throw new RuleError('Postać nie może teraz zmienić formy.');
  if (formId === 'revert') {
    if (!c.wildShape) throw new RuleError('Brak aktywnej formy.');
    consumeAction(state, c, 'bonus');
    revertShape(c);
    return;
  }

  const level = classLevel(c, 'druid'),
    moon = hasSubclass(c, 'moon'),
    form = beastForms.find((f) => f.id === formId),
    resource = c.resources.find((r) => r.id === 'wild-shape');

  const max = moon
    ? level >= 6
      ? Math.floor(level / 3)
      : 1
    : level >= 8
      ? 1
      : level >= 4
        ? 0.5
        : 0.25;

  if (level < 2 || !form || form.cr > max || (form.swim && level < 4) || (form.fly && level < 8))
    throw new RuleError('Forma przekracza limity CR / ruchu Wild Shape.');

  if (!resource?.remaining) throw new RuleError('Brak użyć Wild Shape.');

  consumeAction(state, c, moon ? 'bonus' : 'action');
  resource.remaining--;

  enterForm(state, c, form, Math.max(1, Math.floor(level / 2)) * 60);
}
export function enterForm(
  state: Campaign,
  c: Character,
  form: (typeof beastForms)[number],
  minutes: number,
  itemSource?: string,
) {
  const original = c.wildShape?.original ?? {
    abilities: structuredClone(c.abilities),
    armor: structuredClone(c.armor),
    weapons: structuredClone(c.weapons),
    speed: c.speed,
    size: c.size,
    attacksPerAction: c.attacksPerAction,
    flight: structuredClone(c.flight),
  };

  c.wildShape = {
    formId: form.id,
    name: form.name,
    hp: form.hp,
    maxHP: form.hp,
    remainingMinutes: minutes,
    itemSource,
    original,
  };

  Object.assign(c.abilities, { str: form.str, dex: form.dex, con: form.con });
  c.armor = {
    base: form.ac,
    addDex: false,
    dexCap: null,
    shield: 0,
    bonus: 0,
    category: 'none',
    label: form.name,
  };
  c.speed = form.fly || form.speed;
  c.flight = { active: !!form.fly, expiresRound: null };
  c.size = form.size;
  c.attacksPerAction = itemSource
    ? form.attacks
    : Math.max(form.attacks, original.attacksPerAction);

  c.weapons = [
    {
      id: 'beast-attack',
      name: 'Atak formy',
      ability: form.ability,
      proficient: false,
      equipped: true,
      attackBonus: form.attack - modifier(c.abilities[form.ability]),
      damage: {
        count: form.dice,
        sides: form.sides,
        bonus: form.damage - modifier(c.abilities[form.ability]),
        type: form.id === 'cat' ? 'Cięte' : 'Kłute',
      },
      range: '5 stóp',
    },
  ];

  if (['brown-bear', 'giant-eagle'].includes(form.id))
    c.weapons.push({
      ...c.weapons[0],
      id: 'beast-claws',
      name: form.id === 'brown-bear' ? 'Claws' : 'Talons',
      damage: { count: 2, sides: '6', bonus: 0, type: 'Cięte' },
    });

  c.revision++;
  combatLog(
    state,
    `${c.name}: ${itemSource ? 'Przemiana z przedmiotu' : 'Wild Shape'} → ${form.name}. ${form.notes}`,
    [c.id],
  );
}

export function advanceShapeTime(state: Campaign, minutes: number) {
  for (const c of state.characters)
    if (c.wildShape) {
      c.wildShape.remainingMinutes = Math.max(
        0,
        Math.round((c.wildShape.remainingMinutes - minutes) * 10) / 10,
      );
      if (!c.wildShape.remainingMinutes) revertShape(c);
      else c.revision++;
    }
}
