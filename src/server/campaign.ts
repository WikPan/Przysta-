import { randomBytes, randomInt } from 'node:crypto';
import { starterCharacters } from '../shared/characters.js';
import { emptyCombat } from '../shared/combat.js';
import { movementAllowed, spendMovement } from './combat-rules.js';
import { rollExpression } from '../shared/dice.js';
import { RuleError } from './errors.js';
import { campaignSettingsSchema } from '../shared/progression-schema.js';
import { syncEffectState, syncPersistentZones } from './effect-state.js';
export { RuleError } from './errors.js';
import {
  canControl,
  snapPosition,
  type Campaign,
  type CommitInput,
  type Grid,
  type Identity,
  type RollMode,
  type Scene,
} from '../shared/model.js';

type Lock = { dragId: string; socketId: string; identityId: string; expires: number; seq: number };

export function createCampaign(): Campaign {
  return {
    shop: { open: false, name: 'Sklep przy stole', offers: [], orders: [] },
    personalRequests: [],
    version: 2,
    settings: campaignSettingsSchema.parse({ actionApproval: true, autoResolve: true }),
    replacements: [],
    proposals: [],
    compendium: [],
    characters: starterCharacters(),
    combat: emptyCombat(),
    revision: 0,
    processed: [],
    chat: [],
    identities: [
      { id: 'dm', name: 'Prowadzący', role: 'dm', credential: randomBytes(24).toString('hex') },
      { id: 'lira', name: 'Lira', role: 'player', credential: randomBytes(24).toString('hex') },
      { id: 'borin', name: 'Borin', role: 'player', credential: randomBytes(24).toString('hex') },
    ],
    scene: {
      name: 'Ruiny Starej Przystani',
      subtitle: 'Zapomniane miejsce na skraju lasu',
      mapUrl: '/maps/ruins.svg',
      width: 1440,
      height: 960,
      grid: { size: 48, offsetX: 0, offsetY: 0 },
      tokens: [
        {
          id: 'lira',
          name: 'Lira',
          subtitle: 'Zwiadowczyni',
          initials: 'Li',
          kind: 'hero',
          color: '#d8bb84',
          ownerId: 'lira',
          x: 408,
          y: 504,
          revision: 0,
          visible: true,
        },
        {
          id: 'borin',
          name: 'Borin',
          subtitle: 'Strażnik',
          initials: 'Bo',
          kind: 'hero',
          color: '#8db8b0',
          ownerId: 'borin',
          x: 504,
          y: 552,
          revision: 0,
          visible: true,
        },
        {
          id: 'kobold-1',
          name: 'Kobold 1',
          subtitle: 'Mieszkaniec ruin',
          initials: 'K1',
          kind: 'creature',
          color: '#c17f6f',
          ownerId: null,
          x: 936,
          y: 408,
          revision: 0,
          visible: true,
        },
        {
          id: 'kobold-2',
          name: 'Kobold 2',
          subtitle: 'Mieszkaniec ruin',
          initials: 'K2',
          kind: 'creature',
          color: '#c17f6f',
          ownerId: null,
          x: 1032,
          y: 504,
          revision: 0,
          visible: true,
        },
      ],
    },
  };
}

export class CampaignEngine {
  state: Campaign;
  private locks = new Map<string, Lock>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    state: Campaign,
    private persist: (state: Campaign) => Promise<void>,
    private die = () => randomInt(1, 21),
    private record?: (k: 'compute' | 'save' | 'queue', ms: number) => void,
  ) {
    this.state = state;
  }

  identity(credential: string) {
    return this.state.identities.find(
      (person) => person.credential === credential && !person.disabled,
    );
  }

  private token(person: Identity, tokenId: string) {
    const token = this.state.scene.tokens.find((item) => item.id === tokenId);
    if (!token || (!token.visible && person.role !== 'dm'))
      throw new RuleError('Nie ma takiego tokena.');
    if (!canControl(person, token)) throw new RuleError('Ten token należy do innego uczestnika.');
    return token;
  }

  begin(person: Identity, socketId: string, tokenId: string, dragId: string) {
    const token = this.token(person, tokenId);
    movementAllowed(this.state, tokenId);
    const lock = this.locks.get(tokenId);
    if (
      lock &&
      lock.expires > Date.now() &&
      (lock.socketId !== socketId || lock.dragId !== dragId)
    ) {
      throw new RuleError('Ktoś właśnie przesuwa ten token.');
    }
    this.locks.set(tokenId, {
      socketId,
      identityId: person.id,
      dragId,
      expires: Date.now() + 8000,
      seq: -1,
    });
    return { revision: token.revision };
  }

  private ownedLock(person: Identity, socketId: string, tokenId: string, dragId: string) {
    this.token(person, tokenId);
    const lock = this.locks.get(tokenId);
    if (
      !lock ||
      lock.expires <= Date.now() ||
      lock.socketId !== socketId ||
      lock.identityId !== person.id ||
      lock.dragId !== dragId
    ) {
      throw new RuleError('Przeciąganie wygasło. Spróbuj ponownie.');
    }
    return lock;
  }

  preview(
    person: Identity,
    socketId: string,
    input: { tokenId: string; dragId: string; x: number; y: number; seq: number },
  ) {
    const lock = this.ownedLock(person, socketId, input.tokenId, input.dragId);
    if (input.seq <= lock.seq) return undefined;
    lock.seq = input.seq;
    lock.expires = Date.now() + 8000;
    return {
      ...input,
      by: person.id,
      x: Math.max(0, Math.min(this.state.scene.width, input.x)),
      y: Math.max(0, Math.min(this.state.scene.height, input.y)),
    };
  }

  cancel(socketId: string, tokenId: string, dragId: string) {
    const lock = this.locks.get(tokenId);
    if (lock?.socketId === socketId && lock.dragId === dragId) {
      this.locks.delete(tokenId);
      return true;
    }
    return false;
  }

  releaseSocket(socketId: string) {
    const released: string[] = [];
    for (const [tokenId, lock] of this.locks)
      if (lock.socketId === socketId) {
        this.locks.delete(tokenId);
        released.push(tokenId);
      }
    return released;
  }

  expireLocks() {
    const released: string[] = [];
    for (const [tokenId, lock] of this.locks) {
      const owner = this.state.identities.find((p) => p.id === lock.identityId && !p.disabled);
      const token = this.state.scene.tokens.find((t) => t.id === tokenId);
      if (lock.expires <= Date.now() || !owner || !token || !canControl(owner, token)) {
        this.locks.delete(tokenId);
        released.push(tokenId);
      }
    }
    return released;
  }

  private transaction<T>(operation: (candidate: Campaign) => T) {
    const queued = performance.now();
    const run = this.queue.then(async () => {
      const started = performance.now();
      this.record?.('queue', started - queued);
      const candidate = structuredClone(this.state);
      const result = operation(candidate);
      syncPersistentZones(candidate);
      const saving = performance.now();
      this.record?.('compute', saving - started);
      await this.persist(candidate);
      this.record?.('save', performance.now() - saving);
      this.state = candidate;
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private seen(state: Campaign, person: Identity, requestId: string) {
    const current = state.identities.find(
      (p) => p.id === person.id && p.credential === person.credential && !p.disabled,
    );
    if (!current) throw new RuleError('Zaproszenie zostało cofnięte. Poproś DM-a o nowy link.');
    person.name = current.name;
    return state.processed.includes(`${person.id}:${requestId}`);
  }
  private remember(state: Campaign, person: Identity, requestId: string) {
    state.processed = [...state.processed, `${person.id}:${requestId}`].slice(-1000);
    state.revision++;
  }

  characterCommand<T>(
    person: Identity,
    requestId: string,
    operation: (state: Campaign, d20: () => number, die: (sides: number) => number) => T,
  ) {
    return this.transaction((state) => {
      if (this.seen(state, person, requestId)) return;
      const result = operation(state, this.die, (sides) => randomInt(1, sides + 1));
      syncEffectState(state);
      this.remember(state, person, requestId);
      return result;
    });
  }

  formation(
    person: Identity,
    requestId: string,
    members: { id: string; revision: number }[],
    dx: number,
    dy: number,
  ) {
    if (person.role !== 'dm') throw new RuleError('Grupy przesuwa DM.');
    return this.characterCommand(person, requestId, (state) => {
      if (state.combat.active) throw new RuleError('W walce wykonuj ruchy po kolei.');
      if (
        !Number.isInteger(dx) ||
        !Number.isInteger(dy) ||
        new Set(members.map((m) => m.id)).size !== members.length
      )
        throw new RuleError('Nieprawidłowa formacja.');
      for (const m of members) {
        const token = state.scene.tokens.find((t) => t.id === m.id);
        if (
          !token ||
          token.revision !== m.revision ||
          (this.locks.get(m.id)?.expires ?? 0) > Date.now()
        )
          throw new RuleError(
            'Jednostka jest zajęta lub zmieniła pozycję. Zaznacz grupę ponownie.',
          );
        const x = token.x + dx * state.scene.grid.size,
          y = token.y + dy * state.scene.grid.size;
        const p = { x, y },
          radius = (state.scene.grid.size * (token.footprint ?? 1)) / 2;
        if (
          x < radius ||
          y < radius ||
          x > state.scene.width - radius ||
          y > state.scene.height - radius
        )
          throw new RuleError('Cała grupa musi mieścić się na mapie.');
        Object.assign(token, p);
        token.revision++;
      }
    });
  }
  commit(person: Identity, socketId: string, input: CommitInput) {
    return this.transaction((state) => {
      if (this.seen(state, person, input.requestId)) return { duplicate: true };
      this.ownedLock(person, socketId, input.tokenId, input.dragId);
      const token = state.scene.tokens.find((item) => item.id === input.tokenId)!;
      if (token.revision !== input.revision)
        throw new RuleError('Pozycja zmieniła się. Odświeżono stan tokena.');
      const next = {
        ...snapPosition(input, state.scene, token.footprint),
        altitude: token.altitude,
      };
      const pending = spendMovement(state, token.id, token, next);
      const c = state.characters.find((c) => c.id === token.id);
      if (c?.jumpMode) {
        c.jumpMode = null;
        c.revision++;
      }
      syncEffectState(state);
      if (!pending) Object.assign(token, next);
      token.revision++;
      this.remember(state, person, input.requestId);
      return { duplicate: false };
    }).then((result) => {
      this.cancel(socketId, input.tokenId, input.dragId);
      return result;
    });
  }

  message(person: Identity, requestId: string, text: string) {
    return this.transaction((state) => {
      if (this.seen(state, person, requestId)) return;
      state.chat = [
        ...state.chat,
        {
          id: requestId,
          author: person.name,
          at: new Date().toISOString(),
          kind: 'message' as const,
          text,
        },
      ].slice(-150);
      this.remember(state, person, requestId);
    });
  }

  roll(person: Identity, requestId: string, mode: RollMode) {
    return this.transaction((state) => {
      if (this.seen(state, person, requestId)) return;
      const dice = mode === 'normal' ? [this.die()] : [this.die(), this.die()];
      const result = mode === 'disadvantage' ? Math.min(...dice) : Math.max(...dice);
      state.chat = [
        ...state.chat,
        {
          id: requestId,
          author: person.name,
          at: new Date().toISOString(),
          kind: 'roll' as const,
          text: 'Rzut k20',
          roll: { mode, dice, result },
        },
      ].slice(-150);
      this.remember(state, person, requestId);
    });
  }
  customRoll(person: Identity, requestId: string, expression: string) {
    return this.transaction((state) => {
      if (this.seen(state, person, requestId)) return;
      let result;
      try {
        result = rollExpression(expression, (sides) => randomInt(1, sides + 1));
      } catch (error) {
        throw new RuleError((error as Error).message);
      }
      state.chat = [
        ...state.chat,
        {
          id: requestId,
          author: person.name,
          at: new Date().toISOString(),
          kind: 'roll' as const,
          text: expression,
          roll: {
            ...result,
            label: `Rzut ${result.formula}`,
            mode: 'normal' as const,
            detail: 'Rzut dowolnymi kośćmi',
          },
        },
      ].slice(-150);
      this.remember(state, person, requestId);
    });
  }

  setScene(
    person: Identity,
    changes: Partial<Pick<Scene, 'name' | 'mapUrl' | 'width' | 'height'>> & { grid?: Grid },
  ) {
    if (person.role !== 'dm') throw new RuleError('Tylko prowadzący może zmieniać mapę.');
    return this.transaction((state) => {
      Object.assign(state.scene, changes);
      if (changes.grid)
        for (const entry of state.compendium) {
          if (
            entry.kind === 'map' &&
            entry.data.mapUrl === state.scene.mapUrl &&
            entry.ownerId === person.id
          )
            entry.data.grid = { ...changes.grid };
        }
      for (const token of state.scene.tokens) {
        Object.assign(token, snapPosition(token, state.scene));
        token.revision++;
      }
      state.revision++;
    }).then(() => {
      this.locks.clear();
    });
  }

  setVisibility(person: Identity, tokenId: string, visible: boolean) {
    if (person.role !== 'dm') throw new RuleError('Tylko prowadzący może ukrywać tokeny.');
    return this.transaction((state) => {
      const token = state.scene.tokens.find((item) => item.id === tokenId);
      if (!token) throw new RuleError('Nie ma takiego tokena.');
      token.visible = visible;
      token.revision++;
      state.revision++;
    });
  }
}
