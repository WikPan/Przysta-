import { magicStoreSchema } from '../shared/magic-items.js';
import { storeSpell } from './magic-items.js';
import { SESSION_PROTOCOL } from '../shared/connection-diagnostics.js';
import packageInfo from '../../package.json' with { type: 'json' };
import { playerCommandSchema } from '../shared/players.js';
import { managePlayers } from './players.js';
import { personalSubmitSchema, personalDecisionSchema } from '../shared/personal-characters.js';
import { submitPersonalCharacter, decidePersonalCharacter } from './personal-characters.js';
import { drawingVisible } from '../shared/drawing-visibility.js';
import { annotationCommandSchema, shopCommandSchema } from '../shared/table-tools.js';
import { annotationCommand } from './annotations.js';
import { shopCommand } from './shop.js';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { Server } from 'socket.io';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { networkInterfaces } from 'node:os';
import {
  authSchema,
  beginSchema,
  commitSchema,
  gridSchema,
  messageSchema,
  previewSchema,
  rollSchema,
  customRollSchema,
  type Ack,
  type Identity,
  type Snapshot,
} from '../shared/model.js';
import { spendMovement } from './combat-rules.js';
import { CampaignEngine, RuleError } from './campaign.js';
import { canControl, tokenSchema } from '../shared/model.js';
import { openStorage } from './storage.js';
import { combatCommand, combatCommandSchema } from './combat-actions.js';
import { manageSchema } from './character-management.js';
import { controlRoll, reviewCommandSchema } from './roll-control.js';
import {
  submitAction,
  actionDecision,
  decisionSchema,
  resumeAutomatic,
  submitManaged,
  submitFamiliarToggle,
} from './action-workflow.js';
import { libraryCommand, libraryCommandSchema, fogCommand, fogCommandSchema } from './library.js';
import { fogReveals } from '../shared/encounter-schema.js';
import { randomUUID } from 'node:crypto';
import {
  changeResource,
  createCharacter,
  performDamage,
  resourceSchema,
  saveCharacter,
  sheetActionSchema,
  sheetCreateSchema,
  sheetDamageSchema,
  sheetSaveSchema,
} from './character-actions.js';

export async function createApp(options: {
  directory: string;
  root?: string;
  logger?: boolean;
  name?: string;
  personalLibrary?: boolean;
}) {
  const root = options.root ?? process.cwd();
  const storage = await openStorage(options.directory);
  const engine = new CampaignEngine(storage.state, storage.persist);
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 12 * 1024 * 1024 });
  const io = new Server(app.server, {
    maxHttpBufferSize: 4 * 1024 * 1024,
    pingInterval: 5000,
    pingTimeout: 5000,
  });
  const uploadDirectory = path.join(options.directory, 'maps');
  await mkdir(uploadDirectory, { recursive: true });
  const visibleToken = (person: Identity, t: (typeof engine.state.scene.tokens)[number]) =>
    person.role === 'dm' ||
    (t.visible && (t.ownerId === person.id || fogReveals(engine.state.scene, t)));
  const visibleId = (person: Identity, id: string) =>
    engine.state.scene.tokens.some((t) => t.id === id && visibleToken(person, t));

  const presence = (): Snapshot['people'] =>
    engine.state.identities.map(({ id, name, role }) => {
      const sockets = [...io.sockets.sockets.values()].filter(
        (socket) => socket.data.identity?.id === id,
      );
      const measurements = sockets
        .map((socket) => socket.data.latencyMs)
        .filter((value): value is number => typeof value === 'number');
      return {
        id,
        name,
        role,
        online: sockets.length > 0,
        ...(measurements.length ? { latencyMs: Math.min(...measurements) } : {}),
      };
    });
  const snapshot = (person: Identity): Snapshot => ({
    campaignName: options.name,
    personalLibrary: options.personalLibrary,
    personalRequests: engine.state.personalRequests.filter(
      (r) => person.role === 'dm' || r.personId === person.id,
    ),
    revision: engine.state.revision,
    settings: engine.state.settings,
    shop:
      person.role === 'dm'
        ? engine.state.shop
        : {
            ...engine.state.shop,
            offers: engine.state.shop.open ? engine.state.shop.offers : [],
            orders: engine.state.shop.orders.filter((o) => o.buyerId === person.id),
          },
    proposals: engine.state.proposals.filter(
      (p) => person.role === 'dm' || p.personId === person.id,
    ),
    compendium: engine.state.compendium.filter((e) => e.ownerId === person.id || e.shared),
    replacements: engine.state.replacements.filter(
      (r) =>
        person.role === 'dm' || (visibleId(person, r.targetId) && visibleId(person, r.sourceId)),
    ),
    scene: {
      ...engine.state.scene,
      drawings: engine.state.scene.drawings?.filter(
        (d) => person.role === 'dm' || drawingVisible(engine.state.scene, d.points),
      ),
      tokens: engine.state.scene.tokens
        .filter((token) => visibleToken(person, token))
        .map((token) => {
          const c = engine.state.characters.find((c) => c.id === token.id);
          return {
            ...token,
            ...(c
              ? {
                  vitals: {
                    state: c.lifeState ?? (c.hp.current ? 'alive' : 'unconscious'),
                    tempHP: c.hp.temp,
                  },
                  concentrating: !!c.concentration,
                  summoned: !!c.summon,
                }
              : {}),
          };
        }),
    },
    chat: engine.state.chat.filter(
      (e) =>
        person.role === 'dm' ||
        (e.visibility !== 'dm' &&
          (!e.actors || e.actors.every((id) => visibleId(person, id))) &&
          (!e.action ||
            [e.action.characterId, ...(e.action.targets ?? []).map((t) => t.id)].every((id) =>
              visibleId(person, id),
            )) &&
          (!e.roll?.review || visibleId(person, e.roll.review.actorId))),
    ),
    characters: engine.state.characters.filter(
      (c) => person.role === 'dm' || c.ownerId === person.id,
    ),
    combat:
      person.role === 'dm'
        ? engine.state.combat
        : {
            ...engine.state.combat,
            help: engine.state.combat.help?.filter(
              (h) => visibleId(person, h.helperId) && visibleId(person, h.targetId),
            ),
            opportunities: engine.state.combat.opportunities?.filter(
              (o) =>
                engine.state.characters.some(
                  (c) => c.id === o.actorId && c.ownerId === person.id,
                ) && visibleId(person, o.targetId),
            ),
            pendingMovement:
              engine.state.combat.pendingMovement &&
              engine.state.characters.some(
                (c) =>
                  c.id === engine.state.combat.pendingMovement!.actorId && c.ownerId === person.id,
              )
                ? engine.state.combat.pendingMovement
                : null,
            zones: engine.state.combat.zones.filter((zone) =>
              engine.state.scene.tokens.some(
                (t) => t.id === zone.actorId && visibleToken(person, t),
              ),
            ),
            currentId: engine.state.scene.tokens.some(
              (t) => t.id === engine.state.combat.currentId && visibleToken(person, t),
            )
              ? engine.state.combat.currentId
              : null,
            actors: engine.state.combat.actors.filter((a) =>
              engine.state.scene.tokens.some((t) => t.id === a.id && visibleToken(person, t)),
            ),
            checks: engine.state.combat.checks.filter((check) =>
              engine.state.characters.some(
                (c) => c.id === check.actorId && c.ownerId === person.id,
              ),
            ),
            effects: engine.state.combat.effects.filter((effect) =>
              engine.state.scene.tokens.some(
                (t) => t.id === effect.actorId && visibleToken(person, t),
              ),
            ),
            concentrations: engine.state.combat.concentrations
              .filter((effect) =>
                engine.state.scene.tokens.some(
                  (t) => t.id === effect.actorId && visibleToken(person, t),
                ),
              )
              .map((effect) => ({
                ...effect,
                targetIds: effect.targetIds.filter((id) =>
                  engine.state.scene.tokens.some((t) => t.id === id && visibleToken(person, t)),
                ),
              })),
          },
    me: { id: person.id, name: person.name, role: person.role, online: true },
    people: presence(),
    ...(person.role === 'dm'
      ? {
          invites: engine.state.identities
            .filter((item) => item.role === 'player')
            .map(({ id, name, credential, disabled }) => ({
              id,
              name,
              credential: disabled ? '' : credential,
              disabled,
            })),
        }
      : {}),
  });
  const broadcast = () => {
    for (const socket of [...io.sockets.sockets.values()]) {
      const current = engine.identity(socket.data.identity.credential);
      if (!current) {
        socket.emit('session:revoked');
        socket.disconnect(true);
        continue;
      }
      Object.assign(socket.data.identity, current);
      socket.emit('session:snapshot', snapshot(current));
    }
  };
  const canSee = (person: Identity, tokenId: string) =>
    engine.state.scene.tokens.some((token) => token.id === tokenId && visibleToken(person, token));
  const clearPreviews = (tokenIds: string[]) => {
    for (const tokenId of tokenIds)
      for (const socket of io.sockets.sockets.values()) {
        if (canSee(socket.data.identity, tokenId)) socket.emit('token:clear', { tokenId });
      }
  };

  app.get('/api/health', async () => ({
    ok: true,
    app: 'przystan',
    version: packageInfo.version,
    protocol: SESSION_PROTOCOL,
  }));
  app.get('/api/local-session', async (request, reply) => {
    const address = request.raw.socket.remoteAddress;
    const local = address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
    const host = request.headers.host?.split(':')[0];
    let localOrigin = true;
    try {
      if (request.headers.origin)
        localOrigin = ['localhost', '127.0.0.1', '[::1]'].includes(
          new URL(request.headers.origin).hostname,
        );
    } catch {
      localOrigin = false;
    }
    if (!local || !localOrigin || !['localhost', '127.0.0.1', '['].includes(host ?? ''))
      return reply.code(403).send({ error: 'Dołącz przez zaproszenie od prowadzącego.' });
    reply.header('Cache-Control', 'no-store');
    return {
      credential: engine.state.identities.find((person) => person.role === 'dm')!.credential,
      addresses: Object.values(networkInterfaces())
        .flat()
        .filter((item) => item && item.family === 'IPv4' && !item.internal)
        .map((item) => item!.address),
    };
  });

  await app.register(fastifyStatic, {
    root: uploadDirectory,
    prefix: '/assets/maps/',
    decorateReply: false,
  });
  const clientDirectory = path.join(root, 'dist', 'client');
  const portraitDirectory = path.join(options.directory, 'portraits');
  await mkdir(portraitDirectory, { recursive: true });
  await app.register(fastifyStatic, {
    root: portraitDirectory,
    prefix: '/assets/portraits/',
    decorateReply: false,
  });
  app.post('/api/portrait', async (request, reply) => {
    const credential = request.headers.authorization?.replace(/^Bearer /, '');
    if (!credential || !engine.identity(credential))
      return reply.code(403).send({ error: 'Najpierw dołącz do stołu.' });
    const parsed = z
      .object({
        data: z
          .string()
          .max(350000)
          .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/),
      })
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Nieprawidłowy portret PNG.' });
    const buffer = Buffer.from(parsed.data.data.split(',')[1], 'base64');
    if (
      buffer.length < 33 ||
      !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      buffer.toString('ascii', 12, 16) !== 'IHDR' ||
      buffer.readUInt32BE(16) > 512 ||
      buffer.readUInt32BE(20) > 512 ||
      !buffer.readUInt32BE(16) ||
      !buffer.readUInt32BE(20)
    )
      return reply.code(400).send({ error: 'Portret powinien mieć do 512 px na bok.' });
    const filename = createHash('sha256').update(buffer).digest('hex') + '.png';
    await writeFile(path.join(portraitDirectory, filename), buffer);
    return { url: `/assets/portraits/${filename}` };
  });
  if (existsSync(clientDirectory)) {
    await app.register(fastifyStatic, { root: clientDirectory, prefix: '/', wildcard: true });
  }

  const uploadSchema = z.object({
    name: z.string().trim().min(1).max(80),
    data: z.string().max(11 * 1024 * 1024),
    archive: z.boolean().default(false),
  });
  app.post('/api/map', async (request, reply) => {
    const credential = request.headers.authorization?.replace(/^Bearer /, '');
    const person = credential ? engine.identity(credential) : undefined;
    if (person?.role !== 'dm')
      return reply.code(403).send({ error: 'Tylko prowadzący może zmienić mapę.' });
    const parsed = uploadSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Nieprawidłowy plik mapy.' });
    const buffer = Buffer.from(parsed.data.data, 'base64');
    if (
      buffer.length < 33 ||
      buffer.length > 8 * 1024 * 1024 ||
      !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      buffer.toString('ascii', 12, 16) !== 'IHDR'
    ) {
      return reply.code(400).send({ error: 'Wybierz obraz PNG do 8 MB.' });
    }
    const width = buffer.readUInt32BE(16),
      height = buffer.readUInt32BE(20);
    if (
      width < 256 ||
      height < 256 ||
      width > 8192 ||
      height > 8192 ||
      width * height > 32_000_000
    ) {
      return reply
        .code(400)
        .send({ error: 'Mapa powinna mieć od 256 do 8192 px na bok i do 32 megapikseli.' });
    }
    const filename = `${createHash('sha256').update(buffer).digest('hex')}.png`;
    try {
      await writeFile(path.join(uploadDirectory, filename), buffer);
      if (parsed.data.archive) {
        await engine.characterCommand(person, randomUUID(), (state) =>
          state.compendium.push({
            id: randomUUID(),
            ownerId: person.id,
            name: parsed.data.name.replace(/\.[^.]+$/, ''),
            kind: 'map',
            shared: false,
            tags: [],
            data: { mapUrl: `/assets/maps/${filename}`, width, height },
          }),
        );
        broadcast();
        return { ok: true };
      }
      await engine.setScene(person, {
        name: parsed.data.name.replace(/\.[^.]+$/, ''),
        mapUrl: `/assets/maps/${filename}`,
        width,
        height,
      });
      clearPreviews(engine.state.scene.tokens.map((token) => token.id));
      broadcast();
      return { ok: true };
    } catch (error) {
      app.log.error(error);
      return reply.code(500).send({ error: 'Nie udało się zapisać mapy. Spróbuj ponownie.' });
    }
  });

  io.use((socket, next) => {
    if (
      socket.handshake.auth?.protocol !== undefined &&
      socket.handshake.auth.protocol !== SESSION_PROTOCOL
    )
      return next(
        new Error('Niezgodny protokół połączenia. Uruchom tę samą wersję Przystani co DM.'),
      );
    const parsed = authSchema.safeParse(socket.handshake.auth);
    const person = parsed.success ? engine.identity(parsed.data.credential) : undefined;
    if (!person) return next(new Error('Zaproszenie jest nieprawidłowe. Poproś DM-a o nowy link.'));
    socket.data.identity = person;
    next();
  });

  let presenceTimer: ReturnType<typeof setTimeout> | undefined;
  const publishPresence = () => {
    if (presenceTimer) return;
    presenceTimer = setTimeout(() => {
      presenceTimer = undefined;
      io.emit('session:presence', presence());
    }, 120);
    presenceTimer.unref();
  };

  io.on('connection', (socket) => {
    const person: Identity = socket.data.identity;
    const probe = () => {
      const started = performance.now();
      socket.timeout(3000).emit('session:probe', (error: Error | null) => {
        if (error || !socket.connected) return;
        socket.data.latencyMs = Math.max(0, Math.round(performance.now() - started));
        publishPresence();
      });
    };
    const probeTimer = setInterval(probe, 5000);
    probeTimer.unref();
    probe();
    const buckets = new Map<string, { started: number; count: number }>();
    const rate = (label: string, limit = 100) => {
      let bucket = buckets.get(label);
      if (!bucket || Date.now() - bucket.started > 1000) {
        bucket = { started: Date.now(), count: 0 };
        buckets.set(label, bucket);
      }
      if (++bucket.count > limit) throw new RuleError('Zbyt wiele żądań. Poczekaj chwilę.');
    };
    const handle = <T>(
      label: string,
      schema: z.ZodType<T>,
      operation: (input: T) => unknown,
      changed = false,
      limit = 100,
    ) => {
      socket.on(label, async (raw: unknown, acknowledge?: (result: Ack<unknown>) => void) => {
        try {
          const current = engine.identity(person.credential);
          if (!current)
            throw new RuleError('Zaproszenie zostało cofnięte. Poproś DM-a o nowy link.');
          Object.assign(person, current);
          rate(label, limit);
          const input = schema.parse(raw);
          const result = await operation(input);
          if (changed) broadcast();
          if (typeof acknowledge === 'function') acknowledge({ ok: true, data: result });
        } catch (error) {
          const message =
            error instanceof RuleError
              ? error.message
              : error instanceof z.ZodError
                ? 'Nieprawidłowe dane działania.'
                : 'Nie udało się zapisać działania. Spróbuj ponownie.';
          if (!(error instanceof RuleError) && !(error instanceof z.ZodError)) app.log.error(error);
          if (typeof acknowledge === 'function') acknowledge({ ok: false, error: message });
        }
      });
    };

    handle('token:begin', beginSchema, (input) =>
      engine.begin(person, socket.id, input.tokenId, input.dragId),
    );
    handle('token:preview', previewSchema, (input) => {
      const preview = engine.preview(person, socket.id, input);
      if (preview)
        for (const recipient of io.sockets.sockets.values()) {
          if (
            recipient.id !== socket.id &&
            canSee(recipient.data.identity, input.tokenId) &&
            (recipient.data.identity.role === 'dm' ||
              person.id === recipient.data.identity.id ||
              fogReveals(engine.state.scene, input))
          )
            recipient.volatile.emit('token:preview', preview);
        }
    });
    handle(
      'token:commit',
      commitSchema,
      async (input) => {
        const result = await engine.commit(person, socket.id, input);
        clearPreviews([input.tokenId]);
        return result;
      },
      true,
    );
    handle('token:cancel', beginSchema, (input) => {
      if (engine.cancel(socket.id, input.tokenId, input.dragId)) clearPreviews([input.tokenId]);
    });
    handle(
      'token:visibility',
      z.object({ tokenId: z.string().max(80), visible: z.boolean() }),
      (input) => engine.setVisibility(person, input.tokenId, input.visible),
      true,
    );
    handle(
      'chat:message',
      messageSchema,
      (input) => engine.message(person, input.requestId, input.text),
      true,
      4,
    );
    handle(
      'dice:roll',
      rollSchema,
      (input) => engine.roll(person, input.requestId, input.mode),
      true,
      4,
    );
    handle(
      'token:formation',
      z.object({
        requestId: z.string().uuid(),
        members: z
          .array(z.object({ id: z.string(), revision: z.number().int() }))
          .min(1)
          .max(100),
        dx: z.number().int().min(-500).max(500),
        dy: z.number().int().min(-500).max(500),
      }),
      (input) => engine.formation(person, input.requestId, input.members, input.dx, input.dy),
      true,
      5,
    );
    handle(
      'token:form',
      z.object({
        requestId: z.string().uuid(),
        tokenId: z.string(),
        naturalFlight: z.boolean().optional(),
        altitude: tokenSchema.shape.altitude,
        declaredSize: tokenSchema.shape.declaredSize.nullable(),
      }),
      (input) =>
        engine.characterCommand(person, input.requestId, (state) => {
          const token = state.scene.tokens.find((t) => t.id === input.tokenId);
          const card = state.characters.find((c) => c.id === input.tokenId);
          if (
            !token ||
            !card ||
            !canControl(person, token) ||
            (person.role !== 'dm' && card.ownerId !== person.id)
          )
            throw new RuleError('Wybierz własną postać.');
          if (input.naturalFlight !== undefined || input.altitude !== undefined) {
            const natural = input.naturalFlight ?? token.naturalFlight;
            const altitude =
              input.altitude ?? (natural || card.flight.active ? (token.altitude ?? 0) : 0);
            if (altitude && !natural && !card.flight.active)
              throw new RuleError('Najpierw włącz lot.');
            if (state.combat.pendingMovement) throw new RuleError('Najpierw rozlicz reakcje.');
            if (altitude !== (token.altitude ?? 0)) {
              const next = { x: token.x, y: token.y, altitude };
              if (spendMovement(state, token.id, token, next)) {
                if (!token.flying) token.naturalFlight = true;
              } else token.altitude = altitude;
              token.revision++;
            }
            if (!state.combat.pendingMovement) token.naturalFlight = natural;
          }
          if (input.declaredSize !== undefined)
            token.declaredSize = input.declaredSize ?? undefined;
        }),
      true,
      8,
    );
    handle(
      'scene:grid',
      gridSchema,
      async (input) => {
        await engine.setScene(person, { grid: input });
        clearPreviews(engine.state.scene.tokens.map((token) => token.id));
      },
      true,
      4,
    );
    handle(
      'players:command',
      playerCommandSchema,
      async (input) => {
        await engine.characterCommand(person, input.requestId, (state) =>
          managePlayers(state, person, input),
        );
        clearPreviews(engine.expireLocks());
      },
      true,
      12,
    );
    handle('session:sync', z.object({}), () => snapshot(person));
    handle(
      'shop:command',
      shopCommandSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          shopCommand(state, person, input),
        ),
      true,
      12,
    );
    handle(
      'scene:annotation',
      annotationCommandSchema,
      async (input) => {
        if (input.kind === 'ping') {
          const ping = annotationCommand(engine.state, person, input);
          if (ping)
            for (const recipient of io.sockets.sockets.values()) {
              const viewer: Identity = recipient.data.identity;
              if (viewer.role === 'dm' || fogReveals(engine.state.scene, ping))
                recipient.emit('scene:ping', ping);
            }
          return;
        }
        await engine.characterCommand(person, input.requestId, (state) =>
          annotationCommand(state, person, input),
        );
        broadcast();
      },
      false,
      12,
    );
    handle(
      'scene:fog',
      fogCommandSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          fogCommand(state, person, input),
        ),
      true,
      15,
    );
    handle(
      'magic-item:store',
      magicStoreSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          storeSpell(state, person, input),
        ),
      true,
      6,
    );
    handle(
      'library:command',
      libraryCommandSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          libraryCommand(state, person, input),
        ),
      true,
      10,
    );
    handle(
      'action:decision',
      decisionSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, d20, die) =>
          actionDecision(state, person, input, d20, die),
        ),
      true,
      12,
    );
    handle(
      'familiar:toggle',
      z.object({
        requestId: z.string().uuid(),
        id: z.string().max(80),
        show: z.boolean(),
        point: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
      }),
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          submitFamiliarToggle(state, person, input),
        ),
      true,
      8,
    );
    handle(
      'builder:roll',
      z.object({ requestId: z.string().uuid() }),
      (input) =>
        engine.characterCommand(person, input.requestId, (state, _d20, die) => {
          const groups = Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => die(6))),
            scores = groups.map((g) => g.reduce((n, v) => n + v, 0) - Math.min(...g));
          state.chat.push({
            id: input.requestId,
            author: person.name,
            at: new Date().toISOString(),
            kind: 'roll',
            text: 'Atrybuty 4d6, odrzuć najniższą',
            roll: {
              mode: 'normal',
              dice: groups.flat(),
              result: scores.reduce((n, v) => n + v, 0),
              label: `Atrybuty: ${scores.join(', ')}`,
              groups: groups.map((g, i) => ({
                label: `Atrybut ${i + 1}: ${scores[i]} (najniższa odrzucona)`,
                sides: 6,
                dice: g,
                bonus: 0,
                sign: 1,
              })),
            },
          });
          state.chat = state.chat.slice(-150);
          return scores;
        }),
      true,
      2,
    );
    handle(
      'personal:submit',
      personalSubmitSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          submitPersonalCharacter(state, person, input),
        ),
      true,
      2,
    );
    handle(
      'personal:decision',
      personalDecisionSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, _d20, die) =>
          decidePersonalCharacter(state, person, input, die),
        ),
      true,
      6,
    );
    handle(
      'character:manage',
      manageSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, _d20, die) =>
          submitManaged(state, person, input, die),
        ),
      true,
      8,
    );
    handle(
      'dice:review',
      reviewCommandSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, d20, die) => {
          controlRoll(state, person, input, d20);
          resumeAutomatic(state, d20, die);
        }),
      true,
      12,
    );
    handle(
      'dice:custom',
      customRollSchema,
      (input) => engine.customRoll(person, input.requestId, input.expression),
      true,
      8,
    );
    handle(
      'combat:command',
      combatCommandSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, d20, die) => {
          combatCommand(state, person, input, d20, die);
          resumeAutomatic(state, d20, die);
        }),
      true,
      12,
    );
    handle(
      'character:create',
      sheetCreateSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          createCharacter(state, person, input),
        ),
      true,
      4,
    );
    handle(
      'character:save',
      sheetSaveSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          saveCharacter(state, person, input.character),
        ),
      true,
      4,
    );
    handle(
      'character:resource',
      resourceSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state) =>
          changeResource(state, person, input),
        ),
      true,
      8,
    );
    handle(
      'character:action',
      sheetActionSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, d20, die) =>
          submitAction(state, person, input, d20, die),
        ),
      true,
      4,
    );
    handle(
      'character:damage',
      sheetDamageSchema,
      (input) =>
        engine.characterCommand(person, input.requestId, (state, _d20, die) =>
          performDamage(state, person, input, die),
        ),
      true,
      4,
    );
    handle('session:ping', z.object({}), () => Date.now());
    broadcast();
    socket.on('disconnect', () => {
      clearInterval(probeTimer);
      clearPreviews(engine.releaseSocket(socket.id));
      broadcast();
    });
  });

  const sweeper = setInterval(() => clearPreviews(engine.expireLocks()), 1000);
  sweeper.unref();
  const close = async () => {
    clearInterval(sweeper);
    clearTimeout(presenceTimer);
    await new Promise<void>((resolve) => io.close(() => resolve()));
    await app.close();
  };
  return { app, io, engine, close, broadcast };
}
