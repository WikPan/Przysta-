import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { Campaign, Identity } from '../shared/model.js';
import { personalSubmitSchema, personalDecisionSchema } from '../shared/personal-characters.js';
import { manageCharacter, manageSchema } from './character-management.js';
import type { Character } from '../shared/characters.js';
import { saveCharacter } from './character-actions.js';
import { RuleError } from './errors.js';
import { combatLog } from './combat-rules.js';
export function submitPersonalCharacter(
  s: Campaign,
  person: Identity,
  input: z.infer<typeof personalSubmitSchema>,
) {
  if (input.character.summon || input.character.familiar)
    throw new RuleError('Prześlij kartę bohatera, nie przywołańca.');
  const same = (link: typeof input.link | undefined) =>
    link?.profileId === input.link.profileId && link.sourceId === input.link.sourceId;
  const existing = s.personalRequests.find((r) => r.personId === person.id && same(r.link));
  if (existing) return existing.id;
  if (s.personalRequests.length >= 40)
    throw new RuleError('DM musi najpierw rozpatrzyć oczekujące karty.');
  const target = s.characters.find((c) => c.ownerId === person.id && same(c.personalLink));
  s.personalRequests.push({
    id: input.requestId,
    personId: person.id,
    link: input.link,
    character: { ...input.character, ownerId: person.id },
    targetId: target?.id ?? null,
    targetRevision: target?.revision ?? null,
    at: new Date().toISOString(),
  });
  return input.requestId;
}
export function decidePersonalCharacter(
  s: Campaign,
  person: Identity,
  input: z.infer<typeof personalDecisionSchema>,
  die: (sides: number) => number,
) {
  if (person.role !== 'dm') throw new RuleError('Aktualizację karty akceptuje DM.');
  const request = s.personalRequests.find((r) => r.id === input.id);
  if (!request) throw new RuleError('To zgłoszenie zostało już rozpatrzone.');
  if (!input.accept) {
    s.personalRequests = s.personalRequests.filter((r) => r.id !== input.id);
    combatLog(
      s,
      `DM odrzucił kartę ${request.character.name}. Gracz może poprawić ją i przesłać ponownie.`,
    );
    return;
  }
  if (s.combat.active) throw new RuleError('Aktualizuj karty poza walką.');
  const owner = s.identities.find((p) => p.id === request.personId);
  if (!owner) throw new RuleError('Nie ma już tego gracza.');
  const target = request.targetId ? s.characters.find((c) => c.id === request.targetId) : undefined;
  if (
    request.targetId &&
    (!target || target.ownerId !== owner.id || target.revision !== request.targetRevision)
  )
    throw new RuleError(
      'Karta przy stole zmieniła się od zgłoszenia. Odrzuć propozycję i poproś o ponowne przesłanie.',
    );
  const id = manageCharacter(
    s,
    owner,
    manageSchema.parse({
      requestId: input.requestId,
      kind: 'import',
      characterId: target?.id,
      revision: target?.revision,
      character: { ...request.character, personalLink: request.link },
    }),
    die,
  );
  s.personalRequests = s.personalRequests.filter((r) => r.id !== input.id);
  combatLog(
    s,
    `DM zaakceptował ${target ? 'aktualizację' : 'nową kartę'}: ${request.character.name}.`,
    id ? [id] : [],
  );
  return id;
}

export function storeReturnedCharacter(
  s: Campaign,
  person: Identity,
  remote: Character,
  sourceId: string,
  sourceRevision: number,
  die: (sides: number) => number,
) {
  const local = s.characters.find((c) => c.id === sourceId && c.ownerId === person.id);
  if (!local)
    throw new RuleError(
      'Nie ma źródłowej karty w bibliotece. Zachowaj kartę z sesji przed wyjściem.',
    );
  if (local.revision !== sourceRevision)
    return manageCharacter(
      s,
      person,
      manageSchema.parse({
        requestId: randomUUID(),
        kind: 'import',
        character: {
          ...remote,
          name: `${remote.name.slice(0, 44)} — kopia z sesji`,
          personalLink: undefined,
        },
      }),
      die,
    );
  saveCharacter(s, person, {
    ...remote,
    id: local.id,
    ownerId: local.ownerId,
    revision: local.revision,
    personalLink: undefined,
  });
  return local.id;
}
