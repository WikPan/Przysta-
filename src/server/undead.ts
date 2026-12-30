import { domainPower } from '../shared/domain-powers.js';
import { proficiency as casterBonus } from '../shared/characters.js';
import { randomUUID } from 'node:crypto';
import { blankCharacter, type Character } from '../shared/characters.js';
import { inventoryItemSchema, featureSchema } from '../shared/character-extras.js';
import type { Campaign } from '../shared/model.js';
import { snapPosition } from '../shared/model.js';
import { feetDistance } from '../shared/combat.js';
import { RuleError } from './errors.js';
export function animateDead(
  state: Campaign,
  caster: Character,
  ids: string[],
  form: 'skeleton' | 'zombie',
  fiction: boolean,
  slot: number,
  renew = false,
) {
  const origin = state.scene.tokens.find((t) => t.id === caster.id);
  if (!origin) throw new RuleError('Rzucający musi znajdować się na mapie.');
  if (state.combat.active) throw new RuleError('Animate Dead trwa minutę. Użyj go poza walką.');
  if (renew) {
    if (fiction || !ids.length || ids.length > 4 + 2 * Math.max(0, slot - 3))
      throw new RuleError('Wybierz kontrolowanych nieumarłych: 4 + 2 za wyższy krąg.');
    for (const id of ids) {
      const pet = state.characters.find((c) => c.id === id),
        token = state.scene.tokens.find((t) => t.id === id);
      if (
        !pet?.undeadControl?.controlled ||
        pet.undeadControl.permanent ||
        pet.undeadControl.casterId !== caster.id ||
        !token ||
        feetDistance(origin, token, state.scene.grid.size) > 10
      )
        throw new RuleError('Cel nie jest kontrolowany lub jest poza 10 stopami.');
    }
    for (const id of ids) {
      const pet = state.characters.find((c) => c.id === id)!;
      pet.undeadControl!.remainingMinutes = 1440;
      pet.revision++;
    }
    return;
  }
  const thrall = domainPower(caster, 'thralls');
  const max = (thrall ? 2 : 1) + 2 * Math.max(0, slot - 3),
    targets = fiction ? [null] : ids;
  if (new Set(targets).size !== targets.length)
    throw new RuleError('Każde ciało można wskazać tylko raz.');
  if (!targets.length || targets.length > max) throw new RuleError(`Wybierz od 1 do ${max} zwłok.`);
  if (state.characters.length + targets.length > 50) throw new RuleError('Limit 50 kart.');
  for (const id of targets)
    if (id) {
      const corpse = state.characters.find((c) => c.id === id),
        token = state.scene.tokens.find((t) => t.id === id);
      if (
        !corpse ||
        corpse.lifeState !== 'dead' ||
        corpse.remains ||
        corpse.pendingRise ||
        corpse.creatureType !== 'humanoid' ||
        !['small', 'medium'].includes(corpse.size) ||
        !token?.visible ||
        feetDistance(origin, token, state.scene.grid.size) > 10
      )
        throw new RuleError('Potrzebne są zwłoki małego lub średniego humanoida do 10 stóp.');
    }
  for (const id of targets) createUndead(state, caster, id, form, false);
}
function createUndead(
  state: Campaign,
  caster: Character,
  id: string | null,
  form: 'skeleton' | 'zombie',
  permanent: boolean,
) {
  const origin = state.scene.tokens.find((t) => t.id === caster.id)!;
  const thrall = domainPower(caster, 'thralls');
  const body = state.characters.find((x) => x.id === id);
  if (body) {
    body.remains = 'raised';
    delete body.pendingRise;
    body.revision++;
  }
  const corpse = state.scene.tokens.find((t) => t.id === id),
    skeleton = form === 'skeleton';
  const number = 1 + state.characters.filter((p) => p.undeadControl?.casterId === caster.id).length;
  const c = blankCharacter(
    randomUUID(),
    caster.ownerId,
    `${skeleton ? 'Szkielet' : 'Zombie'} ${number} · ${caster.name}`.slice(0, 60),
  );
  c.className = 'Animate Dead · kontrola 24 h';
  c.undeadControl = { casterId: caster.id, remainingMinutes: 1440, controlled: true };
  c.creatureType = 'undead';
  c.hp = { current: skeleton ? 13 : 22, max: skeleton ? 13 : 22, temp: 0 };
  c.speed = skeleton ? 30 : 20;
  c.abilities = skeleton
    ? { str: 10, dex: 14, con: 15, int: 6, wis: 8, cha: 5 }
    : { str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5 };
  c.armor = {
    base: skeleton ? 13 : 8,
    addDex: false,
    dexCap: null,
    shield: 0,
    bonus: 0,
    label: 'Naturalny pancerz',
  };
  c.summon = {
    parentId: caster.id,
    controllerId: caster.ownerId,
    initiativeMode: 'own',
    expiresOn: 'dismiss',
  };
  c.features = [
    featureSchema.parse({
      id: 'undead',
      name: 'Nieumarły',
      enabled: true,
      description:
        'Kontrola trwa 24 godziny. Odnowienie kontroli i Undead Fortitude zombie rozstrzyga DM.',
      immuneConditions: ['poisoned'],
      damageImmunities: ['poison'],
    }),
  ];
  c.weapons = [
    {
      id: 'undead-attack',
      name: skeleton ? 'Krótki miecz' : 'Uderzenie',
      ability: skeleton ? 'dex' : 'str',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '6', bonus: 0, type: skeleton ? 'Kłute' : 'Obuchowe' },
      range: '5 stóp',
    },
  ];
  if (skeleton) {
    c.weapons.push({
      id: 'skeleton-bow',
      name: 'Krótki łuk',
      ability: 'dex',
      proficient: true,
      equipped: true,
      attackBonus: 0,
      damage: { count: 1, sides: '6', bonus: 0, type: 'Kłute' },
      range: '80/320 stóp',
      ranged: true,
      ammunition: 'arrows',
    });
    c.inventory.push(
      inventoryItemSchema.parse({
        id: randomUUID(),
        name: 'Strzały',
        location: 'equipment',
        quantity: 20,
        ammo: { kind: 'arrows', attackBonus: 0, magical: false },
      }),
    );
    c.pinned = ['weapon:undead-attack', 'weapon:skeleton-bow'];
  }
  c.notes =
    'Animate Dead 2014. Polecenie grupie przywołańców za bonus akcję w zasięgu 60 stóp. Kontrolę odnów przed upływem 24 godzin; utratę kontroli potwierdza DM.';
  if (thrall) {
    c.hp.current = c.hp.max += thrall.rank;
    for (const w of c.weapons) w.damage.bonus += casterBonus(caster);
  }
  if (permanent) {
    c.undeadControl.permanent = true;
    c.className = 'Nieumarły · trwała kontrola';
    c.notes = 'Słucha poleceń twórcy bez limitu czasu.';
    c.features[0].description = c.notes;
  }
  state.characters.push(c);
  if (corpse) corpse.visible = false;
  state.scene.tokens.push({
    id: c.id,
    name: c.name,
    subtitle: c.className,
    kind: 'creature',
    ownerId: c.ownerId,
    initials: (skeleton ? 'S' : 'Z') + number,
    color: '#a6b8a0',
    revision: 0,
    visible: true,
    ...snapPosition(corpse ?? { x: origin.x + state.scene.grid.size, y: origin.y }, state.scene),
  });

  return c;
}

export function raisePending(state: Campaign, caster: Character) {
  for (const body of state.characters.filter((x) => x.pendingRise?.casterId === caster.id)) {
    const pending = body.pendingRise!;
    if (body.lifeState !== 'dead' || body.remains) {
      delete body.pendingRise;
      continue;
    }
    if (state.characters.length >= 50 || !state.scene.tokens.some((t) => t.id === body.id))
      continue;
    const minion = createUndead(state, caster, body.id, pending.form, true);
    const actors = state.combat.actors,
      i = actors.findIndex((a) => a.id === caster.id);
    if (state.combat.active && i >= 0)
      actors.splice(i + 1, 0, {
        id: minion.id,
        initiative: actors[i].initiative,
        action: true,
        bonus: true,
        reaction: true,
        attacks: minion.attacksPerAction,
        attackAction: false,
        moved: 0,
        bonusSpell: false,
        incompatibleSpell: false,
        turnStart: null,
      });
  }
}
export function advanceUndeadTime(state: Campaign, minutes: number) {
  for (const c of state.characters) {
    const control = c.undeadControl;
    if (!control?.controlled || control.permanent) continue;
    control.remainingMinutes = Math.max(0, control.remainingMinutes - minutes);
    if (!control.remainingMinutes) {
      control.controlled = false;
      const dm = state.identities.find((p) => p.role === 'dm')!;
      c.ownerId = dm.id;
      if (c.summon) c.summon.controllerId = dm.id;
      const t = state.scene.tokens.find((t) => t.id === c.id);
      if (t) {
        t.ownerId = dm.id;
        t.revision++;
      }
      c.className = 'Nieumarły · utracona kontrola';
    }
    c.revision++;
  }
}
