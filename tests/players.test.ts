import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign, CampaignEngine } from '../src/server/campaign';
import { managePlayers } from '../src/server/players';
import { blankCharacter } from '../src/shared/characters';

describe('player ownership and queued authorization', () => {
  it('transfers descendants, detaches personal links and removes obsolete requests without sharing libraries', () => {
    const s = createCampaign(),
      dm = s.identities[0];
    const parent = s.characters[0];
    parent.personalLink = { profileId: randomUUID(), sourceId: 'local', sourceRevision: 1 };
    const pet = blankCharacter('pet', parent.ownerId, 'Sowa');
    pet.familiar = { parentId: parent.id, form: 'owl', nature: 'fey', dismissed: true };
    const summon = blankCharacter('summon', parent.ownerId);
    summon.summon = {
      parentId: pet.id,
      controllerId: parent.ownerId,
      initiativeMode: 'after-owner',
      expiresOn: 'dismiss',
    };
    s.characters.unshift(summon, pet);
    s.scene.tokens.push({ ...s.scene.tokens[0], id: pet.id });
    s.personalRequests.push({
      id: randomUUID(),
      personId: parent.ownerId,
      link: parent.personalLink,
      character: structuredClone(parent),
      targetId: parent.id,
      targetRevision: 0,
      at: new Date().toISOString(),
    });
    s.proposals.push({
      id: 'obsolete',
      personId: parent.ownerId,
      actorId: parent.id,
      label: 'Atak',
      at: '',
      input: {},
    });
    managePlayers(s, dm, {
      kind: 'assign',
      requestId: randomUUID(),
      characterId: parent.id,
      ownerId: 'borin',
    });
    expect([parent, pet, summon].map((c) => c.ownerId)).toEqual(['borin', 'borin', 'borin']);
    expect(summon.summon.controllerId).toBe('borin');
    expect(parent.personalLink).toBeUndefined();
    expect(s.scene.tokens.find((t) => t.id === pet.id)?.ownerId).toBe('borin');
    expect(s.personalRequests).toEqual([]);
    expect(s.proposals).toEqual([]);
    expect(() =>
      managePlayers(s, dm, {
        kind: 'assign',
        requestId: randomUUID(),
        characterId: pet.id,
        ownerId: 'dm',
      }),
    ).toThrow('przywołańca');
    s.combat.active = true;
    expect(() =>
      managePlayers(s, dm, {
        kind: 'assign',
        requestId: randomUUID(),
        characterId: parent.id,
        ownerId: 'dm',
      }),
    ).toThrow('walki');
  });
  it('rejects actions already queued behind a revoked invitation', async () => {
    const s = createCampaign(),
      dm = s.identities[0],
      player = s.identities[1];
    const engine = new CampaignEngine(s, async () => {});
    const revoke = { kind: 'revoke' as const, requestId: randomUUID(), playerId: player.id };
    const revoked = engine.characterCommand(dm, revoke.requestId, (state) =>
      managePlayers(state, dm, revoke),
    );
    const lateAction = engine.characterCommand(player, randomUUID(), (state) => {
      state.characters[0].name = 'Unauthorized';
    });
    await revoked;
    await expect(lateAction).rejects.toThrow('cofnięte');
    expect(engine.state.characters[0].name).not.toBe('Unauthorized');
  });
  it('keeps existing links valid if saving a revocation fails', async () => {
    const s = createCampaign(),
      dm = s.identities[0],
      player = s.identities[1];
    const engine = new CampaignEngine(s, async () => {
      throw Error('disk full');
    });
    const revoke = { kind: 'revoke' as const, requestId: randomUUID(), playerId: player.id };
    await expect(
      engine.characterCommand(dm, revoke.requestId, (state) => managePlayers(state, dm, revoke)),
    ).rejects.toThrow('disk full');
    expect(engine.identity(player.credential)?.id).toBe(player.id);
  });
});
