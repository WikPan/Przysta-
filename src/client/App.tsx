import { DiagnosticsPanel } from './DiagnosticsPanel';
import { Activity as NetworkPulse } from 'lucide-react';
import { listenToPanel, sendToMap, openPanel, droppedId } from './companion';
import { creatureCatalog } from '../shared/creature-catalog';
import { MonitorUp } from 'lucide-react';
import { MapCalibration } from './MapCalibration';
import type { MeasureTool } from '../shared/map-measurement';
import { PartyEquipment } from './PartyEquipment';
import { ConnectionHelp } from './ConnectionHelp';
import { damageKey, damageNames } from '../shared/progression-schema';
import { SessionMonitor } from './SessionMonitor';
import { DamageBadge } from './DamageBadge';
import { PlayerManager } from './PlayerManager';
import { ShoppingBag, PawPrint, MapPin, Pencil, Undo2 } from 'lucide-react';
import { CreaturePalette, type CreatureEntry } from './CreaturePalette';
import { ShopPanel } from './ShopPanel';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Dice5,
  Eye,
  EyeOff,
  Focus,
  Grid2X2,
  HelpCircle,
  ImagePlus,
  LoaderCircle,
  Map,
  MessageSquare,
  Minus,
  MousePointer2,
  Plus,
  Ruler,
  Send,
  Settings2,
  Shield,
  Sparkles,
  Users,
  UserRound,
  WifiOff,
  X,
  Zap,
  Sword,
} from 'lucide-react';
import { canControl, type ChatEntry, type Grid, type Token } from '../shared/model';
import { MapCanvas, type MapHandle } from './MapCanvas';
import { useSession, type Session } from './useSession';
import { createId } from './id';
import { CharacterWorkspace, type SheetTab } from './CharacterWorkspace';
import { QuickActionDock } from './QuickActionDock';
import { FormControls } from './TableTools';
import { signed } from '../shared/characters';
import { CombatChecks, CombatPanel, CombatSetup, StatusIcon } from './CombatPanel';
import { CastComposer, type TargetPreview } from './CastComposer';
import { CharacterManager, LibraryPanel } from './LibraryPanel';
import { SideLibrary } from './SideLibrary';
import { ActionInbox, PersonalInbox } from './EncounterTools';
import './encounter.css';
import type { CastIntent } from '../shared/combat';
import { RollInspect, rollDescription } from './Inspect';
import { RollAnimation } from './DiceConsole';
import { SessionTools } from './SessionTools';
import { usePreferences } from './Preferences';
import { TurnQueue } from './TurnQueue';
import { RollDecisions } from './RollDecisions';
import { ReactionPanel } from './ReactionPanel';
import type { PlacementSignal, TargetClick } from './CastComposer';
import { TurnRibbon } from './CombatPanel';
import { AreaLegend } from './CombatPanel';

type Dialog = 'diagnostics' | 'invite' | 'map' | 'help' | 'combat' | null;
const modeLabels = { normal: 'Normalnie', advantage: 'Advantage', disadvantage: 'Disadvantage' };

function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? 'small' : ''}`}>
      <span className="brand-mark">
        <Dice5 strokeWidth={1.2} />
      </span>
      {!small && (
        <div>
          <strong>PRZYSTAŃ</strong>
          <span>TWÓJ STÓŁ RPG</span>
        </div>
      )}
    </div>
  );
}

function Modal({
  title,
  subtitle,
  children,
  close,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  close: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () =>
      [
        ...container.current!.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href]',
        ),
      ].filter((item) => !item.hasAttribute('disabled'));
    focusable()[0]?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') {
        const items = focusable(),
          index = items.indexOf(document.activeElement as HTMLElement);
        if ((event.shiftKey && index <= 0) || (!event.shiftKey && index === items.length - 1)) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, [close]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="modal" ref={container} role="dialog" aria-modal="true" aria-label={title}>
        <button className="icon-button modal-close" aria-label="Zamknij okno" onClick={close}>
          <X size={19} />
        </button>
        <span className="eyebrow">PRZYSTAŃ · TWÓJ STÓŁ</span>
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function Chat({
  session,
  compact = false,
  channel = 'rolls',
  notify,
}: {
  session: Session;
  compact?: boolean;
  channel?: 'chat' | 'rolls';
  notify: (message: string) => void;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const messages = (session.snapshot?.chat ?? []).filter((e) =>
    channel === 'chat' ? e.kind === 'message' && !e.action : e.kind !== 'message' || !!e.action,
  );
  useEffect(() => {
    if (pinned.current) bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, channel]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await session.request('chat:message', { requestId: createId(), text: text.trim() });
      setText('');
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <section className={`chat ${compact ? 'compact' : ''}`} aria-label="Czat sesji">
      <div className="section-heading">
        <h3>
          <MessageSquare size={15} /> {channel === 'chat' ? 'Rozmowa' : 'Rzuty i zdarzenia'}
        </h3>
        <span className="tiny-label">NA ŻYWO</span>
      </div>
      <div
        className="chat-history"
        ref={list}
        onScroll={() => {
          const node = list.current!;
          pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 50;
        }}
      >
        {messages.length === 0 && (
          <div className="chat-empty">
            <span className="empty-diamond">✧</span>
            <strong>Tu zaczyna się opowieść</strong>
            <p>Napisz do drużyny albo wykonaj pierwszy rzut.</p>
          </div>
        )}
        {messages.map((entry) => (
          <ChatCard key={entry.id} entry={entry} session={session} notify={notify} />
        ))}
        <div ref={bottom} />
      </div>
      {channel === 'chat' && (
        <form className="chat-input" onSubmit={submit}>
          <input
            aria-label="Wiadomość do drużyny"
            placeholder="Napisz do drużyny…"
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={session.status !== 'online'}
          />
          <button
            className="icon-button"
            type="submit"
            aria-label="Wyślij wiadomość"
            disabled={!text.trim() || sending || session.status !== 'online'}
          >
            <Send size={16} />
          </button>
        </form>
      )}
    </section>
  );
}

function ChatCard({
  entry,
  session,
  notify,
}: {
  entry: ChatEntry;
  session: Session;
  notify: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const action = entry.action;
  const canRollDamage =
    action && session.snapshot?.characters.some((c) => c.id === action.characterId);
  const damage = async () => {
    if (!action || busy) return;
    setBusy(true);
    try {
      await session.request('character:damage', {
        requestId: createId(),
        characterId: action.characterId,
        entryId: entry.id,
      });
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className={`chat-entry ${entry.kind}`} data-testid={`chat-${entry.id}`}>
      <div className="chat-byline">
        <strong>
          {session.snapshot?.scene.tokens.find((t) => t.id === entry.roll?.review?.actorId)?.name ??
            entry.author}
        </strong>
        <time>
          {new Date(entry.at).toLocaleTimeString('pl', { hour: '2-digit', minute: '2-digit' })}
        </time>
      </div>
      {entry.roll ? (
        <div
          className={`roll-card die-${entry.roll.groups?.[0]?.sides ?? 20}`}
          title={rollDescription(entry)}
        >
          <div className="die-badge">
            <RollInspect entry={entry} />
          </div>
          <div>
            <strong>{entry.roll.label ?? 'Rzut k20'}</strong>
            <span>
              {modeLabels[entry.roll.mode]}
              {entry.roll.formula
                ? ` · ${entry.roll.formula}`
                : entry.roll.bonus !== undefined
                  ? ` · bonus ${signed(entry.roll.bonus)}`
                  : ''}
            </span>
          </div>
          <b className="roll-value">{entry.roll.result}</b>
        </div>
      ) : (
        <p>{entry.text}</p>
      )}
      {entry.roll?.groups?.some((g) =>
        [
          'acid',
          'bludgeoning',
          'cold',
          'fire',
          'force',
          'lightning',
          'necrotic',
          'piercing',
          'poison',
          'psychic',
          'radiant',
          'slashing',
          'thunder',
        ].includes(damageKey(g.label)),
      ) && (
        <div className="roll-damage-types">
          {[...new Set(entry.roll.groups.map((g) => damageKey(g.label)))]
            .filter((key) => damageNames[key])
            .map((key) => (
              <DamageBadge key={key} type={key} />
            ))}
        </div>
      )}
      {action?.critical && <div className="roll-detail">Naturalne 20 · podwójne kości obrażeń</div>}
      {canRollDamage && !action.resolved && !action.automatic && (
        <button
          className="chat-damage"
          disabled={busy || session.status !== 'online'}
          onClick={() => void damage()}
        >
          Rzuć obrażenia
        </button>
      )}
      {action?.resolved && (
        <span className="damage-resolved">
          {action.targets
            ? action.targets.some((t) => !t.applied)
              ? 'DM rozstrzyga skutki'
              : 'Skutki rozliczone'
            : 'Obrażenia rzucone'}
        </span>
      )}
      {action?.outcome && (
        <span className={`action-outcome outcome-${action.outcome}`}>
          {action.outcome === 'miss'
            ? 'Pudło'
            : action.outcome === 'hit'
              ? 'Trafienie'
              : action.outcome === 'applied'
                ? 'Rozliczono automatycznie'
                : action.outcome === 'cancelled'
                  ? 'Przerwano'
                  : 'Rzut obronny'}
        </span>
      )}
    </article>
  );
}

function InviteDialog({ session, notify }: { session: Session; notify: (value: string) => void }) {
  return <PlayerManager session={session} notify={notify} />;
}

function MapDialog({
  session,
  notify,
  close,
}: {
  session: Session;
  notify: (value: string) => void;
  close: () => void;
}) {
  const scene = session.snapshot!.scene;
  const [grid, setGrid] = useState<Grid>({ ...scene.grid });
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await session.request('scene:grid', grid);
      notify('Siatka zapisana dla wszystkich uczestników.');
      close();
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Wybierz PNG do 8 MB.');
      const bitmap = await createImageBitmap(file);
      if (
        bitmap.width < 256 ||
        bitmap.height < 256 ||
        bitmap.width > 8192 ||
        bitmap.height > 8192 ||
        bitmap.width * bitmap.height > 32_000_000
      ) {
        bitmap.close();
        throw new Error('Mapa powinna mieć 256–8192 px na bok i do 32 megapikseli.');
      }
      bitmap.close();
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const response = await fetch('/api/map', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.credential}`,
        },
        body: JSON.stringify({ name: file.name, data }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error);
      }
      notify('Nowa mapa jest już przy stole. Dopasuj do niej siatkę.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Nie można odczytać tego obrazu.');
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };
  return (
    <>
      <button className="upload-zone" disabled={busy} onClick={() => fileInput.current?.click()}>
        <ImagePlus size={27} />
        <strong>Wgraj własną mapę</strong>
        <span>PNG do 8 MB · minimum 256 × 256 px</span>
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/png"
        className="visually-hidden"
        aria-label="Plik mapy PNG"
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      <MapCalibration scene={scene} grid={grid} change={setGrid} />
      <form onSubmit={submit}>
        <div className="form-divider">
          <Grid2X2 size={16} />
          <strong>Dopasowanie siatki</strong>
        </div>
        <div className="grid-fields">
          {(
            [
              { key: 'size', label: 'Rozmiar kratki', min: 24 },
              { key: 'offsetX', label: 'Przesunięcie X', min: 0 },
              { key: 'offsetY', label: 'Przesunięcie Y', min: 0 },
            ] as const
          ).map((field) => (
            <label key={field.key}>
              <span>{field.label}</span>
              <div>
                <input
                  aria-label={field.label}
                  type="number"
                  required
                  min={field.min}
                  max={200}
                  value={grid[field.key]}
                  onChange={(event) =>
                    setGrid((previous) => ({
                      ...previous,
                      [field.key]: Number(event.target.value),
                    }))
                  }
                />
                <small>px</small>
              </div>
            </label>
          ))}
        </div>
        <p className="field-note">
          1 kratka = 5 stóp. Zmiana siatki dopasuje pozycje tokenów. Siatkę już narysowaną na
          obrazie możesz oglądać z wyłączoną nakładką.
        </p>
        <button className="button primary wide" type="submit" disabled={busy}>
          {busy ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />} Zapisz siatkę
        </button>
      </form>
    </>
  );
}

function JoinScreen({ session }: { session: Session }) {
  const [code, setCode] = useState(new URLSearchParams(location.search).get('join') ?? '');
  const loading = session.status === 'loading' || session.status === 'joining';
  return (
    <div className="join-screen">
      <div className="join-art" />
      <div className="join-card">
        <Brand />
        <span className="eyebrow">MIEJSCE NA WASZE OPOWIEŚCI</span>
        <h1>
          Cała drużyna.
          <br />
          Przy jednym stole.
        </h1>
        <p>Wspólna mapa, własna postać i przygoda, którą tworzycie razem.</p>
        {loading ? (
          <div className="joining">
            <LoaderCircle size={18} className="spin" /> Łączę z gospodarzem…
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              session.join(code);
            }}
          >
            <label className="field-label" htmlFor="invite-code">
              Zaproszenie od prowadzącego
            </label>
            <input
              id="invite-code"
              className="text-field"
              value={code}
              onChange={(event) => {
                try {
                  setCode(
                    new URL(event.target.value).searchParams.get('join') ?? event.target.value,
                  );
                } catch {
                  setCode(event.target.value);
                }
              }}
              placeholder="Wklej link lub kod zaproszenia"
              required
            />
            <button type="submit" className="button primary wide">
              Dołącz do stołu <ArrowUpRight size={17} />
            </button>
            {session.error && (
              <p className="error-text" role="alert">
                {session.error}
              </p>
            )}
          </form>
        )}
        <ConnectionHelp problem={session.problem} />
        <span className="join-footer">
          <Shield size={13} /> Kampania zostaje u gospodarza · połączenie przez LAN / VPN
        </span>
      </div>
    </div>
  );
}

export function App() {
  const session = useSession();
  const [selected, setSelected] = useState<string | null>(() =>
    new URLSearchParams(location.search).get('character'),
  );
  const [tab, setTab] = useState<'scene' | 'chat' | 'rolls' | 'library'>('scene');
  const [sidebarOpen, setSidebarOpen] = useState(
    () => localStorage.getItem('przystan:sidebar') !== 'closed',
  );
  useEffect(() => {
    localStorage.setItem('przystan:sidebar', sidebarOpen ? 'open' : 'closed');
  }, [sidebarOpen]);
  const [view, setView] = useState<'map' | 'manager' | 'library' | SheetTab>(() => {
    const value = new URLSearchParams(location.search).get('view');
    if (value === 'manager' || value === 'library') return value;
    return ['sheet', 'inventory', 'spells', 'actions'].includes(value ?? '')
      ? (value as SheetTab)
      : 'map';
  });
  const detached = new URLSearchParams(location.search).get('detached') === '1';
  const [fastOpen, setFastOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false),
    [creatureOpen, setCreatureOpen] = useState(false),
    [placement, setPlacement] = useState<{ entry: CreatureEntry; repeat: boolean } | null>(null),
    [annotationTool, setAnnotationTool] = useState<'ping' | 'draw' | null>(null),
    [annotationColor, setAnnotationColor] = useState('#60bcd0');
  const [fogTool, setFogTool] = useState<{ reveal: boolean; radius: number } | null>(null);
  const fogPaintTime = useRef(0);
  const [castIntent, setCastIntent] = useState<CastIntent | null>(null);
  const [castPoint, setCastPoint] = useState<{ x: number; y: number } | null>(null);
  const [targetPreview, setTargetPreview] = useState<TargetPreview | null>(null);
  const [castConfirm, setCastConfirm] = useState<PlacementSignal | null>(null),
    [targetClick, setTargetClick] = useState<TargetClick | null>(null);
  const [toast, setToast] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 4500);
  }, []);

  const beginPlacement = (entry: CreatureEntry, repeat: boolean) => {
    if (detached) {
      if (session.snapshot)
        sendToMap(session.snapshot.me.id, { kind: 'place', id: entry.id, repeat }, notify);
      return;
    }
    setPlacement({ entry, repeat });
    setTool('move');
    setCreatureOpen(false);
    setView('map');
    setCastIntent(null);
    setTargetPreview(null);
    setFogTool(null);
    setAnnotationTool(null);
    setFastOpen(false);
  };
  const spawnAt = async (entry: CreatureEntry, point: { x: number; y: number }) => {
    try {
      await session.request('library:command', {
        requestId: createId(),
        kind: 'spawn',
        entry,
        point,
      });
      if (!placement?.repeat) setPlacement(null);
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const applyMap = async (entry: CreatureEntry) => {
    try {
      await session.request('library:command', { requestId: createId(), kind: 'apply', entry });
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const openIntent = useCallback(
    (value: CastIntent) => {
      if (detached) {
        if (session.snapshot)
          sendToMap(session.snapshot.me.id, { kind: 'cast', intent: value }, notify);
        return;
      }
      setFogTool(null);
      setAnnotationTool(null);
      setPlacement(null);
      setCreatureOpen(false);
      setTool('move');
      setFastOpen(false);
      setTargetPreview(null);
      setCastIntent(value);
      setSelected(value.characterId);
      setCastPoint(null);
      setCastConfirm(null);
      setTargetClick(null);
      setView('map');
    },
    [detached, session.snapshot?.me.id, notify],
  );
  const findEntry = (id: string) =>
    creatureCatalog.find((e) => e.id === id) ??
    session.snapshot?.compendium?.find((e) => e.id === id);
  const panelRef = useRef({ session, beginPlacement, openIntent, findEntry });
  panelRef.current = { session, beginPlacement, openIntent, findEntry };
  useEffect(() => {
    const id = session.snapshot?.me.id;
    if (!id || detached) return;
    return listenToPanel(id, (value) => {
      const p = panelRef.current,
        s = p.session.snapshot;
      if (!s || p.session.status !== 'online' || s.me.id !== id) return false;
      if (value.kind === 'place' && s.me.role === 'dm') {
        const e = p.findEntry(value.id);
        if (!e || e.kind !== 'creature') return false;
        p.beginPlacement(e, !!value.repeat);
        return true;
      }
      if (value.kind === 'cast') {
        const v = value.intent;
        if (
          !v ||
          !['weapon', 'spell'].includes(v.kind) ||
          typeof v.key !== 'string' ||
          !s.characters.some(
            (c) =>
              c.id === v.characterId &&
              (s.me.role === 'dm' || c.ownerId === id || c.summon?.controllerId === id),
          )
        )
          return false;
        p.openIntent(v);
        return true;
      }
      return false;
    });
  }, [detached, session.snapshot?.me.id]);
  useEffect(() => {
    if (!session.snapshot?.combat.active) {
      setCastIntent(null);
      setTargetPreview(null);
    }
  }, [session.snapshot?.combat.active]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [gridVisible, setGridVisible] = useState(true);
  const [measureSize, setMeasureSize] = useState(20);
  const [tool, setTool] = useState<MeasureTool>('move');
  const [metrics, setMetrics] = useState({ zoom: 100, fps: 0 });

  const [tools, setTools] = useState<'dice' | 'settings' | null>(null);
  usePreferences();
  const mapRef = useRef<MapHandle>(null);
  const snap = session.snapshot;
  const scout = snap?.characters.find(
    (v) =>
      v.ownerId === snap.me.id &&
      v.summon?.projection &&
      snap.combat.effects.some(
        (e) =>
          e.actorId === v.summon?.parentId &&
          e.tags.includes('avatar-sight') &&
          e.tags.includes(v.id),
      ),
  )?.id;
  useEffect(() => {
    if (scout) mapRef.current?.centerToken(scout);
  }, [scout]);
  useEffect(() => {
    const snapshot = session.snapshot;
    if (detached || !snapshot?.combat.currentId) return;
    const active = snapshot.characters.find((c) => c.id === snapshot.combat.currentId);
    if (!active) return;
    if (snapshot.me.role === 'dm' || active.ownerId === snapshot.me.id) {
      setSelected(active.id);
    }
  }, [session.snapshot?.combat.currentId]);
  const closeDialog = useCallback(() => setDialog(null), []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  if (!session.snapshot) return <JoinScreen session={session} />;
  const { scene, me, people } = session.snapshot;
  const isDM = me.role === 'dm';
  const token = scene.tokens.find((item) => item.id === selected);
  const formCard =
    token && canControl(me, token)
      ? session.snapshot.characters.find((c) => c.id === token.id)
      : undefined;
  const onlineCount = people.filter((person) => person.online).length;
  const online = session.status === 'online';
  if (new URLSearchParams(location.search).get('dice') === '1')
    return (
      <div className="dice-only-window">
        <SessionTools session={session} notify={notify} close={() => window.close()} detached />
        {shopOpen && (
          <ShopPanel
            session={session}
            selected={selected}
            notify={notify}
            close={() => setShopOpen(false)}
          />
        )}
        <div className="dm-decision-dock">
          <PersonalInbox session={session} notify={notify} />
          <ActionInbox session={session} notify={notify} />
        </div>
        <ReactionPanel session={session} notify={notify} onIntent={openIntent} />
        <RollDecisions session={session} notify={notify} />
        <RollAnimation session={session} />
        {toast && <p role="status">{toast}</p>}
      </div>
    );
  const previewPlayer = () => {
    const invite =
      session.snapshot!.invites?.find((p) => p.id === 'borin' && !p.disabled) ??
      session.snapshot!.invites?.find((p) => !p.disabled);
    if (!invite) {
      notify('Dodaj gracza w panelu „Zaproś graczy”, aby otworzyć podgląd.');
      return;
    }
    const url = new URL(location.origin);
    url.searchParams.set('join', invite.credential);
    if (!window.open(url.toString(), 'przystan-player'))
      notify('Zezwól na otwieranie okien dla Przystani.');
  };
  if (detached)
    return (
      <div className={`app-shell detached-sheet ${isDM ? 'dm-mode' : 'player-mode'}`}>
        {view === 'library' ? (
          <LibraryPanel
            session={session}
            notify={notify}
            selected={selected}
            placeCreature={beginPlacement}
            detached
          />
        ) : (
          <CharacterWorkspace
            session={session}
            initialId={selected}
            tab={view === 'map' || view === 'manager' ? 'sheet' : view}
            setTab={setView}
            back={() => window.close()}
            notify={notify}
            onIntent={openIntent}
            detached
          />
        )}
        {toast && (
          <div className="toast" role="status">
            {toast}
            <button
              className="icon-button"
              aria-label="Zamknij powiadomienie"
              onClick={() => setToast('')}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    );

  const tokenRow = (item: Token) => (
    <button
      key={item.id}
      className={`token-row ${item.id === selected ? 'selected' : ''}`}
      data-testid={`token-${item.id}`}
      data-x={item.x}
      data-y={item.y}
      onClick={() => {
        setSelected(item.id);
        mapRef.current?.centerToken(item.id);
      }}
    >
      <span
        className={`token-avatar ${item.kind}`}
        style={{ '--avatar': item.color } as React.CSSProperties}
      >
        {item.initials}
      </span>
      <span className="token-info">
        <strong>
          {item.name}
          {item.flying && <em>↑ Lot {item.altitude ?? 0}′</em>}
          {item.concentrating && <em>◎ Koncentracja</em>}
          {item.ownerId === me.id && <em>TY</em>}
        </strong>
        <span>{item.visible ? item.subtitle : 'Ukryty przed graczami'}</span>
        <span className="token-statuses">
          {session
            .snapshot!.combat.effects.filter((e) => e.actorId === item.id)
            .map((e) => (
              <StatusIcon key={e.id} condition={e.condition} label={e.label} />
            ))}
        </span>
      </span>
      {!item.visible ? (
        <EyeOff size={14} className="muted" />
      ) : (
        <span
          className={`presence ${people.some((person) => person.id === item.ownerId && person.online) ? 'online' : ''}`}
        />
      )}
    </button>
  );

  return (
    <div
      className={`app-shell ${isDM ? 'dm-mode' : 'player-mode'} ${castIntent ? 'targeting-open' : ''}`}
    >
      {session.status === 'offline' && (
        <div className="connection-interrupted" role="status">
          <strong>Połączenie przerwane · próbuję ponownie</strong>
          <ConnectionHelp problem={session.problem} compact />
        </div>
      )}
      <header className="topbar">
        <Brand />
        <div className="topbar-divider" />
        <div className="campaign-label">
          <span>{session.snapshot?.campaignName ? 'TWÓJ STÓŁ RPG' : 'KAMPANIA TESTOWA'}</span>
          <strong>
            {session.snapshot?.campaignName ?? 'Nowa opowieść'} <ChevronDown size={13} />
          </strong>
        </div>
        <div className="topbar-space" />
        <div className="connection-status" data-testid="connection-status">
          <span className={`presence ${online ? 'online' : ''}`} />
          {online ? 'Stół połączony' : 'Łączę ponownie…'}
          {session.ping !== null && <small>{session.ping} ms</small>}
        </div>
        <button
          className="button secondary sidebar-toggle"
          aria-label={sidebarOpen ? 'Schowaj prawy panel' : 'Pokaż prawy panel'}
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((v) => !v)}
        >
          {sidebarOpen ? <ChevronRight size={16} /> : <MessageSquare size={16} />}
          <span>
            {sidebarOpen ? 'Schowaj panel' : 'Czat i rzuty'}
            {session.snapshot.proposals?.length ? ` · ${session.snapshot.proposals.length}` : ''}
          </span>
        </button>
        <SessionMonitor snapshot={session.snapshot} />
        {isDM && (
          <button
            type="button"
            className="button secondary"
            title="Diagnostyka stołu"
            aria-label="Diagnostyka stołu"
            onClick={() => setDialog('diagnostics')}
          >
            <NetworkPulse size={17} />
          </button>
        )}
        {isDM && (
          <button className="button primary invite-button" onClick={() => setDialog('invite')}>
            <Plus size={16} /> Zaproś graczy
          </button>
        )}
        <div className="user-pill">
          <span className="user-avatar">{isDM ? <Shield size={16} /> : me.name.slice(0, 2)}</span>
          <span>
            {me.name}
            <small>{isDM ? 'Mistrz gry' : 'Gracz'}</small>
          </span>
        </div>
        {isDM && (
          <button className="button secondary preview-player" onClick={previewPlayer}>
            Podgląd gracza ↗
          </button>
        )}
      </header>
      <div className={`workspace ${sidebarOpen ? '' : 'sidebar-closed'}`}>
        <nav className="rail" aria-label="Nawigacja stołu">
          <div className="rail-main">
            <button
              className={tools === 'dice' ? 'active' : ''}
              title="Kości i rzuty"
              aria-label="Kości i rzuty"
              onClick={() => setTools(tools === 'dice' ? null : 'dice')}
            >
              <Dice5 size={21} />
            </button>
            <button
              className={tools === 'settings' ? 'active' : ''}
              title="Wygląd i zasady"
              aria-label="Wygląd i zasady"
              onClick={() => setTools(tools === 'settings' ? null : 'settings')}
            >
              <Settings2 size={21} />
            </button>
            <button
              className={view === 'map' ? 'active' : ''}
              title="Scena i uczestnicy"
              aria-label="Scena i uczestnicy"
              onClick={() => {
                setView('map');
                setSidebarOpen(true);
                setTab('scene');
              }}
            >
              <Map size={21} />
            </button>
            <button
              className={view === 'sheet' || view === 'inventory' ? 'active' : ''}
              title="Karta postaci"
              aria-label="Karta postaci"
              onClick={() => setView('sheet')}
            >
              <UserRound size={21} />
            </button>
            <button
              className={view === 'spells' ? 'active' : ''}
              title="Spellbook"
              aria-label="Spellbook"
              onClick={() => setView('spells')}
            >
              <BookOpen size={21} />
            </button>
            <button
              className={fastOpen && view === 'map' ? 'active' : ''}
              title="Szybkie akcje"
              aria-label="Szybkie akcje"
              onClick={() => {
                setView('map');
                setFastOpen((v) => !v);
              }}
            >
              <Zap size={21} />
            </button>
            {isDM && (
              <button
                title="Mapa i siatka"
                aria-label="Mapa i siatka"
                onClick={() => setDialog('map')}
              >
                <Settings2 size={21} />
              </button>
            )}
            <button
              aria-label="Menedżer postaci"
              title="Menedżer postaci"
              className={view === 'manager' ? 'active' : ''}
              onClick={() => setView('manager')}
            >
              <Users size={21} />
            </button>
            <button
              aria-label="Drugi ekran"
              title={isDM ? 'Drugi ekran · potwory' : 'Drugi ekran · księga zaklęć'}
              disabled={!online}
              onClick={() =>
                openPanel(
                  isDM ? 'library' : 'spells',
                  isDM
                    ? selected
                    : (session.snapshot?.characters.find(
                        (c) => c.id === selected && c.ownerId === me.id,
                      )?.id ??
                        session.snapshot?.characters.find((c) => c.ownerId === me.id)?.id ??
                        null),
                  session.credential,
                  notify,
                  () => setView('map'),
                  isDM ? 'creature' : undefined,
                )
              }
            >
              <MonitorUp size={21} />
            </button>
            <button
              aria-label="Kompendium"
              title="Kompendium"
              className={view === 'library' ? 'active' : ''}
              onClick={() => setView('library')}
            >
              <BookOpen size={21} />
            </button>
            {isDM && (
              <button
                aria-label="Mgła wojny"
                title="Mgła wojny"
                className={fogTool ? 'active' : ''}
                onClick={() => {
                  setView('map');
                  setCastIntent(null);
                  setTargetPreview(null);
                  setAnnotationTool(null);
                  setPlacement(null);
                  setFogTool(fogTool ? null : { reveal: true, radius: 1 });
                }}
              >
                <EyeOff size={21} />
              </button>
            )}
          </div>
          <button
            title="Sklep przy stole"
            aria-label="Sklep przy stole"
            onClick={() => setShopOpen(true)}
          >
            <ShoppingBag size={20} />
          </button>
          <button
            title="Jak korzystać ze stołu"
            aria-label="Jak korzystać ze stołu"
            onClick={() => setDialog('help')}
          >
            <HelpCircle size={21} />
          </button>
          <span className="rail-version">0.5</span>
        </nav>
        <main
          className={`table-area ${session.snapshot.combat.active ? 'combat-mode' : ''}`}
          style={view !== 'map' ? { display: 'none' } : undefined}
        >
          <div className="scene-header">
            <div className="scene-title">
              <span className="scene-icon">
                <Compass size={21} />
              </span>
              <div>
                <div className="scene-breadcrumb">
                  SCENA 01 <ChevronRight size={11} /> EKSPLORACJA
                </div>
                <h1>{scene.name}</h1>
              </div>
            </div>
            <div className="header-buttons">
              {isDM && (
                <button
                  className="button secondary combat-start"
                  aria-label={session.snapshot.combat.active ? 'Zakończ walkę' : 'Rozpocznij walkę'}
                  onClick={() => {
                    if (session.snapshot!.combat.active)
                      void session
                        .request('combat:command', {
                          requestId: createId(),
                          revision: session.snapshot!.combat.revision,
                          kind: 'end',
                        })
                        .then(() => {
                          setCastIntent(null);
                          setTargetPreview(null);
                        })
                        .catch((error) => notify(error.message));
                    else setDialog('combat');
                  }}
                >
                  <Sword size={15} />
                  {session.snapshot.combat.active ? 'Zakończ walkę' : 'Rozpocznij walkę'}
                </button>
              )}
              <button
                className="button secondary"
                aria-label="Otwórz kartę postaci"
                onClick={() => setView('sheet')}
              >
                <UserRound size={14} /> Karta postaci
              </button>
              <button
                className="button secondary"
                aria-label="Otwórz szybkie akcje"
                onClick={() => setFastOpen((v) => !v)}
              >
                <Zap size={14} />
              </button>
            </div>
          </div>
          {isDM && fogTool && (
            <div className="fog-toolbar" role="region" aria-label="Mgła wojny">
              <strong>Mgła wojny</strong>
              <button
                className={fogTool.reveal ? 'active' : ''}
                onClick={() => setFogTool({ ...fogTool, reveal: true })}
              >
                Odkrywaj
              </button>
              <button
                className={!fogTool.reveal ? 'active' : ''}
                onClick={() => setFogTool({ ...fogTool, reveal: false })}
              >
                Zakrywaj
              </button>
              <label>
                Pędzel
                <select
                  aria-label="Rozmiar pędzla mgły"
                  value={fogTool.radius}
                  onChange={(e) => setFogTool({ ...fogTool, radius: Number(e.target.value) })}
                >
                  {[0, 1, 2, 3, 5].map((r) => (
                    <option key={r} value={r}>
                      {r * 2 + 1} × {r * 2 + 1}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() =>
                  void session
                    .request('scene:fog', { requestId: createId(), kind: 'cover' })
                    .catch((e) => notify(e.message))
                }
              >
                Zakryj całą mapę
              </button>
              <button
                onClick={() =>
                  void session
                    .request('scene:fog', { requestId: createId(), kind: 'clear' })
                    .catch((e) => notify(e.message))
                }
              >
                Odkryj całą mapę
              </button>
              <button aria-label="Zamknij mgłę wojny" onClick={() => setFogTool(null)}>
                <X size={14} />
              </button>
            </div>
          )}
          <div className="map-region">
            {placement && (
              <div className="placement-banner" role="status">
                <PawPrint size={17} />
                <span>
                  <b>{placement.entry.name}</b> ·{' '}
                  {placement.repeat ? 'klikaj kolejne pola' : 'wybierz pole na mapie'}
                </span>
                <button onClick={() => setPlacement(null)}>Zakończ · Esc</button>
              </div>
            )}
            {isDM && creatureOpen && (
              <CreaturePalette
                session={session}
                place={beginPlacement}
                close={() => {
                  setCreatureOpen(false);
                  setPlacement(null);
                }}
              />
            )}

            <MapCanvas
              ref={mapRef}
              session={session}
              selected={selected}
              gridVisible={gridVisible}
              tool={tool}
              measureSizeFeet={measureSize}
              onSelect={setSelected}
              onInspect={(id) => {
                setSelected(id);
                setView('sheet');
              }}
              onError={notify}
              onMetrics={setMetrics}
              targeting={targetPreview}
              annotationTool={annotationTool}
              annotationColor={annotationColor}
              onAnnotationCancel={() => {
                setAnnotationTool(null);
                setPlacement(null);
              }}
              onCreatureDrop={(entry, point) => {
                if (isDM) {
                  const id = droppedId(entry as { pair?: string; id?: string });
                  const value = id && findEntry(id);
                  if (!value || !['map', 'creature'].includes(value.kind)) {
                    notify('Przeciągnij wzorzec z okna powiązanego z tą mapą.');
                    return;
                  }
                  if (value.kind === 'map') void applyMap(value);
                  else void spawnAt(value, point);
                }
              }}
              fogTool={fogTool}
              onFogPoint={(point) => {
                if (!fogTool || Date.now() - fogPaintTime.current < 100) return;
                fogPaintTime.current = Date.now();
                void session
                  .request('scene:fog', {
                    requestId: createId(),
                    kind: 'paint',
                    ...point,
                    ...fogTool,
                  })
                  .catch((e) => notify(e.message));
              }}
              onWorldPoint={
                placement
                  ? (point) => void spawnAt(placement.entry, point)
                  : castIntent
                    ? setCastPoint
                    : undefined
              }
              onWorldHover={
                (castIntent?.kind === 'spell' &&
                  session.snapshot.characters
                    .find((c) => c.id === castIntent.characterId)
                    ?.spells.find((s) => s.id === castIntent.key)?.targeting.kind === 'area') ||
                targetPreview?.cell ||
                castIntent?.slotSource === 'item'
                  ? setCastPoint
                  : undefined
              }
              onWorldConfirm={
                castIntent
                  ? (p) =>
                      setCastConfirm((previous) => ({ seq: (previous?.seq ?? 0) + 1, point: p }))
                  : undefined
              }
              onTargetToken={
                castIntent
                  ? (id) => setTargetClick((previous) => ({ seq: (previous?.seq ?? 0) + 1, id }))
                  : undefined
              }
              onTargetCancel={
                castIntent
                  ? () => {
                      setCastIntent(null);
                      setTargetPreview(null);
                    }
                  : undefined
              }
            />
            {!isDM && session.snapshot.combat.active && <TurnRibbon session={session} />}
            {isDM && session.snapshot.combat.active && (
              <TurnQueue session={session} selected={selected} select={setSelected} />
            )}
            {session.snapshot.combat.active && (
              <CombatPanel
                session={session}
                selected={selected}
                select={setSelected}
                intent={openIntent}
                edit={(id) => {
                  setSelected(id);
                  setView('sheet');
                }}
                notify={notify}
              />
            )}
            <CombatChecks session={session} notify={notify} />
            <AreaLegend session={session} notify={notify} />
            {castIntent && (
              <CastComposer
                key={`${castIntent.characterId}:${castIntent.kind}:${castIntent.key}:${castIntent.metamagic}:${castIntent.maneuver}:${castIntent.offhand}:${castIntent.itemId}:${castIntent.slotSource}`}
                session={session}
                intent={castIntent}
                point={castPoint}
                close={() => {
                  setCastIntent(null);
                  setTargetPreview(null);
                }}
                preview={setTargetPreview}
                notify={notify}
                confirm={castConfirm}
                clicked={targetClick}
              />
            )}
            {fastOpen && !session.snapshot.combat.active && (
              <QuickActionDock
                onIntent={openIntent}
                session={session}
                selected={selected}
                close={() => setFastOpen(false)}
                manage={(id) => {
                  setSelected(id || null);
                  setView('actions');
                }}
                notify={notify}
              />
            )}
            <div className="map-caption">
              <span className="live-dot" />
              <span>Wspólna scena</span>
              <i />
              <span>
                {(scene.width / scene.grid.size) | 0} × {(scene.height / scene.grid.size) | 0}{' '}
                kratek
              </span>
            </div>
            <div className="north-marker">
              <span>N</span>
              <Compass size={32} strokeWidth={1} />
            </div>
            {!online && (
              <div className="offline-banner">
                <WifiOff size={17} /> Połączenie przerwane. Po powrocie pobierzemy aktualny stan.
              </div>
            )}
            <div className="map-bottom-left">
              <span className="map-scale">
                <i />
                <span>5 stóp / kratkę</span>
              </span>
              <span className="map-hint">
                <MousePointer2 size={12} /> Przeciągnij tło, aby przesunąć widok
              </span>
            </div>
            <div className="map-toolbar">
              <div className="tool-group">
                <button
                  className={tool === 'move' ? 'active' : ''}
                  title="Wybieranie i przesuwanie"
                  aria-label="Wybieranie i przesuwanie"
                  onClick={() => {
                    setTool('move');
                    setAnnotationTool(null);
                    setPlacement(null);
                  }}
                >
                  <MousePointer2 size={18} />
                </button>
                <button
                  className={tool === 'ruler' ? 'active' : ''}
                  title="Miarka w linii prostej"
                  aria-label="Miarka w linii prostej"
                  onClick={() => {
                    setTool((previous) => (previous === 'ruler' ? 'move' : 'ruler'));
                    setAnnotationTool(null);
                    setPlacement(null);
                  }}
                >
                  <Ruler size={18} />
                </button>
                <select
                  aria-label="Szablon pomiarowy"
                  value={tool === 'circle' || tool === 'cube' ? tool : 'none'}
                  onChange={(e) => {
                    setTool(e.target.value === 'none' ? 'move' : (e.target.value as MeasureTool));
                    setAnnotationTool(null);
                    setPlacement(null);
                  }}
                >
                  <option value="none">Obszar…</option>
                  <option value="circle">Koło / cylinder</option>
                  <option value="cube">Kwadrat / sześcian</option>
                </select>
                {(tool === 'circle' || tool === 'cube') && (
                  <label className="measure-size">
                    <span>{tool === 'circle' ? 'Promień' : 'Bok'}</span>
                    <input
                      aria-label="Rozmiar szablonu w stopach"
                      type="number"
                      min={5}
                      max={300}
                      step={5}
                      value={measureSize}
                      onChange={(e) =>
                        setMeasureSize(Math.max(5, Math.min(300, Number(e.target.value) || 5)))
                      }
                    />{' '}
                    ft
                  </label>
                )}
              </div>
              <i />
              {isDM && (
                <button
                  aria-label="Przeciwnicy na mapę"
                  title="Moje kompendium przeciwników"
                  className={creatureOpen ? 'active' : ''}
                  onClick={() => {
                    setCreatureOpen(!creatureOpen);
                    setFastOpen(false);
                  }}
                >
                  <PawPrint size={18} />
                </button>
              )}
              <button
                aria-label="Ping na mapie"
                title="Ping · także Shift + klik"
                className={annotationTool === 'ping' ? 'active' : ''}
                onClick={() => {
                  setCastIntent(null);
                  setTargetPreview(null);
                  setAnnotationTool(annotationTool === 'ping' ? null : 'ping');
                  setFogTool(null);
                  setPlacement(null);
                }}
              >
                <MapPin size={18} />
              </button>
              <button
                aria-label="Rysuj na mapie"
                title="Rysuj na mapie"
                className={annotationTool === 'draw' ? 'active' : ''}
                onClick={() => {
                  setCastIntent(null);
                  setTargetPreview(null);
                  setAnnotationTool(annotationTool === 'draw' ? null : 'draw');
                  setFogTool(null);
                  setPlacement(null);
                }}
              >
                <Pencil size={18} />
              </button>
              {annotationTool === 'draw' && (
                <>
                  <input
                    aria-label="Kolor rysowania"
                    type="color"
                    value={annotationColor}
                    onChange={(e) => setAnnotationColor(e.target.value)}
                  />
                  <button
                    aria-label="Cofnij własny rysunek"
                    title="Cofnij własny rysunek"
                    onClick={() => {
                      const d = session
                        .snapshot!.scene.drawings?.filter(
                          (d) => d.ownerId === session.snapshot!.me.id,
                        )
                        .at(-1);
                      if (d)
                        void session
                          .request('scene:annotation', {
                            requestId: createId(),
                            kind: 'remove',
                            id: d.id,
                          })
                          .catch((e) => notify(e.message));
                    }}
                  >
                    <Undo2 size={16} />
                  </button>
                </>
              )}
              <button
                className={gridVisible ? 'active' : ''}
                aria-label="Pokaż lub ukryj siatkę"
                title="Pokaż lub ukryj siatkę"
                onClick={() => setGridVisible((previous) => !previous)}
              >
                <Grid2X2 size={18} />
              </button>
              <i />
              <button
                aria-label="Oddal mapę"
                title="Oddal"
                onClick={() => mapRef.current?.zoomBy(0.8)}
              >
                <Minus size={17} />
              </button>
              <span className="zoom-value">{metrics.zoom}%</span>
              <button
                aria-label="Przybliż mapę"
                title="Przybliż"
                onClick={() => mapRef.current?.zoomBy(1.25)}
              >
                <Plus size={17} />
              </button>
              <i />
              <button
                aria-label="Dopasuj mapę do okna"
                title="Dopasuj mapę"
                onClick={() => mapRef.current?.fit()}
              >
                <Focus size={18} />
              </button>
            </div>
          </div>
          <footer className="table-footer">
            <span>
              <span className={`presence ${online ? 'online' : ''}`} />
              {online ? 'Zsynchronizowano z gospodarzem' : 'Oczekiwanie na gospodarza'}
            </span>
            <span>
              {metrics.fps ? `${metrics.fps} FPS` : 'WebGL'}
              <i />
              Zapis automatyczny
            </span>
          </footer>
        </main>
        {view !== 'map' && view !== 'manager' && view !== 'library' && (
          <CharacterWorkspace
            onIntent={openIntent}
            session={session}
            initialId={selected}
            tab={view}
            setTab={setView}
            back={() => setView('map')}
            notify={notify}
          />
        )}
        {view === 'manager' && (
          <CharacterManager
            session={session}
            notify={notify}
            open={(id) => {
              setSelected(id);
              setView('sheet');
            }}
          />
        )}
        {view === 'library' && (
          <LibraryPanel
            session={session}
            notify={notify}
            selected={selected}
            onDetach={(kind) =>
              openPanel('library', selected, session.credential, notify, () => setView('map'), kind)
            }
            placeCreature={beginPlacement}
          />
        )}
        <aside className="sidebar">
          <div className="sidebar-tabs">
            <button className={tab === 'scene' ? 'active' : ''} onClick={() => setTab('scene')}>
              <Users size={15} /> Jednostki <span>{onlineCount}</span>
            </button>
            <button
              className={tab === 'chat' ? 'active' : ''}
              onClick={() => {
                setSidebarOpen(true);
                setTab('chat');
              }}
            >
              <MessageSquare size={15} /> Czat
            </button>
            <button className={tab === 'rolls' ? 'active' : ''} onClick={() => setTab('rolls')}>
              <Dice5 size={15} />
              Rzuty
            </button>
            {isDM && (
              <button
                className={tab === 'library' ? 'active' : ''}
                onClick={() => setTab('library')}
              >
                <BookOpen size={15} /> Biblioteka
              </button>
            )}
          </div>

          {tab === 'library' && isDM ? (
            <SideLibrary
              session={session}
              place={beginPlacement}
              applyMap={(e) => void applyMap(e)}
              open={() => setView('library')}
            />
          ) : tab === 'scene' ? (
            <>
              {isDM && <PartyEquipment snapshot={session.snapshot} />}
              <div className="scene-panel">
                {token && formCard && (
                  <FormControls
                    key={token.id}
                    token={token}
                    card={formCard}
                    session={session}
                    notify={notify}
                  />
                )}
                <div className="section-heading">
                  <h3>Drużyna</h3>
                  <span>
                    {scene.tokens.filter((item) => item.kind === 'hero' && !item.summoned).length}{' '}
                    POSTACIE
                  </span>
                </div>
                <div className="token-list">
                  {scene.tokens
                    .filter((item) => item.kind === 'hero' && !item.summoned)
                    .map(tokenRow)}
                </div>
                {scene.tokens.some((item) => item.summoned) && (
                  <>
                    <div className="section-heading enemy-heading">
                      <h3>Przywołania</h3>
                      <span>{scene.tokens.filter((t) => t.summoned).length}</span>
                    </div>
                    <div className="token-list">
                      {scene.tokens.filter((t) => t.summoned).map(tokenRow)}
                    </div>
                  </>
                )}
                <div className="section-heading enemy-heading">
                  <h3>Na scenie</h3>
                  <span>
                    {
                      scene.tokens.filter((item) => item.kind === 'creature' && !item.summoned)
                        .length
                    }{' '}
                    JEDNOSTKI
                  </span>
                </div>
                <div className="token-list">
                  {scene.tokens
                    .filter((item) => item.kind === 'creature' && !item.summoned)
                    .map(tokenRow)}
                </div>
                {token ? (
                  <div className="selection-card">
                    <div>
                      <span className="eyebrow">WYBRANA JEDNOSTKA</span>
                      <strong>{token.name}</strong>
                    </div>
                    <span className="coordinate">
                      {Math.floor(token.x / scene.grid.size) + 1},{' '}
                      {Math.floor(token.y / scene.grid.size) + 1}
                    </span>
                    <p>
                      {canControl(me, token)
                        ? 'PPM na pionku otwiera kartę. ' +
                          (isDM ? 'Zaznacz grupę ramką lub Ctrl + klik.' : '')
                        : 'Ten token jest kontrolowany przez innego uczestnika.'}
                    </p>
                    {session.snapshot.characters.some((c) => c.id === token.id) && (
                      <button className="text-button" onClick={() => setView('sheet')}>
                        <UserRound size={14} /> Otwórz kartę
                      </button>
                    )}
                    {isDM && (
                      <button
                        className="text-button"
                        onClick={() =>
                          void session
                            .request('token:visibility', {
                              tokenId: token.id,
                              visible: !token.visible,
                            })
                            .catch((error) => notify(error.message))
                        }
                      >
                        {token.visible ? <EyeOff size={14} /> : <Eye size={14} />}
                        {token.visible ? 'Ukryj przed graczami' : 'Pokaż graczom'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="selection-empty">
                    <MousePointer2 size={15} />
                    <span>Wybierz token, aby zobaczyć szczegóły.</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Chat
              key={tab}
              session={session}
              channel={tab === 'chat' ? 'chat' : 'rolls'}
              notify={notify}
            />
          )}
          <button className="sidebar-dice-link" onClick={() => setTools('dice')}>
            <Dice5 size={15} /> Otwórz panel kości
          </button>
        </aside>
      </div>
      {shopOpen && (
        <ShopPanel
          session={session}
          selected={selected}
          notify={notify}
          close={() => setShopOpen(false)}
        />
      )}
      <div className="dm-decision-dock">
        <PersonalInbox session={session} notify={notify} />
        <ActionInbox session={session} notify={notify} />
      </div>
      <ReactionPanel session={session} notify={notify} onIntent={openIntent} />
      <RollDecisions session={session} notify={notify} />
      {tools && (
        <SessionTools
          key={tools}
          session={session}
          notify={notify}
          close={() => setTools(null)}
          initial={tools}
        />
      )}
      {dialog === 'diagnostics' && isDM && (
        <Modal
          title="Diagnostyka stołu"
          subtitle="Połączenia i wydajność gospodarza · tylko dla MG"
          close={closeDialog}
        >
          <DiagnosticsPanel session={session} />
        </Modal>
      )}
      {dialog === 'invite' && isDM && (
        <Modal
          title="Zbierz swoją drużynę"
          subtitle="Udostępnij osobny link każdemu graczowi. Dołączy w aplikacji Przystań albo w przeglądarce."
          close={closeDialog}
        >
          <InviteDialog session={session} notify={notify} />
        </Modal>
      )}
      {dialog === 'map' && isDM && (
        <Modal
          title="Przygotuj miejsce przygody"
          subtitle="Wgraj własny obraz i dopasuj do niego wspólną siatkę."
          close={closeDialog}
        >
          <MapDialog session={session} notify={notify} close={closeDialog} />
        </Modal>
      )}
      {dialog === 'combat' && isDM && (
        <Modal
          title="Rozpocznij walkę"
          subtitle="Uczestnicy, inicjatywa i kolejność tur."
          close={closeDialog}
        >
          <CombatSetup session={session} close={closeDialog} notify={notify} />
        </Modal>
      )}
      {dialog === 'help' && (
        <Modal
          title="Witaj przy stole"
          subtitle="Pierwszy prototyp Przystani: mapa, tokeny i wspólne rzuty."
          close={closeDialog}
        >
          <div className="help-list">
            <p>
              <MousePointer2 />
              <span>
                <strong>Przesuwanie tokenów</strong>Przeciągnij swój token. Prowadzący może
                przesuwać wszystkie jednostki.
              </span>
            </p>
            <p>
              <Map />
              <span>
                <strong>Poruszanie po mapie</strong>Przeciągnij tło lub użyj spacji i myszy. Kółko
                przybliża mapę wokół kursora.
              </span>
            </p>
            <p>
              <Ruler />
              <span>
                <strong>Miarka i siatka</strong>Miarka pokazuje odległość w linii prostej. Siatkę
                możesz ukryć tylko w swoim widoku.
              </span>
            </p>
            <p>
              <Users />
              <span>
                <strong>Dołączenie znajomych</strong>Prowadzący otwiera „Zaproś graczy”. Drugi
                komputer musi mieć dostęp do adresu gospodarza przez LAN albo VPN.
              </span>
            </p>
            <p>
              <BookOpen />
              <span>
                <strong>To początek naszej kampanii</strong>Karty postaci, biblioteki i
                automatyzacja walki dołączą w kolejnych etapach.
              </span>
            </p>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Sparkles size={16} />
          <span>{toast}</span>
          <button
            className="icon-button"
            aria-label="Zamknij powiadomienie"
            onClick={() => setToast('')}
          >
            <X size={15} />
          </button>
        </div>
      )}
      <RollAnimation session={session} />
    </div>
  );
}
