import { randomBytes, randomUUID } from 'node:crypto';
import type { Campaign, Identity } from '../shared/model.js';
import type { PlayerCommand } from '../shared/players.js';
import { RuleError } from './errors.js';

export function managePlayers(state: Campaign, person: Identity, input: PlayerCommand) {
  if (person.role !== 'dm') throw new RuleError('Tylko DM może zarządzać graczami.');
  if (input.kind === 'assign') {
    if (state.combat.active) throw new RuleError('Zmień właściciela po zakończeniu walki.');
    const owner = state.identities.find((p) => p.id === input.ownerId && !p.disabled);
    const character = state.characters.find((c) => c.id === input.characterId);
    if (!owner || !character) throw new RuleError('Nie ma takiej postaci lub aktywnego gracza.');
    if (character.familiar || character.summon || character.undeadControl?.controlled)
      throw new RuleError('Przypisz przywołańca razem z jego główną postacią.');
    if (character.ownerId === owner.id) return;
    const ids = new Set([character.id]);
    // Include descendants even when they were created before their parent in the saved array.
    let size = 0;
    while (size !== ids.size) {
      size = ids.size;
      for (const c of state.characters)
        if (
          ids.has(c.familiar?.parentId ?? '') ||
          ids.has(c.summon?.parentId ?? '') ||
          (c.undeadControl?.controlled && ids.has(c.undeadControl.casterId))
        )
          ids.add(c.id);
    }
    for (const c of state.characters.filter((c) => ids.has(c.id))) {
      c.ownerId = owner.id;
      if (c.summon) c.summon.controllerId = owner.id;
      delete c.personalLink;
      c.revision++;
    }
    for (const t of state.scene.tokens.filter((t) => ids.has(t.id))) {
      t.ownerId = owner.id;
      t.revision++;
    }
    state.proposals = state.proposals.filter((p) => !ids.has(p.actorId));
    state.personalRequests = state.personalRequests.filter(
      (p) => !p.targetId || !ids.has(p.targetId),
    );
    return;
  }
  if (input.kind === 'create' || input.kind === 'rename') {
    if (
      state.identities.some(
        (p) =>
          p.name.toLocaleLowerCase('pl') === input.name.toLocaleLowerCase('pl') &&
          (input.kind === 'create' || p.id !== input.playerId),
      )
    )
      throw new RuleError('Ta nazwa uczestnika jest już zajęta.');
  }
  if (input.kind === 'create') {
    if (state.identities.filter((p) => p.role === 'player').length >= 32)
      throw new RuleError('Stół może mieć najwyżej 32 graczy.');
    state.identities.push({
      id: randomUUID(),
      name: input.name,
      role: 'player',
      credential: randomBytes(24).toString('hex'),
    });
    return;
  }
  const player = state.identities.find((p) => p.id === input.playerId && p.role === 'player');
  if (!player) throw new RuleError('Nie ma takiego gracza.');
  if (input.kind === 'rename') player.name = input.name;
  else {
    player.credential = randomBytes(24).toString('hex');
    player.disabled = input.kind === 'revoke';
    state.personalRequests = state.personalRequests.filter((p) => p.personId !== player.id);
    state.proposals = state.proposals.filter((p) => p.personId !== player.id);
  }
}
