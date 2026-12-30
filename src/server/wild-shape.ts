import { interruptRegrowth } from '../shared/regeneration.js';
import type { Campaign } from '../shared/model.js';

import { modifier, type Character } from '../shared/characters.js';

import { domainPower } from '../shared/domain-powers.js';
import { wildForms } from '../shared/beast-forms.js';

import { classLevel } from '../shared/rule-packs.js';

import { consumeAction, combatLog, isIncapacitated } from './combat-rules.js';

import { RuleError } from './errors.js';

export function revertShape(c: Character, state?: Campaign) {
  const shape = c.wildShape;
  if (!shape) return;
  if (shape.formId === 'element-water') {
    delete c.turnUses.frozen;
    if (state)
      state.combat.effects = state.combat.effects.filter(
        (e) => e.sourceId !== c.id || !e.tags.includes('whelm'),
      );
  }
  Object.assign(c, structuredClone(shape.original));
  c.wildShape = null;
  delete c.turnUses.vortex;
  delete c.turnUses.trample;
  c.revision++;
}

export function wildShape(state: Campaign, c: Character, formId: string) {
  if (!c.hp.current || c.lifeState === 'dead' || isIncapacitated(state, c.id))
    throw new RuleError('Postać nie może teraz zmienić formy.');
  if (formId === 'revert') {
    if (c.wildShape?.itemSource?.startsWith('poly:'))
      throw new RuleError('Ta przemiana musi wygasnąć lub zostać przerwana.');
    if (!c.wildShape) throw new RuleError('Brak aktywnej formy.');
    consumeAction(state, c, 'bonus');
    revertShape(c, state);
    return;
  }

  if (c.wildShape?.itemSource) throw new RuleError('Najpierw zakończ poprzednią przemianę.');
  const moon = domainPower(c, 'moonForms'),
    fast = domainPower(c, 'moonShift'),
    element = formId.startsWith('element-'),
    level =
      (element ? domainPower(c, 'elements')?.rank : (moon?.rank ?? fast?.rank)) ??
      classLevel(c, 'druid'),
    form = wildForms.find((f) => f.id === formId),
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

  if (
    level < 2 ||
    !form ||
    (element ? !domainPower(c, 'elements') : form.cr > max) ||
    (form.swim && level < 4) ||
    (form.fly && level < 8)
  )
    throw new RuleError('Forma przekracza limity CR / ruchu Wild Shape.');

  if (!resource || resource.remaining < (element ? 2 : 1))
    throw new RuleError('Brak użyć Wild Shape.');

  consumeAction(
    state,
    c,
    fast && state.combat.actors.some((a) => a.id === c.id && a.bonus) ? 'bonus' : 'action',
  );
  if (level < 20 || classLevel(c, 'druid') < 20) resource.remaining -= element ? 2 : 1;

  enterForm(state, c, form, Math.max(1, Math.floor(level / 2)) * 60);
}
export function enterForm(
  state: Campaign,
  c: Character,
  form: (typeof wildForms)[number],
  minutes: number,
  itemSource?: string,
) {
  const original = c.wildShape?.original ?? {
    creatureType: c.creatureType,
    abilities: structuredClone(c.abilities),
    armor: structuredClone(c.armor),
    weapons: structuredClone(c.weapons),
    speed: c.speed,
    size: c.size,
    attacksPerAction: c.attacksPerAction,
    flight: structuredClone(c.flight),
  };

  interruptRegrowth(c);
  c.regenerationTimers = undefined;
  delete c.turnUses.vortex;
  delete c.turnUses.trample;
  c.wildShape = {
    formId: form.id,
    name: form.name,
    hp: form.hp,
    maxHP: form.hp,
    remainingMinutes: minutes,
    itemSource,
    original,
  };

  c.creatureType = 'type' in form ? 'elemental' : 'beast';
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
      magical: !itemSource && !!domainPower(c, 'primal'),
      ability: form.ability,
      proficient: false,
      equipped: true,
      attackBonus: form.attack - modifier(c.abilities[form.ability]),
      damage: {
        count: form.dice,
        sides: form.sides,
        bonus: form.damage - modifier(c.abilities[form.ability]),
        type:
          'type' in form ? form.type : ['cat', 'giant-boar'].includes(form.id) ? 'Cięte' : 'Kłute',
      },
      range:
        'range' in form
          ? form.range + ' stóp'
          : ['mammoth', 'elephant'].includes(form.id)
            ? '10 stóp'
            : '5 stóp',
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
      if (!c.wildShape.remainingMinutes) revertShape(c, state);
      else c.revision++;
    }
}
