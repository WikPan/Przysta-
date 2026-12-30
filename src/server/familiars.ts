import { domainPower } from '../shared/domain-powers.js';
import { randomUUID } from 'node:crypto';
import { familiarForms } from '../shared/familiars.js';
import { blankCharacter } from '../shared/characters.js';
import { feetDistance } from '../shared/combat.js';
import { snapPosition, type Campaign, type Identity } from '../shared/model.js';
import { consumeAction, combatLog } from './combat-rules.js';
import { RuleError } from './errors.js';
function vacant(state: Campaign, origin: { x: number; y: number }, id: string, range: number) {
  const steps = Math.floor(range / 5);
  for (let r = 1; r <= steps; r++)
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
        const p = snapPosition(
          { x: origin.x + x * state.scene.grid.size, y: origin.y + y * state.scene.grid.size },
          state.scene,
        );
        if (
          feetDistance(origin, p, state.scene.grid.size) <= range + 0.01 &&
          !state.scene.tokens.some((t) => t.id !== id && t.visible && t.x === p.x && t.y === p.y)
        )
          return p;
      }
  throw new RuleError('Brak wolnego miejsca w zasięgu familiara.');
}
export function createFamiliar(
  state: Campaign,
  parentId: string,
  formId: string,
  nature: 'celestial' | 'fey' | 'fiend',
  point?: { x: number; y: number },
) {
  const owner = state.characters.find((c) => c.id === parentId)!,
    origin = state.scene.tokens.find((t) => t.id === parentId),
    form = familiarForms.find((f) => f.id === formId);
  if (!origin || !form) throw new RuleError('Wybierz prawidłową formę familiara.');
  let c = state.characters.find((c) => c.familiar?.parentId === parentId);
  if (!c) {
    if (state.characters.length >= 50) throw new RuleError('Limit 50 postaci.');
    c = blankCharacter(randomUUID(), owner.ownerId, `${form.name} · ${owner.name}`);
    state.characters.push(c);
  }
  c.name = `${form.name} · ${owner.name}`;
  c.className = 'Familiar';
  c.ancestry = form.name;
  c.level = 1;
  c.creatureType = nature;
  c.abilities = {
    str: form.str,
    dex: form.dex,
    con: form.con,
    int: form.int,
    wis: form.wis,
    cha: form.cha,
  };
  c.hp = { current: form.hp, max: form.hp, temp: domainPower(owner, 'durable') ? 30 : 0 };
  c.lifeState = 'alive';
  c.armor = { base: form.ac, addDex: false, dexCap: null, shield: 0, bonus: 0, label: form.name };
  c.speed = Math.max(
    form.speed,
    'fly' in form ? (form.fly ?? 0) : 0,
    'swim' in form ? (form.swim ?? 0) : 0,
    'climb' in form ? (form.climb ?? 0) : 0,
  );
  c.weapons = [];
  c.spells = [];
  c.pinned = [];
  c.notes = `${form.notes}\nRuch lądowy ${form.speed} stóp${'fly' in form ? `, lot ${form.fly}` : ''}${'swim' in form ? `, pływanie ${form.swim}` : ''}. Wybór właściwego trybu ruchu oraz dostarczanie zaklęć dotykowych potwierdza DM. Nie może atakować.`;
  c.familiar = { parentId, form: form.id, nature, dismissed: false };
  c.summon = { parentId, controllerId: owner.ownerId, initiativeMode: 'own', expiresOn: 'dismiss' };
  c.revision++;
  let token = state.scene.tokens.find((t) => t.id === c!.id);
  const target = point ?? vacant(state, origin, c.id, 10);
  if (feetDistance(origin, target, state.scene.grid.size) > 10.01)
    throw new RuleError('Familiar musi pojawić się w zasięgu 10 stóp.');
  const position = snapPosition(target, state.scene);
  if (
    state.scene.tokens.some(
      (t) => t.id !== c!.id && t.visible && t.x === position.x && t.y === position.y,
    )
  )
    throw new RuleError('Miejsce familiara jest zajęte.');
  if (!token) {
    token = {
      id: c.id,
      name: c.name,
      subtitle: 'Familiar',
      initials: form.name.slice(0, 2),
      ownerId: c.ownerId,
      kind: 'hero',
      color: '#b9a5dc',
      ...position,
      revision: 0,
      visible: true,
    };
    state.scene.tokens.push(token);
  } else
    Object.assign(token, {
      name: c.name,
      initials: form.name.slice(0, 2),
      ...position,
      visible: true,
      revision: token.revision + 1,
    });
  combatLog(state, `${owner.name}: przywołano ${form.name}. Familiar nie wymaga koncentracji.`, [
    parentId,
    c.id,
  ]);
  return c.id;
}
export function toggleFamiliar(
  state: Campaign,
  person: Identity,
  id: string,
  show: boolean,
  point?: { x: number; y: number },
) {
  const c = state.characters.find((c) => c.id === id),
    f = c?.familiar;
  if (!c || !f || (person.role !== 'dm' && c.ownerId !== person.id))
    throw new RuleError('To nie jest Twój familiar.');
  if (!c.hp.current) throw new RuleError('Po 0 HP potrzebne jest ponowne Find Familiar.');
  if (show === !f.dismissed) throw new RuleError('Familiar już jest w tym stanie.');
  const parent = state.characters.find((c) => c.id === f.parentId)!,
    origin = state.scene.tokens.find((t) => t.id === parent.id)!,
    token = state.scene.tokens.find((t) => t.id === id)!;
  consumeAction(state, parent, 'action');
  if (show) {
    const target = snapPosition(point ?? vacant(state, origin, id, 30), state.scene);
    if (
      feetDistance(origin, target, state.scene.grid.size) > 30.01 ||
      state.scene.tokens.some(
        (t) => t.id !== id && t.visible && t.x === target.x && t.y === target.y,
      )
    )
      throw new RuleError('Wybierz wolne miejsce w zasięgu 30 stóp.');
    Object.assign(token, target);
  }
  token.visible = show;
  token.revision++;
  f.dismissed = !show;
  c.revision++;
  combatLog(state, `${parent.name}: ${show ? 'wystawiono' : 'schowano'} familiara.`, [parent.id]);
}
