import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { blankCharacter, spellLibrary } from '../src/shared/characters';
import {
  submitPersonalCharacter,
  storeReturnedCharacter,
  decidePersonalCharacter,
} from '../src/server/personal-characters';
import { spellTags } from '../src/shared/spell-tags';
const fixture = () => {
  const s = createCampaign(),
    dm = s.identities.find((p) => p.role === 'dm')!,
    player = s.identities.find((p) => p.role === 'player')!,
    character = blankCharacter('local-card', 'dm', 'Nora'),
    link = { profileId: randomUUID(), sourceId: character.id, sourceRevision: 3 },
    input = { requestId: randomUUID(), character, link };
  return { s, dm, player, input };
};
describe('personal character transfer', () => {
  it('stages a local card without changing the table and only the DM may accept it', () => {
    const f = fixture(),
      before = f.s.characters.length,
      id = submitPersonalCharacter(f.s, f.player, f.input);
    expect(f.s.characters).toHaveLength(before);
    expect(() =>
      decidePersonalCharacter(
        f.s,
        f.player,
        { requestId: randomUUID(), id, accept: true },
        () => 4,
      ),
    ).toThrow('DM');
    decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: true }, () => 4);
    const card = f.s.characters.at(-1)!;
    expect(card.name).toBe('Nora');
    expect(card.ownerId).toBe(f.player.id);
    expect(card.id).not.toBe(f.input.character.id);
    expect(card.personalLink).toEqual(f.input.link);
    expect(f.s.personalRequests).toEqual([]);
  });
  it('rejects without changing cards, permits resubmission, and deduplicates pending transfers', () => {
    const f = fixture(),
      before = structuredClone(f.s.characters),
      id = submitPersonalCharacter(f.s, f.player, f.input);
    expect(submitPersonalCharacter(f.s, f.player, { ...f.input, requestId: randomUUID() })).toBe(
      id,
    );
    decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: false }, () => 4);
    expect(f.s.characters).toEqual(before);
    expect(f.s.personalRequests).toHaveLength(0);
    expect(
      submitPersonalCharacter(f.s, f.player, { ...f.input, requestId: randomUUID() }),
    ).not.toBe(id);
  });
  it('updates the linked card while preserving the map token and guards concurrent edits', () => {
    const f = fixture();
    let id = submitPersonalCharacter(f.s, f.player, f.input);
    decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: true }, () => 4);
    const old = f.s.characters.at(-1)!,
      token = f.s.scene.tokens.find((t) => t.id === old.id)!;
    token.x = 500;
    token.y = 300;
    id = submitPersonalCharacter(f.s, f.player, {
      ...f.input,
      requestId: randomUUID(),
      link: { ...f.input.link, sourceRevision: 4 },
      character: { ...f.input.character, name: 'Nowa Nora' },
    });
    decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: true }, () => 4);
    expect(f.s.characters.at(-1)!.id).toBe(old.id);
    expect(f.s.characters.at(-1)!.name).toBe('Nowa Nora');
    expect(token.x).toBe(500);
    expect(token.y).toBe(300);
    id = submitPersonalCharacter(f.s, f.player, { ...f.input, requestId: randomUUID() });
    f.s.characters.at(-1)!.revision++;
    expect(() =>
      decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: true }, () => 4),
    ).toThrow('zmieniła');
  });
  it('never overwrites a different owner or imports mid-combat', () => {
    const f = fixture();
    f.s.characters[0].ownerId = f.dm.id;
    f.s.characters[0].personalLink = f.input.link;
    const other = f.s.characters[0],
      before = structuredClone(other);
    const id = submitPersonalCharacter(f.s, f.player, f.input);
    expect(f.s.personalRequests[0].targetId).not.toBe(other.id);
    f.s.combat.active = true;
    expect(() =>
      decidePersonalCharacter(f.s, f.dm, { requestId: randomUUID(), id, accept: true }, () => 4),
    ).toThrow('walką');
    expect(other).toEqual(before);
  });
});
describe('spell visual classification', () => {
  it('includes level, school and mechanical traits independently', () => {
    const fire = spellLibrary.find((s) => s.id === 'fire-bolt')!;
    expect(spellTags(fire)).toEqual(
      expect.arrayContaining(['cantrip', 'school-evocation', 'fire', 'attack']),
    );
    const concentration = spellLibrary.find((s) => s.concentration)!;
    expect(spellTags(concentration)).toContain('concentration');
  });
});

describe('returning a personal character', () => {
  it('updates the local source and preserves its owner and identity', () => {
    const f = fixture(),
      source = f.s.characters[0];
    source.ownerId = f.dm.id;
    const id = storeReturnedCharacter(
      f.s,
      f.dm,
      { ...source, id: 'remote-id', ownerId: 'player', notes: 'Sesja' },
      source.id,
      source.revision,
      () => 4,
    );
    expect(id).toBe(source.id);
    const stored = f.s.characters.find((c) => c.id === id)!;
    expect(stored.ownerId).toBe(f.dm.id);
    expect(stored.notes).toBe('Sesja');
    expect(stored.revision).toBe(source.revision + 1);
  });
  it('keeps both versions when the local source was edited independently', () => {
    const f = fixture(),
      source = f.s.characters[0];
    source.ownerId = f.dm.id;
    source.notes = 'Lokalne zmiany';
    source.revision = 4;
    const id = storeReturnedCharacter(
      f.s,
      f.dm,
      { ...source, id: 'remote-id', ownerId: 'player', notes: 'Zmiany przy stole' },
      source.id,
      3,
      () => 4,
    );
    expect(id).not.toBe(source.id);
    expect(source.notes).toBe('Lokalne zmiany');
    const copy = f.s.characters.find((c) => c.id === id)!;
    expect(copy.notes).toBe('Zmiany przy stole');
    expect(copy.ownerId).toBe(f.dm.id);
    expect(copy.name).toContain('kopia z sesji');
  });
});
