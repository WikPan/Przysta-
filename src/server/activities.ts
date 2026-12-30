import { attacked, checkHostility } from './attitudes.js';
import { feather } from './travel.js';
import { useMix } from './doses.js';
import { conditionSuppressed } from '../shared/character-extras.js';
import { spendGear } from '../shared/equipment.js';
import { abilityScore } from '../shared/character-extras.js';
import { maneuverDie } from './maneuvers.js';
import type { Campaign } from '../shared/model.js';
import { skillBonus, modifier, type Character } from '../shared/characters.js';
import { classLevel, weaponAttackBudget } from '../shared/rule-packs.js';
import { effectiveSpeed } from '../shared/effects.js';
import { feetDistance } from '../shared/combat.js';
import { rollExpression } from '../shared/dice.js';
import {
  consumeAction,
  addCondition,
  receiveDamage,
  receiveHealing,
  combatLog,
} from './combat-rules.js';
import { damageAdjustment, drawD20, rollReview } from './rules-runtime.js';
import { RuleError } from './errors.js';
export function useItem(
  state: Campaign,
  c: Character,
  key: string,
  die: (s: number) => number,
  targetId = '',
  choice = '',
) {
  const item = c.inventory.find((i) => i.id === key);
  if (!item?.quantity) throw new RuleError('Brak przedmiotu użytkowego.');
  if (item.inactiveDose) throw new RuleError('Mikstura nie ma aktywnego efektu.');
  if (!item.consumable) {
    if (item.category !== 'potion' && !item.tags?.includes('potion'))
      throw new RuleError('Ten przedmiot nie jest użytkowy.');
    consumeAction(state, c, 'action');
    spendGear(c, item);
    c.revision++;
    combatLog(
      state,
      `${c.name}: użyto ${item.name}. ${item.description} Szczególny efekt potwierdza DM.`,
      [c.id],
    );
    return;
  }
  const { kind, rounds = 10, resistance = 'fire' } = item.consumable;
  if (kind === 'mix') {
    if (!item.consumable.mix) throw new RuleError('Brak receptury.');
    return useMix(state, c, item, item.consumable.mix, die, targetId, choice);
  }
  if (kind !== 'healing' && kind !== 'temp') {
    consumeAction(state, c, item.consumable.cost);
    spendGear(c, item);
    c.revision++;
    addCondition(state, c.id, kind, item.name, c.id, null, rounds, null, 10, 'end', [
      'potion',
      ...(kind === 'invisible' ? ['break-action'] : []),
      ...(kind === 'resistance' ? ['resist-' + resistance] : []),
    ]);
    combatLog(state, c.name + ' · ' + item.name + ' · ' + rounds + ' rund', [c.id]);
    return;
  }
  const roll = rollExpression(item.consumable.expression, die);
  consumeAction(state, c, item.consumable.cost);
  spendGear(c, item);
  if (item.consumable.kind === 'healing') receiveHealing(state, c, roll.result);
  else if (roll.result > c.hp.temp) {
    delete c.hp.tempSource;
    c.hp.temp = roll.result;
  }
  c.revision++;
  combatLog(state, `${c.name}: użyto ${item.name} (${roll.result}).`, [c.id], {
    ...roll,
    mode: 'normal',
    label: `${item.name} · ${item.consumable.kind === 'healing' ? 'leczenie' : 'tymczasowe HP'}`,
  });
}
export function specialAction(
  state: Campaign,
  c: Character,
  key: string,
  cost: 'action' | 'bonus' | 'haste',
  targetIds: string[],
  d20: () => number,
  reactionTo = '',
  die: (s: number) => number = () => 1,
  standing = true,
  fallFeet = 0,
) {
  if (key === 'fall') {
    const token = state.scene.tokens.find((t) => t.id === c.id);
    if (!fallFeet || state.combat.pendingMovement)
      throw new RuleError('Podaj wysokość i zakończ oczekujący ruch.');
    if (feather(state, c, fallFeet)) {
      state.combat.revision++;
      return;
    }
    const n = Math.min(20, Math.floor(fallFeet / 10)),
      dice = Array.from({ length: n }, () => die(6)),
      raw = dice.reduce((a, b) => a + b, 0);
    const damage = damageAdjustment(c, raw, 'bludgeoning');
    if (token) {
      token.altitude = 0;
      token.naturalFlight = false;
      token.flying = c.flight.active;
      token.revision++;
    }
    combatLog(
      state,
      c.name +
        ' · upadek z ' +
        fallFeet +
        ' stóp · ' +
        damage.amount +
        ' obrażeń obuchowych' +
        (damage.reason ? ' · ' + damage.reason : ''),
      [c.id],
      n
        ? {
            label: 'Upadek · ' + fallFeet + ' stóp',
            mode: 'normal',
            dice,
            bonus: 0,
            result: raw,
            formula: n + 'd6',
            groups: [{ label: 'Upadek', sides: 6, dice, bonus: 0, sign: 1 }],
          }
        : undefined,
    );
    if (damage.amount > 0) {
      receiveDamage(state, c, damage.amount, d20);
      if (c.lifeState !== 'dead') addCondition(state, c.id, 'prone', 'Upadek', c.id, null, 0);
    }
    state.combat.revision++;
    return;
  }
  if (['ki-dash', 'ki-disengage', 'ki-dodge', 'ki-flurry'].includes(key)) {
    const pool = c.resources.find((r) => r.id === 'ki'),
      a = state.combat.actors.find((a) => a.id === c.id);
    if (!pool?.remaining || classLevel(c, 'monk') < 2 || !state.combat.active || !a)
      throw new RuleError('Technika wymaga Ki i aktywnej walki.');
    if (key === 'ki-flurry' && !a.attackAction) throw new RuleError('Najpierw wykonaj akcję Atak.');
    consumeAction(state, c, 'bonus');
    pool.remaining--;
    c.revision++;
    if (key === 'ki-flurry') a.flurryRemaining = 2;
    if (key === 'ki-dash' || key === 'ki-disengage') a.windStep = true;
    if (key === 'ki-dash')
      a.extraMovement = (a.extraMovement ?? 0) + effectiveSpeed(c, state.combat);
    if (key === 'ki-dodge' || key === 'ki-disengage')
      addCondition(
        state,
        c.id,
        key === 'ki-dodge' ? 'dodging' : 'disengaged',
        key === 'ki-dodge' ? 'Patient Defense' : 'Step of the Wind',
        c.id,
        null,
        1,
      );
    combatLog(
      state,
      c.name +
        ' · ' +
        (key === 'ki-flurry'
          ? 'Flurry of Blows · dwa ciosy'
          : key === 'ki-dodge'
            ? 'Patient Defense'
            : key === 'ki-dash'
              ? 'Step of the Wind · sprint'
              : 'Step of the Wind · odskok') +
        ' · Ki ' +
        pool.remaining +
        '/' +
        pool.max,
      [c.id],
    );
    return;
  }
  if (key === 'jump' || key === 'jump-cancel') {
    if (
      key === 'jump' &&
      (!c.hp.current ||
        c.lifeState === 'dead' ||
        state.combat.effects.some(
          (e) =>
            e.actorId === c.id &&
            !conditionSuppressed(c, e) &&
            [
              'incapacitated',
              'paralyzed',
              'stunned',
              'unconscious',
              'grappled',
              'restrained',
            ].includes(e.condition),
        ))
    )
      throw new RuleError('Stan postaci uniemożliwia skok.');
    consumeAction(state, c, 'free');
    c.jumpMode = key === 'jump' ? { standing } : null;
    c.revision++;
    combatLog(
      state,
      `${c.name}: ${c.jumpMode ? 'przygotowano skok — przeciągnij token' : 'anulowano skok'}. Skok zużywa ruch, bez osobnej akcji.`,
      [c.id],
    );
    return;
  }
  if (key === 'parry') {
    const parent = state.chat.find((e) => e.id === reactionTo),
      action = parent?.action,
      caster = state.characters.find((c) => c.id === action?.characterId),
      w = caster?.weapons.find((w) => w.id === action?.sourceId);
    if (
      !action ||
      !action.reactionOpen ||
      action.sourceType !== 'weapon' ||
      !action.targets?.some((t) => t.id === c.id && !t.applied) ||
      !w ||
      w.ammunition ||
      Number(w.range.match(/\d+/)?.[0] ?? 5) > 10 ||
      action.reductions?.[c.id] !== undefined
    )
      throw new RuleError('Parry wymaga nierozliczonego trafienia bronią wręcz.');
    const r = maneuverDie(c, 'Parry', die);
    consumeAction(state, c, 'reaction');
    const amount = Math.max(0, r.roll() + modifier(abilityScore(c, 'dex')));
    action.reductions = { ...action.reductions, [c.id]: amount };
    combatLog(state, `${c.name}: Parry — redukcja obrażeń o ${amount}.`, [c.id]);
    return;
  }
  if (key === 'rally') {
    const target = state.characters.find((t) => t.id === targetIds[0]),
      a = state.scene.tokens.find((t) => t.id === c.id),
      b = state.scene.tokens.find((t) => t.id === target?.id);
    if (
      !target ||
      target.id === c.id ||
      !a ||
      !b ||
      feetDistance(a, b, state.scene.grid.size) > 60.01
    )
      throw new RuleError(
        'Rally wymaga sojusznika, który widzi lub słyszy wojownika (potwierdza DM).',
      );
    const d = maneuverDie(c, 'Rally', die);
    consumeAction(state, c, 'bonus');
    const amount = Math.max(0, d.roll() + modifier(abilityScore(c, 'cha')));
    if (amount > target.hp.temp) {
      delete target.hp.tempSource;
      target.hp.temp = amount;
    }
    target.revision++;
    combatLog(state, `${c.name}: Rally → ${target.name}: ${amount} THP.`, [c.id, target.id]);
    return;
  }
  if (key === 'stabilize') {
    const t = state.characters.find((t) => t.id === targetIds[0]),
      a = state.scene.tokens.find((t) => t.id === c.id),
      b = state.scene.tokens.find((p) => p.id === t?.id);
    if (
      !t ||
      t.hp.current ||
      t.lifeState === 'dead' ||
      !a ||
      !b ||
      feetDistance(a, b, state.scene.grid.size) > 5.01
    )
      throw new RuleError('Wybierz żywą postać z 0 HP w zasięgu dotyku.');
    consumeAction(state, c, 'action');
    const roll = d20() + skillBonus(c, 'medicine');
    if (roll >= 10) {
      t.deathSaves = { successes: 0, failures: 0, stable: true, lastTurn: '' };
      t.revision++;
    }
    combatLog(state, `${c.name}: stabilizacja ${t.name} · Medycyna ${roll} / DC 10.`, [c.id, t.id]);
    return;
  }
  if (key === 'hex-move') {
    const con = state.combat.concentrations.find(
        (co) => co.actorId === c.id && co.spellId === 'hex',
      ),
      old = con?.targetIds.map((id) => state.characters.find((c) => c.id === id)),
      target = state.characters.find((c) => c.id === targetIds[0]),
      origin = state.scene.tokens.find((t) => t.id === c.id),
      to = state.scene.tokens.find((t) => t.id === target?.id);
    if (
      !con ||
      !old?.some((c) => c && c.hp.current === 0) ||
      !target ||
      !origin ||
      !to ||
      feetDistance(origin, to, state.scene.grid.size) > 90.01
    )
      throw new RuleError(
        'Hex można przenieść na cel w zasięgu 90 stóp po spadku poprzedniego celu do 0 HP.',
      );
    consumeAction(state, c, 'bonus');
    state.combat.effects = state.combat.effects.filter(
      (e) => !(e.concentrationId === con.id && e.condition === 'hexed'),
    );
    addCondition(state, target.id, 'hexed', 'Hex', c.id, con.id);
    con.targetIds = [target.id];
    combatLog(state, `${c.name}: przeniesiono Hex na ${target.name}, bez kolejnego slotu.`, [
      c.id,
      target.id,
    ]);
    return;
  }
  const actor = state.combat.actors.find((a) => a.id === c.id),
    allowed = [
      'dash',
      'disengage',
      'hide',
      'dodge',
      'help',
      'ready',
      'search',
      'grapple',
      'shove',
      'shield-shove',
      'talk',
      'use-object',
    ];
  const shield = key === 'shield-shove';
  if (shield || ['grapple', 'shove'].includes(key)) checkHostility(state, c.id, targetIds[0]);
  if (shield) {
    if (
      !c.progression?.feats.includes('shield-master') ||
      !(
        c.armor.shield > 0 ||
        c.inventory.some(
          (i) =>
            i.equipped && i.quantity > 0 && i.bonuses?.some((b) => b.enabled && b.id === 'shield'),
        )
      ) ||
      !actor?.attackAction ||
      state.combat.currentId !== c.id
    )
      throw new RuleError('Shield Master wymaga tarczy i akcji Atak w tej turze.');
    cost = 'bonus';
  }
  if (!allowed.includes(key)) throw new RuleError('Nieznana akcja specjalna.');
  if (
    cost === 'bonus' &&
    !shield &&
    !(classLevel(c, 'rogue') >= 2 && ['dash', 'disengage', 'hide'].includes(key))
  )
    throw new RuleError('Brak zdolności pozwalającej użyć tego jako bonus akcji.');
  if (cost === 'haste') {
    if (
      !actor?.hasteAction ||
      state.combat.currentId !== c.id ||
      !['dash', 'disengage', 'hide', 'use-object'].includes(key)
    )
      throw new RuleError('Ta akcja nie korzysta z Haste.');
    actor.hasteAction = false;
  } else {
    if (
      ['grapple', 'shove'].includes(key) &&
      actor &&
      !actor.action &&
      (!actor.attackAction || actor.attacks <= 0)
    )
      throw new RuleError(
        'Grapple i Shove zastępują zwykły atak; dodatkowa akcja Haste ich nie umożliwia.',
      );
    consumeAction(
      state,
      c,
      ['grapple', 'shove'].includes(key) ? 'weapon' : cost,
      undefined,
      c.progression ? weaponAttackBudget(c) : undefined,
    );
  }
  if (key === 'help') {
    const from = state.scene.tokens.find((t) => t.id === c.id),
      target = state.scene.tokens.find((t) => t.id === targetIds[0]);
    if (
      !from ||
      !target ||
      target.id === c.id ||
      feetDistance(from, target, state.scene.grid.size) > 5.01
    )
      throw new RuleError('Help w ataku: wybierz przeciwnika w zasięgu 5 stóp.');
    state.combat.help = [
      ...(state.combat.help ?? []).filter((h) => h.helperId !== c.id),
      { helperId: c.id, targetId: target.id },
    ];
  }
  const duration = state.combat.active ? 1 : 0;
  if (key === 'dash' && actor)
    actor.extraMovement = (actor.extraMovement ?? 0) + effectiveSpeed(c, state.combat);
  if (['disengage', 'dodge'].includes(key))
    addCondition(
      state,
      c.id,
      key === 'dodge' ? 'dodging' : 'disengaged',
      key === 'dodge' ? 'Dodge' : 'Disengage',
      c.id,
      null,
      duration,
    );
  if (['hide', 'search', 'talk'].includes(key)) {
    const skill = key === 'hide' ? 'stealth' : key === 'search' ? 'perception' : 'persuasion',
      draw = drawD20(state, c, 'ability', d20),
      bonus = skillBonus(c, skill);
    combatLog(state, `${c.name}: ${key}.`, [c.id], {
      label:
        key === 'hide'
          ? 'Hide · Skradanie'
          : key === 'search'
            ? 'Search · Percepcja'
            : 'Rozmowa · Perswazja',
      mode: 'normal',
      dice: draw.dice,
      bonus,
      result: draw.natural + bonus,
      review: rollReview(state, c, 'ability', draw.natural, draw.dice, draw.replacement),
    });
  }
  if (shield || ['grapple', 'shove'].includes(key)) {
    const target = state.characters.find((t) => t.id === targetIds[0]),
      from = state.scene.tokens.find((t) => t.id === c.id),
      to = state.scene.tokens.find((t) => t.id === target?.id);
    if (
      !target ||
      !from ||
      !to ||
      target.id === c.id ||
      feetDistance(from, to, state.scene.grid.size) > 5.01
    )
      throw new RuleError('Wybierz cel w zasięgu 5 stóp.');
    attacked(state, c.id, target.id);
    const left = d20(),
      right = d20(),
      attack = left + skillBonus(c, 'athletics'),
      defense = right + Math.max(skillBonus(target, 'athletics'), skillBonus(target, 'acrobatics'));
    combatLog(
      state,
      `${c.name}: ${key} przeciw ${target.name} — ${attack} vs ${defense}; ${attack > defense ? 'sukces' : 'porażka'}. Rozmiar, wolną dłoń i wyjątki potwierdza DM.`,
      [c.id, target.id],
      {
        mode: 'normal',
        dice: [left, right],
        bonus: 0,
        result: attack,
        detail: `Atak ${left} + ${skillBonus(c, 'athletics')}; obrona ${right} + ${defense - right}`,
      },
    );
    if (attack > defense)
      addCondition(
        state,
        target.id,
        key === 'grapple' ? 'grappled' : 'prone',
        key === 'grapple' ? 'Grapple' : 'Shove · prone',
        c.id,
        null,
        0,
      );
  }
  combatLog(
    state,
    `${c.name}: ${key}${cost === 'haste' ? ' · akcja Haste' : cost === 'bonus' ? ' · bonus akcja' : ' · akcja'}.`,
    [c.id],
  );
}
