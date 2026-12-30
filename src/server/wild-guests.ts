import { grants, creaturePools, poolsFor } from '../shared/creature-powers.js';
import { featureSchema } from '../shared/character-extras.js';
import { resourcePoolSchema } from '../shared/progression-schema.js';
import { randomUUID } from 'node:crypto';
import { blankCharacter } from '../shared/characters.js';
import { snapPosition, type Campaign } from '../shared/model.js';
import { crossesWall } from '../shared/utility-powers.js';
import { combatLog } from './combat-rules.js';
const guests = {
  5: {
    name: 'Monodron',
    hp: 5,
    ac: 15,
    speed: 30,
    type: 'construct',
  },
  37: {
    name: 'Flumph',
    hp: 7,
    ac: 12,
    speed: 30,
    type: 'aberration',
  },
  47: {
    name: 'Jednorożec',
    hp: 67,
    ac: 12,
    speed: 50,
    type: 'celestial',
  },
} as const;
export function callGuests(s: Campaign, id: string, result: keyof typeof guests, count: number) {
  const owner = s.identities.find((v) => v.role === 'dm')!,
    src = s.scene.tokens.find((t) => t.id === id);
  if (!src) return;
  const f = guests[result],
    g = s.scene.grid.size;
  let spawned = 0;
  for (let r = 1; r <= 2; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (spawned >= count || s.characters.length >= 50 || Math.hypot(dx, dy) > 2) continue;
        const pos = snapPosition({ x: src.x + dx * g, y: src.y + dy * g }, s.scene);
        if (s.scene.tokens.some((t) => t.x === pos.x && t.y === pos.y) || crossesWall(s, src, pos))
          continue;
        const c = blankCharacter(randomUUID(), owner.id, f.name + ' ' + ++spawned);
        c.className = 'Wild Magic';
        c.creatureType = f.type;
        c.hp = { max: f.hp, current: f.hp, temp: 0 };
        c.speed = f.speed;
        c.armor = { base: f.ac, addDex: false, dexCap: null, bonus: 0, shield: 0, label: f.name };
        c.summon = {
          parentId: id,
          controllerId: owner.id,
          initiativeMode: 'after-owner',
          expiresOn: 'dismiss',
          guest: result === 5 ? 'monodrone' : result === 37 ? 'flumph' : 'unicorn',
          wildGuest: true,
          remainingRounds: 10,
        };
        const guest = c.summon.guest!,
          unicorn = guest === 'unicorn',
          flumph = guest === 'flumph';
        c.size = unicorn ? 'large' : 'small';
        c.attacksPerAction = unicorn ? 2 : 1;
        const [str, dex, con, int, wis, cha] = unicorn
          ? [18, 14, 15, 11, 17, 16]
          : flumph
            ? [6, 15, 10, 14, 14, 11]
            : [10, 13, 12, 4, 10, 5];
        c.abilities = { str, dex, con, int, wis, cha };
        c.flight.active = !unicorn;
        c.languages = unicorn
          ? ['Celestial', 'Elvish', 'Sylvan', 'Telepatia 60 stóp']
          : flumph
            ? ['Undercommon', 'Telepatia 60 stóp']
            : ['Modron'];
        if (flumph) c.skillRanks = { arcana: 1, history: 1, religion: 1 };
        c.features = [
          featureSchema.parse({
            id: guest,
            name: f.name,
            description: c.languages.join(', '),
            enabled: true,
            magicResistance: unicorn,
            immuneConditions: unicorn ? ['charmed', 'paralyzed', 'poisoned'] : [],
            damageImmunities: unicorn ? ['poison'] : [],
            damageVulnerabilities: flumph ? ['psychic'] : [],
            darkvision: { feet: guest === 'monodrone' ? 120 : 60, mode: 'minimum' },
          }),
        ];
        c.resources = poolsFor(grants[guest]).map((id) => {
          const [name, max] = creaturePools[id];
          return resourcePoolSchema.parse({
            id,
            name,
            max,
            remaining: max,
            recharge: id === 'legendary' ? 'none' : 'dawn',
          });
        });
        const weapon = (
          id: string,
          name: string,
          count: number,
          sides: '4' | '6' | '8',
          type: string,
          range = '5 stóp',
        ): (typeof c.weapons)[number] => ({
          id,
          name,
          range,
          equipped: true,
          magical: unicorn,
          ability: unicorn || id === 'javelin' ? 'str' : 'dex',
          proficient: false,
          ranged: id === 'javelin',
          attackBonus: unicorn ? 3 : 2,
          damage: { count, sides, bonus: 0, type },
        });
        c.weapons = unicorn
          ? [weapon('horn', 'Róg', 1, '8', 'Kłute'), weapon('hooves', 'Kopyta', 2, '6', 'Obuchowe')]
          : flumph
            ? [
                {
                  ...weapon('tendrils', 'Macki', 1, '4', 'Kłute'),
                  extraDamage: { count: 1, sides: '4', bonus: 0, type: 'acid' },
                },
              ]
            : [
                weapon('dagger', 'Sztylet', 1, '4', 'Kłute'),
                weapon('javelin', 'Oszczep', 1, '6', 'Kłute', '30/120 stóp'),
              ];
        c.pinned = c.weapons.map((w) => 'weapon:' + w.id);
        c.spells = [];
        s.characters.push(c);
        s.scene.tokens.push({
          ...pos,
          id: c.id,
          name: c.name,
          ownerId: c.ownerId,
          subtitle: 'Wild Magic · 10 rund',
          initials: f.name.slice(0, 2),
          kind: 'creature',
          color: '#b887cc',
          revision: 0,
          visible: src.visible,
          flying: c.flight.active,
        });
        const i = s.combat.actors.findIndex((a) => a.id === id);
        if (i >= 0 && s.combat.active)
          s.combat.actors.splice(i + spawned, 0, {
            id: c.id,
            initiative: s.combat.actors[i].initiative,
            action: true,
            bonus: true,
            reaction: true,
            attacks: c.attacksPerAction,
            attackAction: false,
            moved: 0,
            bonusSpell: false,
            incompatibleSpell: false,
            turnStart: null,
          });
      }
  combatLog(
    s,
    'Wild Magic · ' +
      f.name +
      ' · wystawiono ' +
      spawned +
      '/' +
      count +
      ' na 10 rund. Sterowanie po stronie MG.',
    [id],
  );
}
