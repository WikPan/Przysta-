import { maneuverDie } from './maneuvers.js';
import { feetDistance } from '../shared/combat.js';
import { randomUUID } from 'node:crypto';
import { domainPower, domainDistance as distance, type Power } from '../shared/domain-powers.js';
import { abilityScore, bonusTotal, immunityReason } from '../shared/character-extras.js';
import {
  blankCharacter,
  modifier,
  proficiency,
  saveBonus,
  type Character as C,
} from '../shared/characters.js';
import type { Campaign as S, Identity, ChatEntry } from '../shared/model.js';
import { snapPosition } from '../shared/model.js';
import { petForms } from '../shared/oaths.js';
import { beastForms } from '../shared/beast-forms.js';
import { hasEffect, effectiveSpeed } from '../shared/effects.js';
import { protectedTypes, crossesWall } from '../shared/utility-powers.js';
import { defensiveAura } from '../shared/ward-rules.js';
import {
  endConcentration,
  addCondition,
  combatLog,
  consumeAction,
  isIncapacitated,
  receiveHealing,
  receiveDamage,
  applyMovementZones,
} from './combat-rules.js';
import { addToken } from './character-management.js';
import { performAction, sheetActionSchema } from './character-actions.js';
import { resumeAutomatic } from './action-workflow.js';
import { damageAdjustment, drawD20 } from './rules-runtime.js';
import { RuleError } from './errors.js';
import { luckBonus, rollMode } from './origin-rules.js';
type Die = (n: number) => number;
const token = (s: S, c: C) => s.scene.tokens.find((t) => t.id === c.id);
export const tagged = (s: S, c: C, key: string) =>
  s.combat.effects.find((e) => e.actorId === c.id && e.tags.includes('domain-' + key));
export const friend = (s: S, a: C, b: C) =>
  a === b ||
  a.ownerId === b.ownerId ||
  [a, b].every(
    (c) =>
      token(s, c)?.kind === 'hero' ||
      (c.summon && s.scene.tokens.some((t) => t.id === c.summon!.parentId && t.kind === 'hero')),
  );
export function aura(s: S, t: C, id: string) {
  return s.characters.some((c) => {
    const x = domainPower(c, id);
    return (
      x &&
      c.hp.current > 0 &&
      !c.plane &&
      !hasEffect(s.combat, c.id, 'unconscious', c) &&
      friend(s, c, t) &&
      distance(s, c.id, t.id) <= x.range + 0.01
    );
  });
}
export const pure = (c: C, a?: C) =>
  !!domainPower(c, 'purity') && !!a && protectedTypes.includes(a.creatureType);
export const marked = (s: S, c: C, t: C) =>
  !!t.hp.current &&
  !hasEffect(s.combat, t.id, 'unconscious', t) &&
  s.combat.effects.some(
    (e) => e.actorId === t.id && e.sourceId === c.id && e.tags.includes('domain-vow'),
  );
export function elderNear(s: S, c: C, t: C) {
  return (
    !!tagged(s, c, 'elder') &&
    !friend(s, c, t) &&
    distance(s, c.id, t.id) <= (domainPower(c, 'elder')?.range ?? 10) + 0.01
  );
}
function need(v: unknown, msg = 'Wybierz prawidłowy cel.'): asserts v {
  if (!v) throw new RuleError(msg);
}
function judge(
  s: S,
  c: C,
  t: C,
  key: string,
  attr: 'wis' | 'str' | 'dex',
  d20: () => number,
  die: Die,
) {
  const dc =
    8 + proficiency(c) + modifier(abilityScore(c, 'cha')) + c.spellBonus + bonusTotal(c, 'spellDC');
  const adv = !!domainPower(t, 'steelWill') && ['abjureEnemy', 'angel'].includes(key);
  const dis =
    (key === 'abjureEnemy' && ['fiend', 'undead'].includes(t.creatureType)) || elderNear(s, c, t);
  const mode = rollMode(s, t, adv === dis ? 'normal' : adv ? 'advantage' : 'disadvantage');
  const n =
    drawD20(s, t, 'save', d20, mode === 'normal' ? 1 : 2, mode).natural +
    saveBonus(t, attr) +
    defensiveAura(s, t) +
    luckBonus(s, t, false, die);
  combatLog(
    s,
    t.name +
      ' · ' +
      attr.toUpperCase() +
      ' ' +
      n +
      ' / ST ' +
      dc +
      (n >= dc ? ' · sukces' : ' · porażka'),
    [t.id, c.id],
  );
  return { success: n >= dc, dc };
}
export const companion = (s: S, c: C) =>
  s.characters.find((t) => t.summon?.beastBond && t.summon.parentId === c.id);
function syncPet(c: C, t: C) {
  const f = beastForms.find((f) => f.id === t.summon?.beastBond),
    x = domainPower(c, 'companion');
  if (!f || !x) return;
  const pb = proficiency(c),
    hp = Math.max(x.rank * 4, f.hp);
  t.hp.current = Math.min(hp, t.hp.current + (t.hp.current ? Math.max(0, hp - t.hp.max) : 0));
  t.hp.max = hp;
  t.armor.base = f.ac + pb;
  t.modifiers = t.modifiers.filter((m) => !m.id.startsWith('beast-training-'));
  for (const skill of [
    'perception',
    ...(['wolf', 'panther', 'cat'].includes(f.id) ? ['stealth'] : []),
  ]) {
    t.skillRanks[skill] = 1;
    t.modifiers.push({
      id: 'beast-training-' + skill,
      target: 'skill:' + skill,
      label: 'Więź z bestią',
      enabled: true,
      note: 'Biegłość opiekuna',
      value: pb,
    });
  }
  t.attacksPerAction = domainPower(c, 'furyPet') ? 2 : 1;
  const w = t.weapons.find((w) => w.id === 'beast-bite');
  if (w) {
    w.magical = !!domainPower(c, 'training');
    w.attackBonus = f.attack + pb - modifier(t.abilities[f.ability]);
    w.damage.bonus = f.damage + pb - modifier(t.abilities[f.ability]);
  }
}
function bond(s: S, c: C, choice: string, targets: C[]) {
  const pet = companion(s, c);
  if (!pet) {
    const f = beastForms.find((v) => v.id === choice && petForms.includes(v.id));
    need(
      !s.combat.active && f && s.characters.length < 50,
      'Poza walką wybierz bestię po ustanowieniu więzi.',
    );
    const t = blankCharacter(randomUUID(), c.ownerId, f.name + ' · ' + c.name.slice(0, 30));
    t.className = 'Towarzysz';
    t.creatureType = 'beast';
    t.size = f.size;
    t.speed = f.fly || f.speed;
    t.summon = {
      parentId: c.id,
      controllerId: c.ownerId,
      beastBond: f.id,
      initiativeMode: 'after-owner',
      expiresOn: 'dismiss',
    };
    Object.assign(t.abilities, { str: f.str, dex: f.dex, con: f.con });
    t.hp = { current: f.hp, max: f.hp, temp: 0 };
    t.armor.addDex = false;
    t.weapons = [
      {
        id: 'beast-bite',
        name: 'Atak bestii',
        ability: f.ability,
        proficient: false,
        equipped: true,
        attackBonus: 0,
        damage: {
          count: f.dice,
          sides: f.sides,
          bonus: 0,
          type: f.id === 'cat' ? 'Cięte' : 'Kłute',
        },
        range: '5 stóp',
      },
    ];
    t.pinned = ['weapon:beast-bite'];
    t.flight.active = !!f.fly;
    syncPet(c, t);
    s.characters.push(t);
    addToken(s, t, 'creature', c.id);
    const pos = token(s, t)!,
      src = token(s, c)!,
      size = s.scene.grid.size;
    const place = [1, -1, 0]
      .flatMap((dx) =>
        [0, 1, -1].map((dy) =>
          snapPosition({ x: src.x + dx * size, y: src.y + dy * size }, s.scene),
        ),
      )
      .find(
        (p) =>
          !s.scene.tokens.some((v) => v !== pos && Math.hypot(v.x - p.x, v.y - p.y) < size - 0.01),
      );
    need(place, 'Brak wolnego miejsca obok postaci.');
    Object.assign(pos, place);
    combatLog(s, c.name + ' · więź z bestią · ' + f.name, [c.id, t.id]);
    return;
  }
  need(
    s.combat.active &&
      s.combat.actors.some((a) => a.id === pet.id) &&
      pet.hp.current &&
      !isIncapacitated(s, pet.id),
    'Dodaj zdrowego towarzysza do walki.',
  );
  need(
    ['attack', 'help', 'disengage', 'dash'].includes(choice) && !pet.summon!.order,
    'Wybierz jeden rozkaz na turę.',
  );
  if (choice === 'help')
    need(
      targets.length === 1 && targets[0] !== pet && distance(s, pet.id, targets[0].id) <= 5.01,
      'Wskaż cel do 5 stóp od towarzysza.',
    );
  const actor = s.combat.actors.find((a) => a.id === c.id)!;
  consumeAction(
    s,
    c,
    choice !== 'attack' && domainPower(c, 'training') && actor?.bonus ? 'bonus' : 'action',
  );
  if (choice === 'attack' && c.attacksPerAction > 1) {
    actor.attackAction = true;
    actor.attacks = 1;
  }
  pet.summon!.order = choice;
  if (choice === 'help') pet.domainTargets.help = targets[0].id;
  syncPet(c, pet);
  pet.revision++;
  combatLog(s, c.name + ' · rozkaz · ' + choice, [c.id, pet.id]);
}
export function oathTurn(s: S, c: C, d20: () => number, die: Die) {
  for (const a of s.characters) {
    for (const k of [
      'sweepTarget',
      'sweepType',
      'sweepRoll',
      'riposte',
      'commandDie',
      'maneuverStep',
      'footwork',
      'retaliate',
      'opportunist',
      'openTechnique',
      'trickHand',
      'shadowStep',
      'chargeStep',
      'palmHit',
      'wolfHit',
      'fangs',
      'slayer',
      'hordeFirst',
      'hordeWeapon',
      'hordeSpent',
      'giantKiller',
      'soulStrike',
      'tide',
      'tideWeapon',
      'avengerStep',
      'multiDefense',
    ])
      delete a.turnUses[k];
  }
  if (c.summon?.beastBond) {
    const owner = s.characters.find((v) => v.id === c.summon!.parentId);
    if (
      owner &&
      owner.hp.current &&
      c.hp.current &&
      !isIncapacitated(s, c.id) &&
      !isIncapacitated(s, owner.id)
    ) {
      syncPet(owner, c);
      const actor = s.combat.actors.find((a) => a.id === c.id)!,
        order = c.summon.order;
      if (order !== 'attack') {
        actor.action = false;
        actor.attacks = 0;
        actor.attackAction = false;
        if (order === 'dash') actor.extraMovement = effectiveSpeed(c, s.combat);
        else if (order === 'help' && distance(s, c.id, c.domainTargets.help) <= 5.01)
          s.combat.help = [
            ...(s.combat.help ?? []),
            { helperId: c.id, targetId: c.domainTargets.help },
          ];
        else
          addCondition(
            s,
            c.id,
            order === 'disengage' ? 'disengaged' : 'dodging',
            order === 'disengage' ? 'Odskok' : 'Unik',
            c.id,
            null,
            1,
          );
      }
    }
    delete c.summon.order;
  }
  const binding = s.combat.effects.find(
    (e) => e.actorId === c.id && e.tags.includes('vine-hit') && e.concentrationId,
  );
  if (binding && c.hp.current) {
    const dice = Number(binding.tags.find((t) => t.startsWith('dice-'))?.slice(5)) || 1;
    const dmg = damageAdjustment(
      c,
      Array.from({ length: dice }, () => die(6)).reduce((a, b) => a + b),
      'piercing',
      true,
      false,
      aura(s, c, 'wardAura'),
    ).amount;
    receiveDamage(s, c, dmg, d20);
    combatLog(s, 'Ensnaring Strike · ' + dmg, [c.id]);
  }
  if (tagged(s, c, 'elder') && c.lifeState !== 'dead') receiveHealing(s, c, 10);
  pulseOaths(s, c, d20, die);
}
type Point = { x: number; y: number };
export function pulseOaths(
  s: S,
  c: C,
  d20: () => number,
  die: Die,
  step?: { from: Point; to: Point },
) {
  for (const a of s.characters) {
    if (!a.hp.current || a.plane || friend(s, a, c) || !c.hp.current || c.plane) continue;
    if (step && !tagged(s, a, 'angel')) continue;
    const anchor = token(s, a);
    const dist = (pt: Point) =>
      anchor ? feetDistance(anchor, { ...token(s, c), ...pt }, s.scene.grid.size) : Infinity;
    if (step && dist(step.from) <= (domainPower(a, 'angel')?.range ?? 30) + 0.01) continue;
    const d = step ? dist(step.to) : distance(s, a.id, c.id);
    if (!step && tagged(s, a, 'nimbus') && d <= (domainPower(a, 'nimbus')?.range ?? 30) + 0.01) {
      receiveDamage(s, c, 10, d20, 'radiant', false, true);
      combatLog(s, 'Holy Nimbus → ' + c.name + ' · 10 blasku przed odpornością', [a.id, c.id]);
    }
    if (
      c.hp.current &&
      tagged(s, a, 'angel') &&
      d <= (domainPower(a, 'angel')?.range ?? 30) + 0.01 &&
      !s.combat.effects.some(
        (e) => e.sourceId === a.id && e.actorId === c.id && e.tags.includes('angel-tested'),
      )
    ) {
      const ok = judge(s, a, c, 'angel', 'wis', d20, die).success;
      addCondition(s, c.id, 'domain', 'Avenging Angel · test', a.id, null, 600, null, 10, 'end', [
        'angel-tested',
        'domain-angel-check',
      ]);
      if (!ok)
        addCondition(s, c.id, 'frightened', 'Avenging Angel', a.id, null, 10, null, 10, 'end', [
          'angel-fear',
        ]);
    }
  }
}
export function attackResult(
  s: S,
  action: NonNullable<ChatEntry['action']>,
  target: C,
  hit: boolean,
) {
  const a = s.characters.find((t) => t.id === action.characterId);
  if (!a || !s.combat.active) return;
  if (!hit && action.melee) target.turnUses.riposte = a.id;
  if (hit && action.maneuver === 'Maneuvering Attack') a.turnUses.maneuverStep = target.id;
  if (hit && action.maneuver === 'Distracting Strike')
    addCondition(s, target.id, 'domain', 'Distracting Strike', a.id, null, 1, null, 10, 'end', [
      'distracted',
    ]);
  if (hit) {
    if (action.sourceType === 'weapon' && domainPower(a, 'eldStrike'))
      addCondition(s, target.id, 'domain', 'Eldritch Strike', a.id, null, 2, null, 10, 'end', [
        'eld-strike',
      ]);
    if (
      action.melee &&
      a.rage.active &&
      a.domainTargets.attuneSpirit === 'Wilk' &&
      !['huge', 'gargantuan'].includes(target.size)
    )
      a.turnUses.wolfHit = target.id;
    if (action.sourceId === 'ki-strike') a.turnUses.openTechnique = target.id;
    if (['ki-strike', 'unarmed', 'unarmed-strike'].includes(action.sourceId))
      a.turnUses.palmHit = target.id;
    for (const monk of s.characters)
      if (
        monk !== a &&
        monk !== target &&
        domainPower(monk, 'opportunist') &&
        distance(s, monk.id, target.id) <= domainPower(monk, 'opportunist')!.range + 0.01
      )
        monk.turnUses.opportunist = target.id;
  }
  if (hit && domainPower(target, 'multiDefense') && s.combat.currentId === a.id)
    target.turnUses.multiDefense = a.id;
  if (hit && action.attackTags?.includes('opportunity') && domainPower(a, 'avengerStep'))
    a.turnUses.avengerStep = 'ready';
  if (
    action.sourceType === 'weapon' &&
    s.combat.currentId === a.id &&
    domainPower(a, 'horde') &&
    !a.turnUses.hordeSpent
  ) {
    a.turnUses.hordeFirst = target.id;
    a.turnUses.hordeWeapon = action.sourceId;
  }
  if (
    ['large', 'huge', 'gargantuan'].includes(a.size) &&
    domainPower(target, 'giantKiller') &&
    distance(s, a.id, target.id) <= domainPower(target, 'giantKiller')!.range + 0.01
  )
    target.turnUses.giantKiller = a.id;
  if (
    !hit &&
    action.melee &&
    action.sourceType === 'weapon' &&
    domainPower(target, 'tide') &&
    !friend(s, a, target)
  ) {
    target.turnUses.tide = a.id;
    target.turnUses.tideWeapon = action.sourceId;
  }
  for (const owner of s.characters)
    if (domainPower(owner, 'soulStrike') && marked(s, owner, a)) owner.turnUses.soulStrike = a.id;
}
export function useOath(
  s: S,
  person: Identity,
  c: C,
  x: Power & { rank: number },
  targets: C[],
  choice: string,
  points: { x: number; y: number }[],
  d20: () => number,
  die: Die,
  pay: (cost: 'action' | 'bonus' | 'reaction' | 'free') => void,
) {
  const key = x.id,
    id = c.id,
    t = targets[0],
    rounds = x.rounds ?? 10;
  need(c.hp.current && !c.plane && !isIncapacitated(s, id), 'Postać nie może działać.');
  const clear = () => {
    s.combat.effects = s.combat.effects.filter(
      (e) => e.sourceId !== id || !e.tags.includes('domain-' + key),
    );
  };
  const mark = (
    a: C,
    condition: 'domain' | 'frightened' | 'restrained' | 'flying',
    tags: string[] = [],
    duration = rounds,
  ) =>
    addCondition(s, a.id, condition, x.name, id, null, duration, null, 10, 'end', [
      'domain-' + key,
      ...tags,
    ]);
  if (key === 'companion') {
    bond(s, c, choice, targets);
    c.revision++;
    return;
  }
  if (key === 'sacredWeapon' && choice === 'end' && tagged(s, c, key)) {
    clear();
    delete c.domainTargets.sacredWeapon;
    c.revision++;
    return;
  }
  if (key === 'sacredWeapon') {
    need(
      c.weapons.some((w) => w.equipped && w.id === choice),
      'Wybierz wyposażoną broń.',
    );
    pay('action');
    clear();
    mark(c, 'domain', ['light-spell']);
    c.domainTargets.sacredWeapon = choice;
    return;
  }
  if (['nimbus', 'elder', 'angel'].includes(key)) {
    pay('action');
    clear();
    mark(
      c,
      key === 'angel' ? 'flying' : 'domain',
      key === 'nimbus' ? ['nimbus'] : [],
      x.rounds ?? (key === 'angel' ? 600 : 10),
    );
    if (key === 'angel') c.flight.active = true;
    return;
  }
  if (['turnUnholy', 'turnFaithless'].includes(key)) {
    const types = key === 'turnUnholy' ? ['undead', 'fiend'] : ['fey', 'fiend'];
    need(
      targets.length && targets.every((a) => a !== c && types.includes(a.creatureType)),
      'Wskaż tylko istoty właściwego typu.',
    );
    pay('action');
    for (const a of targets)
      if (!judge(s, c, a, key, 'wis', d20, die).success)
        mark(a, 'domain', ['turn-away', 'break-damage']);
    return;
  }
  if (['vow', 'natureWrath', 'abjureEnemy'].includes(key)) {
    need(targets.length === 1 && t !== c);
    need(
      !hasEffect(s.combat, c.id, 'blinded', c) && !hasEffect(s.combat, t.id, 'invisible', t),
      'Wybierz widoczny cel.',
    );
    if (key === 'vow') {
      pay('bonus');
      clear();
      mark(t, 'domain');
      return;
    }
    if (key === 'natureWrath') {
      const attr = choice === 'dex' ? 'dex' : 'str';
      pay('action');
      const save = judge(s, c, t, key, attr, d20, die);
      if (!save.success)
        addCondition(s, t.id, 'restrained', x.name, id, null, x.rounds ?? 0, attr, save.dc, 'end', [
          'domain-natureWrath',
          'magical',
        ]);
      return;
    }
    need(!immunityReason(t, 'frightened'), 'Cel jest odporny na strach.');
    pay('action');
    const ok = judge(s, c, t, key, 'wis', d20, die).success;
    mark(t, ok ? 'domain' : 'frightened', ['break-damage', ok ? 'abjure-half' : 'abjure-stop']);
    return;
  }
  if (key === 'avengerStep') {
    const a = token(s, c)!;
    need(
      c.turnUses.avengerStep &&
        points.length === 1 &&
        !hasEffect(s.combat, id, 'restrained', c) &&
        !hasEffect(s.combat, id, 'grappled', c),
      'Najpierw traf atakiem okazyjnym.',
    );
    const p = snapPosition(points[0], s.scene);
    need(
      !crossesWall(s, a, p) &&
        (Math.hypot(p.x - a.x, p.y - a.y) * 5) / s.scene.grid.size <=
          effectiveSpeed(c, s.combat) / 2 + 0.01 &&
        !s.scene.tokens.some((b) => b !== a && b.x === p.x && b.y === p.y),
      'Nieprawidłowe przesunięcie.',
    );
    applyMovementZones(s, id, a, p, !!a.flying);
    Object.assign(a, p);
    a.revision++;
    delete c.turnUses.avengerStep;
    return;
  }
  const multi = key === 'whirlwind' || key === 'volley';
  need(s.combat.phase !== 'initiative' && !s.combat.pendingMovement, 'Dokończ inicjatywę i ruch.');
  need(
    s.combat.active &&
      [
        'riposte',
        'opportunist',
        'retaliate',
        'horde',
        'giantKiller',
        'soulStrike',
        'tide',
        'volley',
        'whirlwind',
      ].includes(key),
    'Wymagana walka i aktywna zdolność.',
  );
  const reaction = !multi && key !== 'horde';
  const source = s.characters.find((a) => a.id === c.turnUses[key]);
  const attacker = key === 'tide' ? source : c;
  need(
    attacker && attacker.hp.current && !isIncapacitated(s, attacker.id),
    'Brak dostępnego napastnika.',
  );
  const weapon = attacker.weapons.find(
    (w) =>
      w.equipped &&
      w.id ===
        (key === 'horde'
          ? c.turnUses.hordeWeapon
          : key === 'tide'
            ? c.turnUses.tideWeapon
            : choice),
  );
  need(weapon, 'Wybierz broń lub wykonaj wymagany atak.');
  const ranged = !!(weapon.ranged || weapon.ammunition);
  if (multi) {
    if (weapon.ammunition)
      need(
        c.inventory
          .filter((i) => i.ammo?.kind === weapon.ammunition)
          .reduce((n, i) => n + i.quantity, 0) >= targets.length,
        'Za mało amunicji na salwę.',
      );
    need(
      targets.length > 0 &&
        targets.length <= 40 &&
        ranged === (key === 'volley') &&
        targets.every(
          (a) => a !== c && distance(s, key === 'volley' ? t.id : id, a.id) <= x.range + 0.01,
        ),
      'Wybierz odpowiednią broń i cele w obszarze.',
    );
    pay('action');
  } else if (key === 'horde') {
    need(
      s.combat.currentId === id &&
        !c.turnUses.hordeSpent &&
        targets.length === 1 &&
        t !== c &&
        t.id !== c.turnUses.hordeFirst &&
        distance(s, t.id, c.turnUses.hordeFirst) <= x.range + 0.01,
      'Wskaż inny cel obok poprzedniego.',
    );
    c.turnUses.hordeSpent = 'used';
  } else {
    need(source && source.hp.current, 'Brak ataku wyzwalającego reakcję.');
    if (key === 'tide')
      need(
        targets.length === 1 &&
          t !== source &&
          t !== c &&
          !ranged &&
          distance(s, source.id, t.id) <= Number(weapon.range.match(/\d+/)?.[0] ?? 5) + 0.01,
      );
    else {
      need(
        !hasEffect(s.combat, c.id, 'blinded', c) &&
          !hasEffect(s.combat, source.id, 'invisible', source) &&
          (key === 'giantKiller'
            ? distance(s, id, source.id) <= x.range + 0.01
            : !ranged &&
              (key === 'soulStrike'
                ? marked(s, c, source)
                : distance(s, id, source.id) <= x.range + 0.01)),
      );
      targets = [source];
    }
    pay('reaction');
    delete c.turnUses[key];
  }
  for (const target of targets) {
    const requestId = randomUUID();
    const ammo =
      weapon.ammunition &&
      attacker.inventory.find((i) => i.quantity > 0 && i.ammo?.kind === weapon.ammunition);
    const input = sheetActionSchema.parse({
      kind: 'weapon',
      key: weapon.id,
      requestId,
      characterId: attacker.id,
      combatRevision: s.combat.revision,
      targetIds: [target.id],
      targeted: true,
      mode: 'normal',
      ammoId: ammo ? ammo.id : '',
    });
    performAction(
      s,
      reaction && key === 'tide' ? s.identities.find((v) => v.role === 'dm')! : person,
      input,
      d20,
      die,
      true,
    );
    const entry = s.chat.find((e) => e.id === requestId);
    if (key === 'riposte' && entry?.action) {
      const sides = maneuverDie(c, 'Riposte', die).sides;
      entry.action.parts.push({ count: 1, sides, bonus: 0, type: weapon.damage.type });
    }
    if (entry?.action) entry.action.automatic = s.settings.autoResolve !== false;
  }
  if (s.settings.autoResolve !== false) resumeAutomatic(s, d20, die);
}

export function entangleHit(s: S, a: C, c: C, d20: () => number, die: Die) {
  const vines = s.combat.concentrations.find(
    (k) => k.actorId === a.id && k.spellId === 'ensnaring-strike' && !k.tags?.includes('vine-used'),
  );
  if (!vines || !c.hp.current) return;
  vines.tags ??= [];
  vines.tags.push('vine-used');
  const dc = Number(vines.tags.find((t) => t.startsWith('dc-'))?.slice(3)) || 10;
  const advantage =
    ['large', 'huge', 'gargantuan'].includes(c.size) || !!domainPower(c, 'strideLand');
  const n =
    drawD20(s, c, 'save', d20, advantage ? 2 : 1, advantage ? 'advantage' : 'normal').natural +
    saveBonus(c, 'str') +
    luckBonus(s, c, false, die) +
    defensiveAura(s, c);
  combatLog(s, 'Ensnaring Strike · STR ' + n + ' / ST ' + dc, [a.id, c.id]);
  if (
    n < dc &&
    addCondition(s, c.id, 'restrained', 'Ensnaring Strike', a.id, vines.id, 0, null, dc, 'end', [
      'vine-hit',
      'spell-effect',
      vines.tags.find((t) => t.startsWith('dice-')) ?? 'dice-1',
    ])
  )
    vines.targetIds = [c.id];
  else endConcentration(s, a.id);
}
