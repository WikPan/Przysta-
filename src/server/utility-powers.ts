import { randomUUID } from 'node:crypto';
import type { Campaign, ChatEntry } from '../shared/model.js';
import type { Character } from '../shared/characters.js';
import { feetDistance } from '../shared/combat.js';
import { choices, objectSpells, summonProfiles, type Calling } from '../shared/utility-powers.js';
import { manageCharacter, manageSchema } from './character-management.js';
import { shiftPlane } from './charge-reactions.js';
import { combatLog, addCondition } from './combat-rules.js';
import { RuleError } from './errors.js';
type Action = NonNullable<ChatEntry['action']>;
type Die = (s: number) => number;
export function brand(state: Campaign, a: Action, target: Character, die: Die) {
  if (a.sourceType !== 'weapon' || target.creatureType === 'object') return;
  const mark = state.combat.effects.find(
    (e) => e.actorId === a.characterId && e.tags.includes('power-branding-smite'),
  );
  if (!mark) return;
  const count = Number(mark.tags.find((t) => t.startsWith('circle-'))?.slice(7)) || 2;
  const amount = Array.from({ length: count * (a.critical ? 2 : 1) }, () => die(6)).reduce(
    (x, y) => x + y,
    0,
  );
  a.damageTotal = (a.damageTotal ?? 0) + amount;
  (a.damageByType ??= []).push({ type: 'radiant', amount });
  state.combat.effects = state.combat.effects.filter(
    (e) => e !== mark && !(e.actorId === target.id && e.condition === 'invisible'),
  );
  addCondition(
    state,
    target.id,
    'itemEffect',
    'Piętno · światło 5 stóp',
    a.characterId,
    mark.concentrationId,
    0,
    null,
    10,
    'end',
    ['branded', 'spell-effect'],
  );
  combatLog(state, 'Piętno · +' + amount + ' światłości', [target.id, a.characterId]);
}
export function applyUtility(state: Campaign, a: Action, c: Character, die: Die) {
  const opt = a.utility,
    id = a.sourceId,
    effect = state.combat.effects.at(-1);
  if (!opt || !id || !effect?.tags.includes('power-' + id) || effect.actorId !== c.id) return;
  const caster = state.characters.find((x) => x.id === a.characterId)!;
  const token = state.scene.tokens.find((t) => t.id === c.id)!;
  const text = opt.choice.trim().slice(0, 40),
    index = Number(text);
  const clear = () => {
    state.combat.effects = state.combat.effects.filter((e) => e !== effect);
  };
  if (id === 'disguise-self') {
    state.combat.effects = state.combat.effects.filter(
      (e) => e === effect || e.actorId !== c.id || !e.tags.includes('power-disguise-self'),
    );
    effect.label = text || 'Nieznajomy';
  }
  if (id === 'plane-shift') {
    shiftPlane(state, c, choices[id][index] ?? choices[id][0]);
    clear();
  }
  if (id === 'awaken') {
    c.abilities.int = 10;
    const lang = text || 'Common';
    if (!c.languages.includes(lang) && c.languages.length < 30) c.languages.push(lang);
    effect.expiresRound = state.combat.round + 432000;
  }
  if (id === 'tree-form') {
    const item = c.inventory.find((i) => i.id === opt.itemId);
    if (!item || item.planted) throw new RuleError('Brak kostura.');
    item.planted = { x: token.x, y: token.y };
    item.equipped = false;
    const w = c.weapons.find((w) => w.id === item.id);
    if (w) w.equipped = false;
    combatLog(state, item.name + ' · drzewo w punkcie ' + token.x + ', ' + token.y, [c.id]);
    clear();
  }
  if (objectSpells.includes(id)) {
    const effects = state.combat.effects.filter((e) => e.actorId === c.id);
    const locked =
      effects.some((e) => e.tags.includes('power-arcane-lock') && e.sourceId !== caster.id) &&
      !effects.some((e) => e.tags.includes('power-knock'));
    if (id === 'mage-hand' && locked) throw new RuleError('Obiekt zamknięty magicznie.');
    if (id === 'arcane-lock') c.objectOpen = false;
    else if (id === 'knock') c.objectOpen = true;
    else {
      c.objectOpen = !c.objectOpen;
      if (c.objectOpen && effects.some((e) => e.tags.includes('power-arcane-lock')))
        effect.tags.push('opened-by-caster');
      else clear();
    }
    combatLog(state, c.name + (c.objectOpen ? ' · otwarte' : ' · zamknięte'), [c.id]);
  }
  if (id === 'locate-animals-or-plants') {
    const found = state.scene.tokens
      .filter((t) =>
        state.characters.some(
          (x) =>
            x.id === t.id &&
            !x.plane &&
            ['beast', 'plant'].includes(x.creatureType) &&
            x.id !== c.id &&
            [x.name, x.creatureType, x.creatureType === 'plant' ? 'roślina' : 'bestia'].some((n) =>
              n.toLowerCase().includes(text.toLowerCase()),
            ),
        ),
      )
      .map((t) => ({ t, d: feetDistance(token, t, state.scene.grid.size) }))
      .filter(({ d }) => d <= 26400)
      .sort((a, b) => a.d - b.d)[0];
    const direction = found
      ? ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][
          (8 + Math.round((Math.atan2(found.t.y - token.y, found.t.x - token.x) * 4) / Math.PI)) % 8
        ]
      : '';
    combatLog(
      state,
      found
        ? 'Najbliższy okaz · ' + Math.round(found.d) + ' stóp · ' + direction
        : 'Brak pasujących okazów na tej mapie w promieniu 5 mil.',
      [c.id],
    );
    clear();
  }
  if (['passwall', 'globe-of-invulnerability', 'wall-of-force', 'flaming-sphere'].includes(id))
    clear();
  const profiles = summonProfiles[id as Calling];
  if (profiles) {
    const dm = state.identities.find((p) => p.role === 'dm')!;
    const profile = profiles[index];
    if (!profile || opt.count > profile[1])
      throw new RuleError('Nieprawidłowy wariant lub liczba przywołań.');
    const [name, , hp, ac, speed, attack, damage] = profile;
    const insects = id === 'giant-insect',
      ally = id === 'planar-ally';
    for (let i = 0; i < opt.count; i++) {
      const petId = manageCharacter(
        state,
        dm,
        manageSchema.parse({
          kind: 'summon',
          requestId: randomUUID(),
          characterId: caster.id,
          summon: {
            name: name + (opt.count > 1 ? ' ' + (i + 1) : ''),
            hp,
            ac,
            speed,
            attack,
            damage,
            mode: 'after-owner',
            expiresOn: insects ? 'concentration' : 'dismiss',
          },
        }),
        die,
      );
      const pet = state.characters.find((x) => x.id === petId)!;
      pet.creatureType = insects
        ? 'beast'
        : ally && index < 2
          ? index
            ? 'fiend'
            : 'celestial'
          : 'elemental';
      pet.weapons[0].damage.type = insects ? 'piercing' : name === 'Ogień' ? 'fire' : 'bludgeoning';
      if (ally) {
        pet.ownerId = pet.summon!.controllerId = dm.id;
        state.scene.tokens.find((t) => t.id === petId)!.ownerId = dm.id;
      } else if (!insects) {
        pet.summon!.itemSource = 'elemental:' + a.concentrationId;
        pet.summon!.remainingRounds = a.durationRounds || 600;
      }
      if (['Osa', 'Powietrze', 'Niebianin'].includes(name)) pet.flight.active = true;
    }
    clear();
  }
  c.revision++;
}
