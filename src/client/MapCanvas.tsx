import { cutout } from '../shared/breaches';
import { route } from '../shared/route';
import { domainPower } from '../shared/domain-powers';
import { darkvisionFeet } from '../shared/character-extras';
import { measurementPixels, type MeasureTool } from '../shared/map-measurement';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { canControl, snapPosition, type Scene, type Snapshot, type Token } from '../shared/model';
import type { Session } from './useSession';
import { createId } from './id';
import type { TargetPreview } from './CastComposer';
import type { Area } from '../shared/combat';
import { feetDistance } from '../shared/combat';
import { terrainBarrier } from '../shared/movement';
import { movementBudget } from '../shared/effects';
import { snapPosition as snapped } from '../shared/model';

function tokenLabel(t: Token) {
  return [
    t.summoned ? '◆ ' + t.name.split(' · ')[0] : t.name,
    t.flying ? '↑ ' + (t.altitude ?? 0) + '′' : '',
    t.concentrating ? '◎' : '',
    t.declaredSize
      ? ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'][
          [0.5, 0.75, 1, 2, 3, 4].indexOf(t.visualScale ?? 1)
        ]
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
export type MapHandle = {
  fit: () => void;
  zoomBy: (factor: number) => void;
  centerToken: (id: string) => void;
};
type Props = {
  session: Session;
  selected: string | null;
  gridVisible: boolean;
  tool: MeasureTool;
  measureSizeFeet?: number;
  onSelect: (id: string | null) => void;
  onInspect: (id: string) => void;
  onError: (message: string) => void;
  onMetrics: (metrics: { zoom: number; fps: number }) => void;
  targeting?: TargetPreview | null;
  onWorldPoint?: (point: { x: number; y: number }) => void;
  onWorldHover?: (point: { x: number; y: number }) => void;
  onWorldConfirm?: (point: { x: number; y: number }) => void;
  onTargetToken?: (id: string) => void;
  onTargetCancel?: () => void;
  fogTool?: { reveal: boolean; radius: number } | null;
  annotationTool?: 'ping' | 'draw' | null;
  annotationColor?: string;
  onAnnotationCancel?: () => void;
  onCreatureDrop?: (entry: unknown, point: { x: number; y: number }) => void;
  onFogPoint?: (point: { x: number; y: number }) => void;
};
type Drag = {
  tokenId: string;
  dragId: string;
  revision: number | null;
  seq: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  released: boolean;
  committing: boolean;
  lastSent: number;
};

export const MapCanvas = forwardRef<MapHandle, Props>(function MapCanvas(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  const zonePick = useRef<null | ((p: { x: number; y: number }) => void)>(null);
  useEffect(() => {
    const pick = (event: Event) => {
      zonePick.current = (event as CustomEvent).detail;
    };
    window.addEventListener('zone-pick', pick);
    return () => window.removeEventListener('zone-pick', pick);
  }, []);
  type Plan = { id: string; revision: number; x: number; y: number };
  const [plans, setPlans] = useState<Plan[]>([]),
    [count, setCount] = useState(0),
    [executing, setExecuting] = useState(false);
  const resetGroup = useRef(() => {});
  const snapshot = props.session.snapshot;
  const turn = plans.find((p) => p.id === snapshot?.combat.currentId);
  const execute = async (p: Plan) => {
    const dragId = createId(),
      tokenId = p.id;
    setExecuting(true);
    try {
      const start = await props.session.request<{ revision: number }>('token:begin', {
        tokenId,
        dragId,
      });
      if (start.revision !== p.revision) throw Error('Pozycja zmieniona. Zaplanuj ruch ponownie.');
      await props.session.request('token:commit', {
        tokenId,
        dragId,
        seq: 1,
        requestId: createId(),
        revision: p.revision,
        x: p.x,
        y: p.y,
      });
      setPlans((old) => old.filter((i) => i.id !== p.id));
    } catch (e) {
      props.onError((e as Error).message);
      void props.session.request('token:cancel', { tokenId, dragId }).catch(() => {});
    } finally {
      setExecuting(false);
    }
  };
  useEffect(() => {
    setPlans([]);
    resetGroup.current();
  }, [snapshot?.scene.mapUrl, snapshot?.combat.active, snapshot?.scene.grid.size]);
  current.current = props;
  const actions = useRef<MapHandle>({ fit() {}, zoomBy() {}, centerToken() {} });
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(true);
  useImperativeHandle(
    ref,
    () => ({
      fit: () => actions.current.fit(),
      zoomBy: (factor) => actions.current.zoomBy(factor),
      centerToken: (id) => actions.current.centerToken(id),
    }),
    [],
  );

  useEffect(() => {
    const element = host.current!;
    const app = new Application();
    let disposed = false,
      initialized = false;
    let drag: Drag | null = null;
    let pan: { x: number; y: number; cameraX: number; cameraY: number } | null = null;
    let measureHeld = false;
    let measuring: { x: number; y: number; endX: number; endY: number } | null = null;
    let spaceDown = false;
    const marquee = new Graphics();
    let selection: Token[] = [],
      box: { x: number; y: number; endX: number; endY: number; moving: boolean } | null = null;
    const reset = () => {
      box = null;
      selection = [];
      marquee.clear();
      setCount(0);
    };
    resetGroup.current = reset;
    const paintSelection = () => {
      const size = current.current.session.snapshot!.scene.grid.size;
      marquee.clear();
      if (box && !box.moving)
        marquee
          .rect(
            Math.min(box.x, box.endX),
            Math.min(box.y, box.endY),
            Math.abs(box.endX - box.x),
            Math.abs(box.endY - box.y),
          )
          .fill({ color: '#86c8ff', alpha: 0.17 })
          .stroke({ color: '#91d9ff', width: 2 / camera.scale });
      const dx = box?.moving ? Math.round((box.endX - box.x) / size) * size : 0,
        dy = box?.moving ? Math.round((box.endY - box.y) / size) * size : 0;
      for (const t of selection)
        marquee
          .circle(t.x + dx, t.y + dy, size * (t.footprint ?? 1) * 0.49)
          .fill({ color: '#90eeed', alpha: 0.16 })
          .stroke({ color: '#90eeed', width: 2 / camera.scale });
    };
    let lastSnapshot: Snapshot | null = null;
    let lastMap = '',
      lastGrid = '',
      mapLoad = 0,
      lastMetrics = 0;
    const world = new Container();
    const background = new Container();
    const grid = new Graphics();
    const drawings = new Graphics(),
      strokePreview = new Graphics(),
      pingLayer = new Graphics();
    let drawingSnapshot: Snapshot | null = null,
      stroke: { x: number; y: number }[] | null = null;
    const markers = new Container();
    const ruler = new Graphics();
    const lightOverlay = new Graphics();
    const spellOverlay = new Graphics();
    const areaLabels = new Container();
    const fogLayer = new Graphics(),
      walkOverlay = new Graphics();
    const walkLabel = new Text({
      text: '',
      style: {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: 13,
        fontWeight: '600',
        fill: '#ecf0f5',
        dropShadow: { color: '#090b10', blur: 4, distance: 1 },
      },
    });
    walkLabel.anchor.set(0.5);
    walkLabel.visible = false;
    let lastFog = '',
      lastFogPoint = '',
      painting = false;
    let labelSnapshot: Snapshot | null = null,
      lastHoverKey = '';
    let overlaySnapshot: Snapshot | null = null,
      overlayPreview: TargetPreview | null | undefined,
      overlayScale = -1;
    const rulerLabel = new Text({
      text: '',
      style: {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: 17,
        fill: '#fff4d9',
        fontWeight: '600',
        dropShadow: { color: '#0b1812', blur: 5, distance: 1 },
      },
    });
    rulerLabel.anchor.set(0.5);
    rulerLabel.visible = false;
    const visuals = new Map<
      string,
      {
        container: Container;
        halo: Graphics;
        label: Text;
        status: Text;
        corpse: Text;
        initials: Text;
        body: Graphics;
        portrait: Sprite;
        portraitUrl: string;
        x: number;
        y: number;
        token: Token;
      }
    >();
    const camera = { x: 0, y: 0, scale: 1 };
    let needsFit = true;
    const applyCamera = () => {
      world.position.set(camera.x, camera.y);
      world.scale.set(camera.scale);
    };
    const fit = () => {
      const scene = current.current.session.snapshot?.scene;
      if (!scene || !initialized) return;
      if (!element.clientWidth || !element.clientHeight) {
        needsFit = true;
        return;
      }
      needsFit = false;
      camera.scale =
        Math.min(element.clientWidth / scene.width, element.clientHeight / scene.height) * 0.94;
      camera.x = (element.clientWidth - scene.width * camera.scale) / 2;
      camera.y = (element.clientHeight - scene.height * camera.scale) / 2;
      applyCamera();
    };
    const zoomAt = (factor: number, x = element.clientWidth / 2, y = element.clientHeight / 2) => {
      const next = Math.max(0.15, Math.min(3, camera.scale * factor));
      camera.x = x - ((x - camera.x) * next) / camera.scale;
      camera.y = y - ((y - camera.y) * next) / camera.scale;
      camera.scale = next;
      applyCamera();
    };
    actions.current = {
      fit,
      zoomBy: (factor) => zoomAt(factor),
      centerToken: (id) => {
        if (!element.clientWidth || !element.clientHeight) return;
        const token = current.current.session.snapshot?.scene.tokens.find((item) => item.id === id);
        if (!token) return;
        camera.x = element.clientWidth / 2 - token.x * camera.scale;
        camera.y = element.clientHeight / 2 - token.y * camera.scale;
        applyCamera();
      },
    };
    const worldPoint = (event: { clientX: number; clientY: number }) => {
      const bounds = element.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left - camera.x) / camera.scale,
        y: (event.clientY - bounds.top - camera.y) / camera.scale,
      };
    };
    const cancel = () => {
      reset();
      const previous = drag;
      drag = null;
      pan = null;
      measuring = null;
      if (previous?.revision !== null && previous)
        void current.current.session
          .request('token:cancel', { tokenId: previous.tokenId, dragId: previous.dragId })
          .catch(() => {});
    };
    const finish = async (active: Drag) => {
      if (active.revision === null || active.committing || drag !== active) return;
      active.committing = true;
      const scene = current.current.session.snapshot?.scene;
      if (scene) Object.assign(active, snapPosition(active, scene));
      try {
        await current.current.session.request('token:commit', {
          tokenId: active.tokenId,
          dragId: active.dragId,
          revision: active.revision,
          requestId: createId(),
          seq: ++active.seq,
          x: active.x,
          y: active.y,
        });
      } catch (error) {
        current.current.onError((error as Error).message);
        await current.current.session
          .request('token:cancel', { tokenId: active.tokenId, dragId: active.dragId })
          .catch(() => {});
        await current.current.session.sync();
      } finally {
        if (drag === active) drag = null;
      }
    };
    const down = (event: PointerEvent) => {
      if (drag) {
        if (event.button === 2) {
          cancel();
          event.preventDefault();
        }
        return;
      }
      const snapshot = current.current.session.snapshot;
      if (!snapshot) return;
      const point = worldPoint(event);
      if ((event.shiftKey || current.current.annotationTool === 'ping') && event.button === 0) {
        void current.current.session
          .request('scene:annotation', {
            requestId: createId(),
            kind: 'ping',
            point,
            color: current.current.annotationColor ?? '#60bcd0',
          })
          .catch((e) => current.current.onError(e.message));
        return;
      }
      if (current.current.annotationTool === 'draw' && event.button === 0) {
        stroke = [point];
        app.canvas.setPointerCapture?.(event.pointerId);
        event.preventDefault();
        return;
      }
      if (current.current.annotationTool && event.button === 2) {
        stroke = null;
        strokePreview.clear();
        current.current.onAnnotationCancel?.();
        return;
      }
      if (current.current.fogTool && event.button === 0) {
        painting = true;
        current.current.onFogPoint?.(point);
        lastFogPoint = '';
        event.preventDefault();
        return;
      }
      const snapPoint = (p: { x: number; y: number }) =>
        current.current.targeting?.cell
          ? snapPosition(p, snapshot.scene)
          : {
              x: Math.max(
                0,
                Math.min(
                  snapshot.scene.width,
                  snapshot.scene.grid.offsetX +
                    Math.round((p.x - snapshot.scene.grid.offsetX) / snapshot.scene.grid.size) *
                      snapshot.scene.grid.size,
                ),
              ),
              y: Math.max(
                0,
                Math.min(
                  snapshot.scene.height,
                  snapshot.scene.grid.offsetY +
                    Math.round((p.y - snapshot.scene.grid.offsetY) / snapshot.scene.grid.size) *
                      snapshot.scene.grid.size,
                ),
              ),
            };
      if (zonePick.current && !spaceDown && event.button === 0) {
        const pick = zonePick.current;
        zonePick.current = null;
        pick(snapPoint(point));
        event.preventDefault();
        return;
      }
      if (event.button === 2 && !spaceDown && current.current.onWorldConfirm) {
        current.current.onWorldConfirm(snapPoint(point));
        event.preventDefault();
        return;
      }
      if (event.button === 0 && !spaceDown && current.current.onWorldPoint) {
        const token = [...snapshot.scene.tokens]
          .reverse()
          .find(
            (t) =>
              Math.hypot(point.x - t.x, point.y - t.y) <
              snapshot.scene.grid.size * 0.48 * (t.footprint ?? 1),
          );
        if (token && !current.current.onWorldHover) current.current.onTargetToken?.(token.id);
        current.current.onWorldPoint(snapPoint(point));
        event.preventDefault();
        return;
      }
      const under = [...snapshot.scene.tokens]
        .reverse()
        .find(
          (t) =>
            Math.hypot(point.x - t.x, point.y - t.y) <
            snapshot.scene.grid.size * 0.48 * (t.footprint ?? 1),
        );
      if (
        event.button === 2 &&
        !spaceDown &&
        under &&
        canControl(snapshot.me, under) &&
        snapshot.characters.some((c) => c.id === under.id)
      ) {
        event.preventDefault();
        reset();
        current.current.onInspect(under.id);
        return;
      }
      if (
        event.button === 0 &&
        !spaceDown &&
        current.current.tool === 'move' &&
        snapshot.me.role === 'dm'
      ) {
        if (under && event.ctrlKey) {
          selection = selection.some((t) => t.id === under.id)
            ? selection.filter((t) => t.id !== under.id)
            : [...selection, under];
          setCount(selection.length);
          paintSelection();
          return;
        }
        if (!under || selection.some((t) => t.id === under.id)) {
          if (!under) reset();
          box = { ...point, endX: point.x, endY: point.y, moving: !!under };
          app.canvas.setPointerCapture(event.pointerId);
          return;
        }
        reset();
      }
      if (event.button === 1 || event.button === 2 || spaceDown) {
        pan = { x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y };
      } else if (current.current.tool !== 'move') {
        measuring = { ...point, endX: point.x, endY: point.y };
        measureHeld = true;
      } else {
        const token = [...snapshot.scene.tokens].reverse().find((item) => {
          const visual = visuals.get(item.id);
          return (
            Math.hypot(point.x - (visual?.x ?? item.x), point.y - (visual?.y ?? item.y)) <
            snapshot.scene.grid.size * 0.48 * (item.footprint ?? 1)
          );
        });
        current.current.onSelect(token?.id ?? null);
        if (token) {
          if (!canControl(snapshot.me, token)) {
            current.current.onError('Możesz przesuwać wyłącznie swoją postać.');
            return;
          }
          if (current.current.session.status !== 'online') {
            current.current.onError('Poczekaj na połączenie z gospodarzem.');
            return;
          }
          const active: Drag = {
            tokenId: token.id,
            dragId: createId(),
            revision: null,
            seq: 0,
            x: token.x,
            y: token.y,
            offsetX: token.x - point.x,
            offsetY: token.y - point.y,
            released: false,
            committing: false,
            lastSent: 0,
          };
          drag = active;
          void current.current.session
            .request<{ revision: number }>('token:begin', {
              tokenId: token.id,
              dragId: active.dragId,
            })
            .then((data) => {
              active.revision = data.revision;
              if (disposed || drag !== active) {
                void current.current.session
                  .request('token:cancel', { tokenId: active.tokenId, dragId: active.dragId })
                  .catch(() => {});
              } else if (active.released) void finish(active);
            })
            .catch((error) => {
              if (drag === active) {
                drag = null;
                current.current.onError(error.message);
              }
            });
        } else pan = { x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y };
      }
      (event.target as HTMLCanvasElement).setPointerCapture?.(event.pointerId);
      event.preventDefault();
    };
    const move = (event: PointerEvent) => {
      if (drag && event.buttons & 2) {
        cancel();
        event.preventDefault();
        return;
      }
      const point = worldPoint(event);
      if (box) {
        box.endX = point.x;
        box.endY = point.y;
        paintSelection();
        return;
      }
      if (stroke) {
        const scene = current.current.session.snapshot!.scene,
          p = current.current.targeting?.cell
            ? snapPosition(point, scene)
            : {
                x: Math.max(0, Math.min(scene.width, point.x)),
                y: Math.max(0, Math.min(scene.height, point.y)),
              };
        if (Math.hypot(p.x - stroke.at(-1)!.x, p.y - stroke.at(-1)!.y) > 3 && stroke.length < 200)
          stroke.push(p);
        strokePreview.clear();
        strokePreview.moveTo(stroke[0].x, stroke[0].y);
        for (const q of stroke.slice(1)) strokePreview.lineTo(q.x, q.y);
        strokePreview.stroke({ color: current.current.annotationColor ?? '#60bcd0', width: 3 });
        return;
      }
      if (painting && current.current.fogTool) {
        const size = current.current.session.snapshot!.scene.grid.size,
          key = `${Math.floor(point.x / size)},${Math.floor(point.y / size)}`;
        if (key !== lastFogPoint) {
          lastFogPoint = key;
          current.current.onFogPoint?.(point);
        }
        return;
      }
      if (current.current.onWorldHover && !drag && !pan) {
        const scene = current.current.session.snapshot!.scene,
          p = {
            x: Math.max(
              0,
              Math.min(
                scene.width,
                scene.grid.offsetX +
                  Math.round((point.x - scene.grid.offsetX) / scene.grid.size) * scene.grid.size,
              ),
            ),
            y: Math.max(
              0,
              Math.min(
                scene.height,
                scene.grid.offsetY +
                  Math.round((point.y - scene.grid.offsetY) / scene.grid.size) * scene.grid.size,
              ),
            ),
          };
        const key = `${p.x}:${p.y}`;
        if (key !== lastHoverKey) {
          lastHoverKey = key;
          current.current.onWorldHover(p);
        }
      }
      if (drag && !drag.released) {
        const scene = current.current.session.snapshot!.scene;
        drag.x = Math.max(0, Math.min(scene.width, point.x + drag.offsetX));
        drag.y = Math.max(0, Math.min(scene.height, point.y + drag.offsetY));
      } else if (pan) {
        camera.x = pan.cameraX + event.clientX - pan.x;
        camera.y = pan.cameraY + event.clientY - pan.y;
        applyCamera();
      } else if (measuring && measureHeld) {
        measuring.endX = point.x;
        measuring.endY = point.y;
      }
    };
    const up = () => {
      if (box) {
        const { x, y, endX, endY, moving } = box;
        box = null;
        const s = current.current.session.snapshot!;
        if (!moving) {
          selection = s.scene.tokens.filter(
            (t) =>
              t.x >= Math.min(x, endX) &&
              t.x <= Math.max(x, endX) &&
              t.y >= Math.min(y, endY) &&
              t.y <= Math.max(y, endY) &&
              t.vitals?.state !== 'dead' &&
              (!s.combat.active || s.combat.actors.some((a) => a.id === t.id)),
          );
          setCount(selection.length);
          paintSelection();
          if (!selection.length) current.current.onSelect(null);
          return;
        }
        const size = s.scene.grid.size,
          dx = Math.round((endX - x) / size),
          dy = Math.round((endY - y) / size);
        if (dx || dy) {
          if (s.combat.active)
            setPlans(
              selection.map((t) => ({
                id: t.id,
                revision: t.revision,
                x: t.x + dx * size,
                y: t.y + dy * size,
              })),
            );
          else
            void current.current.session
              .request('token:formation', {
                requestId: createId(),
                dx,
                dy,
                members: selection.map((t) => ({ id: t.id, revision: t.revision })),
              })
              .catch((e) => current.current.onError(e.message));
          reset();
        } else paintSelection();
        return;
      }
      if (stroke) {
        const points = stroke;
        stroke = null;
        strokePreview.clear();
        if (points.length > 1)
          void current.current.session
            .request('scene:annotation', {
              requestId: createId(),
              kind: 'draw',
              points,
              color: current.current.annotationColor ?? '#60bcd0',
            })
            .catch((e) => current.current.onError(e.message));
        return;
      }
      painting = false;
      measureHeld = false;
      pan = null;
      if (drag) {
        drag.released = true;
        void finish(drag);
      }
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      zoomAt(
        Math.exp(-event.deltaY * 0.0015),
        event.clientX - bounds.left,
        event.clientY - bounds.top,
      );
    };
    const contextMenu = (event: Event) => {
      event.preventDefault();
      if (drag && !drag.released) cancel();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
        return;
      if (event.code === 'Escape') {
        zonePick.current = null;
        stroke = null;
        strokePreview.clear();
        current.current.onAnnotationCancel?.();
      }
      if (event.code === 'Space') {
        spaceDown = true;
        event.preventDefault();
      }
      if (event.key === 'Escape') {
        setPlans([]);
        cancel();
        current.current.onTargetCancel?.();
      }
    };
    const keyup = (event: KeyboardEvent) => {
      if (event.code === 'Space') spaceDown = false;
    };
    const blur = () => {
      spaceDown = false;
      cancel();
    };

    const drawGrid = (scene: Scene) => {
      grid.clear();
      const { size, offsetX, offsetY } = scene.grid;
      for (let x = offsetX; x <= scene.width; x += size) grid.moveTo(x, 0).lineTo(x, scene.height);
      for (let y = offsetY; y <= scene.height; y += size) grid.moveTo(0, y).lineTo(scene.width, y);
      grid.stroke({ color: '#ced1af', width: 1, alpha: 0.15 });
    };
    const update = () => {
      const config = current.current;
      const snapshot = config.session.snapshot;
      if (!snapshot) return;
      const scene = snapshot.scene;
      if (snapshot !== drawingSnapshot) {
        drawingSnapshot = snapshot;
        drawings.clear();
        for (const d of scene.drawings ?? []) {
          drawings.moveTo(d.points[0].x, d.points[0].y);
          for (const p of d.points.slice(1)) drawings.lineTo(p.x, p.y);
          drawings.stroke({ color: d.color, width: d.width });
        }
      }
      pingLayer.clear();
      for (const [id, p] of config.session.pings?.current ?? []) {
        const age = Date.now() - p.at;
        if (age > 2600) {
          config.session.pings.current.delete(id);
          continue;
        }
        const radius = (12 + (age % 850) / 30) / world.scale.x;
        pingLayer.circle(p.x, p.y, radius).stroke({
          color: p.color,
          width: 2 / world.scale.x,
          alpha: Math.max(0.15, 1 - age / 2600),
        });
        pingLayer.circle(p.x, p.y, 4 / world.scale.x).fill(p.color);
      }
      if (snapshot !== lastSnapshot) {
        lastSnapshot = snapshot;
        for (const [id, visual] of visuals)
          if (!scene.tokens.some((token) => token.id === id)) {
            visual.container.destroy({ children: true });
            visuals.delete(id);
            if (drag?.tokenId === id) cancel();
          }
        for (const token of scene.tokens) {
          const previous = visuals.get(token.id);
          if (previous) {
            previous.token = token;
            previous.label.text = tokenLabel(token);
            continue;
          }
          const container = new Container();
          const halo = new Graphics();
          const body = new Graphics()
            .circle(0, 4, 23)
            .fill({ color: '#101c16', alpha: 0.65 })
            .circle(0, 0, 21)
            .fill('#1b3028')
            .stroke({ color: token.color, width: 3 })
            .circle(0, 0, 16)
            .fill({ color: token.color, alpha: 0.18 });
          const initials = new Text({
            text: token.initials,
            style: {
              fontFamily: 'Segoe UI, sans-serif',
              fontSize: 15,
              fontWeight: '700',
              fill: token.color,
            },
          });
          initials.anchor.set(0.5);
          const label = new Text({
            text: tokenLabel(token),
            style: {
              fontFamily: 'Segoe UI, sans-serif',
              fontSize: 13,
              fontWeight: '600',
              fill: '#faf2df',
              dropShadow: { color: '#14261b', blur: 5, distance: 1 },
            },
          });
          label.anchor.set(0.5, 0);
          label.position.y = 28;
          const status = new Text({
            text: '',
            style: { fontFamily: 'Segoe UI Symbol, sans-serif', fontSize: 12, fill: '#ffc28c' },
          });
          status.anchor.set(0.5);
          status.position.y = -38;
          const corpse = new Text({
            text: '☠',
            style: { fontFamily: 'Segoe UI Symbol, sans-serif', fontSize: 34, fill: '#f3f3f3' },
          });
          corpse.anchor.set(0.5);
          corpse.alpha = 0.65;
          corpse.visible = false;
          const portrait = new Sprite(Texture.WHITE);
          portrait.anchor.set(0.5);
          portrait.width = portrait.height = 36;
          portrait.visible = false;
          const mask = new Graphics().circle(0, 0, 18).fill(0xffffff);
          portrait.mask = mask;
          container.addChild(halo, body, portrait, mask, initials, corpse, label, status);
          markers.addChild(container);
          visuals.set(token.id, {
            container,
            halo,
            label,
            status,
            corpse,
            initials,
            body,
            portrait,
            portraitUrl: '',
            x: token.x,
            y: token.y,
            token,
          });
        }
      }
      if (scene.mapUrl !== lastMap) {
        lastMap = scene.mapUrl;
        const loadId = ++mapLoad;
        setLoading(true);
        const loadTexture = async () => {
          const image = new Image();
          image.src = scene.mapUrl;
          await image.decode();
          return Texture.from(image);
        };
        void loadTexture()
          .then((texture) => {
            if (disposed || loadId !== mapLoad) return;
            background
              .removeChildren()
              .forEach((child) =>
                (child as Sprite).destroy({ texture: true, textureSource: true }),
              );
            const sprite = new Sprite(texture);
            sprite.width = scene.width;
            sprite.height = scene.height;
            background.addChild(sprite);
            fit();
            setLoading(false);
            setFailure('');
          })
          .catch(() => {
            if (!disposed && loadId === mapLoad) {
              setLoading(false);
              setFailure(
                'Nie udało się wczytać obrazu mapy. Sprawdź plik lub uruchom ponownie widok.',
              );
            }
          });
      }
      const gridKey = JSON.stringify(scene.grid) + scene.width + ':' + scene.height;
      if (gridKey !== lastGrid) {
        lastGrid = gridKey;
        drawGrid(scene);
      }
      grid.visible = config.gridVisible;
      if (
        overlaySnapshot !== snapshot ||
        overlayPreview !== config.targeting ||
        overlayScale !== camera.scale
      ) {
        overlaySnapshot = snapshot;
        overlayPreview = config.targeting;
        overlayScale = camera.scale;
        lightOverlay.clear();
        for (const e of snapshot?.combat.effects ?? []) {
          const src = scene.tokens.find((t) => t.id === e.actorId);
          if (!src) continue;
          if (e.tags.includes('domain-corona') || e.tags.includes('domain-light'))
            for (const feet of e.tags.includes('domain-light')
              ? [20, 40]
              : [e.radius ?? 60, (e.radius ?? 60) + 30]) {
              const r =
                (Math.sqrt(Math.max(0, feet ** 2 - (src.altitude ?? 0) ** 2)) * scene.grid.size) /
                5;
              lightOverlay
                .circle(src.x, src.y, r)
                .fill({ color: 0xffd77e, alpha: 0.11 })
                .stroke({ width: 2, color: 0xffce70, alpha: 0.65 });
            }
          if (e.position && e.tags.includes('domain-copy')) {
            const { x, y } = e.position,
              r = scene.grid.size * 0.43;
            lightOverlay
              .circle(x, y, r)
              .fill({ color: 0x956fff, alpha: 0.45 })
              .stroke({ width: 2, color: 0xe5ccff });
            lightOverlay
              .circle(x, y - r * 0.25, r * 0.27)
              .fill(0xe5ccff)
              .ellipse(x, y + r * 0.42, r * 0.52, r * 0.26)
              .fill(0xe5ccff);
          }
        }
        for (const x of scene.tokens)
          for (const origin of x.wardLights ?? []) {
            for (const factor of [2, 1]) {
              const r =
                (Math.sqrt(
                  Math.max(0, (origin.radius * factor) ** 2 - (origin.altitude ?? 0) ** 2),
                ) *
                  scene.grid.size) /
                5;
              if (r)
                lightOverlay
                  .circle(origin.x, origin.y, r)
                  .fill({ color: 0xffcf77, alpha: factor === 1 ? 0.18 : 0.08 })
                  .stroke({ width: 1, color: 0xffdd97, alpha: 0.4 });
            }
          }
        for (const t of scene.tokens) {
          if (!t.light) continue;
          for (const [feet, alpha] of [
            [t.light.outer, 0.1],
            [t.light.bright, 0.18],
          ]) {
            const radius =
              (Math.sqrt(Math.max(0, feet ** 2 - (t.flying ? (t.altitude ?? 0) : 0) ** 2)) *
                scene.grid.size) /
              5;
            if (radius)
              lightOverlay
                .circle(t.x, t.y, radius)
                .fill({ color: 0xffcf77, alpha })
                .stroke({ width: 1, color: 0xffdd97, alpha: alpha * 2 });
          }
        }
        spellOverlay.clear();
        const drawArea = (area: Area, color: string) => {
          const factor = scene.grid.size / 5,
            length = area.sizeFeet * factor,
            width = area.widthFeet * factor;
          if (area.shape === 'circle') {
            if (area.ring && length > width) {
              spellOverlay
                .circle(area.x, area.y, length)
                .fill({ color, alpha: 0.14 })
                .circle(area.x, area.y, length - width)
                .cut();
              spellOverlay
                .circle(area.x, area.y, length)
                .circle(area.x, area.y, length - width)
                .stroke({ color, width: 2 / Math.max(camera.scale, 0.01), alpha: 0.9 });
              return;
            }
            spellOverlay.circle(area.x, area.y, length);
          } else {
            const local =
              area.shape === 'cone'
                ? [0, 0, length, -length / 2, length, length / 2]
                : area.shape === 'cube'
                  ? [
                      -length / 2,
                      -length / 2,
                      length / 2,
                      -length / 2,
                      length / 2,
                      length / 2,
                      -length / 2,
                      length / 2,
                    ]
                  : [0, -width / 2, length, -width / 2, length, width / 2, 0, width / 2];
            const points: number[] = [];
            for (let i = 0; i < local.length; i += 2)
              points.push(
                area.x + local[i] * Math.cos(area.angle) - local[i + 1] * Math.sin(area.angle),
                area.y + local[i] * Math.sin(area.angle) + local[i + 1] * Math.cos(area.angle),
              );
            spellOverlay.poly(points);
          }
          spellOverlay
            .fill({ color, alpha: 0.14 })
            .stroke({ color, width: 2 / Math.max(camera.scale, 0.01), alpha: 0.9 });
        };
        for (const effect of snapshot.combat.concentrations)
          if (effect.area) {
            const spikes = effect.tags?.includes('spike-growth');
            drawArea(effect.area, spikes ? '#88b58b' : '#9f9bd4');
            for (const b of effect.burns ?? []) {
              const n = scene.grid.size;
              spellOverlay
                .rect(b.x - n / 2, b.y - n / 2, n, n)
                .fill({ color: b.until === null ? '#242431' : '#f76525', alpha: 0.45 });
            }
            if (spikes && effect.area.shape === 'circle') {
              const r = (effect.area.sizeFeet * scene.grid.size) / 5,
                step = scene.grid.size * 0.6;
              for (let x = -r; x < r; x += step)
                for (let y = -r; y < r; y += step)
                  if (x * x + y * y < r * r)
                    spellOverlay
                      .moveTo(effect.area.x + x - 4, effect.area.y + y + 4)
                      .lineTo(effect.area.x + x, effect.area.y + y - 5)
                      .lineTo(effect.area.x + x + 4, effect.area.y + y + 4)
                      .stroke({ color: '#a8c58b', alpha: 0.45, width: 1.5 });
            }
          }
        for (const zone of snapshot.combat.zones)
          drawArea(
            zone.area,
            zone.spellId === 'terrain-shelter'
              ? '#d2b178'
              : zone.spellId === 'terrain-ice'
                ? '#65d8ff'
                : zone.spellId === 'terrain-snow'
                  ? '#effaff'
                  : zone.spellId === 'terrain-fog'
                    ? '#d8dae4'
                    : zone.spellId === 'small-fire'
                      ? '#ff8b38'
                      : zone.spellId === 'terrain-gap'
                        ? '#ad99d1'
                        : zone.spellId === 'terrain-stone'
                          ? '#a1a8af'
                          : zone.spellId === 'terrain-rough'
                            ? '#bb9868'
                            : '#75b9cc',
          );
        if (config.targeting) {
          const origin = scene.tokens.find((t) => t.id === config.targeting!.casterId);
          if (origin && config.targeting.rangeFeet > 0)
            spellOverlay
              .circle(
                origin.x,
                origin.y,
                (Math.sqrt(
                  Math.max(0, config.targeting.rangeFeet ** 2 - (origin.altitude ?? 0) ** 2),
                ) /
                  5) *
                  scene.grid.size,
              )
              .stroke({ color: '#e5c38d', width: 1.5 / Math.max(camera.scale, 0.01), alpha: 0.5 });
          if (config.targeting.area)
            drawArea(
              config.targeting.area,
              config.targeting.valid === false ? '#e87580' : '#e5b282',
            );
        }
      }
      if (labelSnapshot !== snapshot) {
        labelSnapshot = snapshot;
        areaLabels.removeChildren().forEach((child) => child.destroy());
        for (const effect of [
          ...snapshot.combat.zones,
          ...snapshot.combat.concentrations
            .filter((e) => e.area)
            .map((e) => ({ ...e, area: e.area! })),
        ]) {
          const text = new Text({
            text: effect.label,
            style: {
              fontFamily: 'Segoe UI, sans-serif',
              fontSize: 12,
              fill: '#cbd7f2',
              dropShadow: { color: '#0d111a', distance: 1, blur: 4 },
            },
          });
          text.position.set(effect.area.x + 8, effect.area.y + 8);
          areaLabels.addChild(text);
        }
      }
      if (drag && config.session.status !== 'online') cancel();
      const fogKey = JSON.stringify([
        scene.fog,
        scene.grid.size,
        scene.grid.offsetX,
        scene.grid.offsetY,
        scene.width,
        scene.height,
        snapshot.me.role,
      ]);
      if (fogKey !== lastFog) {
        lastFog = fogKey;
        fogLayer.clear();
        if (scene.fog?.enabled) {
          fogLayer
            .rect(0, 0, scene.width, scene.height)
            .fill({ color: '#0b0d11', alpha: snapshot.me.role === 'dm' ? 0.72 : 1 });
          for (const key of scene.fog.revealed) {
            const [x, y] = key.split(',').map(Number);
            fogLayer
              .rect(
                x * scene.grid.size + scene.grid.offsetX,
                y * scene.grid.size + scene.grid.offsetY,
                scene.grid.size,
                scene.grid.size,
              )
              .cut();
          }
        }
      }
      const now = performance.now();
      app.ticker.maxFPS = drag || config.session.previews.current.size ? 60 : 30;
      if (drag && drag.revision !== null && !drag.released && now - drag.lastSent >= 50) {
        drag.lastSent = now;
        config.session.preview({
          tokenId: drag.tokenId,
          dragId: drag.dragId,
          x: drag.x,
          y: drag.y,
          seq: ++drag.seq,
        });
      }
      for (const [id, visual] of visuals) {
        const live = config.session.previews.current.get(id);
        const target = drag?.tokenId === id ? drag : (live ?? visual.token);
        const immediate = drag?.tokenId === id;
        visual.x += (target.x - visual.x) * (immediate ? 1 : 0.35);
        visual.y += (target.y - visual.y) * (immediate ? 1 : 0.35);
        visual.container.position.set(visual.x, visual.y);
        visual.container.alpha = visual.token.visible ? 1 : 0.45;
        visual.container.scale.set((scene.grid.size / 48) * (visual.token.visualScale ?? 1));
        visual.label.scale.set(1 / (visual.token.visualScale ?? 1));
        visual.label.position.y = 25 + 4 / (visual.token.visualScale ?? 1);
        visual.label.visible =
          !visual.token.summoned || config.selected === id || immediate || !!visual.token.flying;
        const portraitUrl = visual.token.portrait ?? '';
        if (portraitUrl !== visual.portraitUrl) {
          visual.portraitUrl = portraitUrl;
          visual.portrait.visible = false;
          if (portraitUrl) {
            const img = new Image();
            img.src = portraitUrl;
            void img
              .decode()
              .then(() => {
                if (visuals.get(id) === visual && visual.portraitUrl === portraitUrl) {
                  visual.portrait.texture = Texture.from(img);
                  visual.portrait.width = visual.portrait.height = 36;
                  visual.portrait.visible = true;
                }
              })
              .catch(() => {});
          }
        }
        const dead = visual.token.vitals?.state === 'dead';
        visual.corpse.visible = dead;
        visual.initials.visible = !dead && !visual.portrait.visible;
        visual.body.alpha = dead ? 0.45 : 1;
        visual.halo.clear();
        if (visual.token.cuts?.length) {
          const n = visual.token.footprint ?? 3,
            unit = 48 / n;
          visual.body.alpha = 0.15;
          visual.initials.visible = false;
          for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) {
              const open = cutout(visual.token.cuts, x, y, 0);
              visual.halo
                .rect(x * unit - 24, y * unit - 24, unit, unit)
                .fill({ color: open ? 0x48caaa : 0x39332d, alpha: open ? 0.25 : 0.88 })
                .stroke({ color: open ? 0x79ffcc : 0xc2a686, width: 0.55 });
            }
        }
        if (visual.token.flying)
          visual.halo
            .moveTo(-28, -10)
            .lineTo(-36, -20)
            .lineTo(-30, -5)
            .moveTo(28, -10)
            .lineTo(36, -20)
            .lineTo(30, -5)
            .stroke({ color: '#b8d9ff', width: 3 });
        const glyphs = {
          blinded: '◉',
          charmed: '♥',
          deafened: '◌',
          frightened: '!',
          grappled: '↔',
          incapacitated: '×',
          invisible: '◇',
          paralyzed: '❄',
          petrified: '◆',
          poisoned: '☠',
          prone: '↓',
          restrained: '⛓',
          stunned: 'ϟ',
          unconscious: 'Zz',
          haste: 'ϟ',
          lethargy: '⌛',
          resistance: '◈',
          burning: '♨',
          blessed: '✧',
          hexed: '✦',
          dodging: '◇',
          disengaged: '↗',
          hidden: '◌',
          mageArmor: '⬡',
          enlarged: '↗',
          reduced: '↘',
          flying: 'ʚɞ',
          guided: '✦',
          crusherExposed: '✺',
          slowed: '⏳',
          healingBlocked: '✚×',
          itemEffect: '✦',
          jumpSpell: '↑',
          domain: '✦',
          shocked: 'ϟ×',
        };
        visual.status.text = snapshot.combat.effects
          .filter((e) => e.actorId === id)
          .map((e) => glyphs[e.condition])
          .join(' ');
        if (snapshot.combat.active && snapshot.combat.currentId === id)
          visual.halo
            .circle(0, 0, 32)
            .fill({ color: '#9abbd5', alpha: 0.09 + 0.025 * Math.sin(now / 550) })
            .stroke({ color: '#a3c2d8', width: 2.5, alpha: 0.65 + 0.18 * Math.sin(now / 550) });
        if (visual.token.vitals?.tempHP)
          visual.halo.circle(0, 0, 24).stroke({ color: '#73cbd9', alpha: 0.8, width: 2 });
        if (snapshot.combat.concentrations.some((e) => e.actorId === id))
          visual.halo.circle(0, 0, 29).stroke({ color: '#b7a2df', alpha: 0.65, width: 1.5 });
        if (config.targeting?.targetIds.includes(id))
          visual.halo.circle(0, 0, 25).stroke({ color: '#ff8878', width: 3, alpha: 1 });
        if (config.selected === id || immediate)
          visual.halo.circle(0, 0, 27).stroke({ color: '#f5dfaa', width: 1.5, alpha: 0.85 });
      }
      walkOverlay.clear();
      walkLabel.visible = !!drag;
      if (drag) {
        const token = scene.tokens.find((t) => t.id === drag!.tokenId)!,
          c = snapshot.characters.find((c) => c.id === token.id),
          end = snapped(drag, scene),
          actor = snapshot.combat.actors.find((a) => a.id === token.id),
          trace = route(scene, snapshot.combat, c, token, end, !!token.flying || !!c?.jumpMode);
        const remaining = c ? movementBudget(c, snapshot.combat) - (actor?.moved ?? 0) : Infinity,
          ok =
            (!snapshot.combat.active || trace.cost <= remaining + 0.01) &&
            !terrainBarrier(
              snapshot.combat,
              scene.grid.size,
              token,
              end,
              !!c && !!domainPower(c, 'stoneGlide'),
              !!c && !!domainPower(c, 'fluidBody'),
            );
        walkOverlay
          .circle(token.x, token.y, scene.grid.size * 0.45)
          .stroke({ color: '#bcc5d3', alpha: 0.5, width: 2 / camera.scale })
          .moveTo(token.x, token.y)
          .lineTo(end.x, end.y)
          .stroke({ color: ok ? '#a6c6b5' : '#ed8f90', width: 2 / camera.scale, alpha: 0.9 })
          .circle(end.x, end.y, scene.grid.size * 0.47)
          .stroke({ color: ok ? '#a6c6b5' : '#ed8f90', width: 2 / camera.scale });
        walkLabel.text = `${trace.distance.toFixed(1)} stóp${trace.cost > trace.distance + 0.01 ? ` · koszt ${trace.cost.toFixed(1)}` : ''}${snapshot.combat.active ? ` / ${Math.max(0, remaining).toFixed(1)} dostępne` : ''}${trace.slipDC ? ` · Lód ST ${trace.slipDC}` : ''}\nPuść: ruch · PPM / Esc: anuluj`;
        walkLabel.scale.set(1 / camera.scale);
        walkLabel.position.set((token.x + end.x) / 2, (token.y + end.y) / 2 - 30 / camera.scale);
      }
      if (config.tool === 'move') measuring = null;
      ruler.clear();
      rulerLabel.visible = Boolean(measuring);
      if (measuring) {
        const { x, y, endX, endY } = measuring;
        const areaSize = measurementPixels(config.measureSizeFeet ?? 20, scene.grid.size);
        if (config.tool === 'circle')
          ruler
            .circle(x, y, areaSize)
            .fill({ color: '#86c8f2', alpha: 0.14 })
            .stroke({ color: '#86c8f2', width: 2 / camera.scale });
        if (config.tool === 'cube')
          ruler
            .rect(x - areaSize / 2, y - areaSize / 2, areaSize, areaSize)
            .fill({ color: '#bb9af0', alpha: 0.14 })
            .stroke({ color: '#bb9af0', width: 2 / camera.scale });
        ruler
          .moveTo(x, y)
          .lineTo(endX, endY)
          .stroke({ color: '#edcea0', width: 2 / camera.scale });
        ruler
          .circle(x, y, 4 / camera.scale)
          .fill('#edcea0')
          .circle(endX, endY, 4 / camera.scale)
          .fill('#edcea0');
        const at = (x: number, y: number) =>
          [...scene.tokens]
            .reverse()
            .find(
              (t) => Math.hypot(t.x - x, t.y - y) < scene.grid.size * 0.48 * (t.footprint ?? 1),
            ) ?? { x, y, altitude: 0 };
        const start = at(x, y),
          end = at(endX, endY);
        const distance = feetDistance(start, end, scene.grid.size);
        const feet = +distance.toFixed(1);
        const observer =
          config.tool === 'ruler' && 'id' in start
            ? snapshot.characters.find((c) => c.id === start.id)
            : undefined;
        const range = observer ? darkvisionFeet(observer) : 0;
        if (range) {
          const radius =
            (Math.sqrt(
              Math.max(0, range ** 2 - ((start.altitude ?? 0) - (end.altitude ?? 0)) ** 2),
            ) *
              scene.grid.size) /
            5;
          if (radius > 0)
            ruler
              .circle(start.x, start.y, radius)
              .stroke({ color: '#88cce8', alpha: 0.8, width: 1.6 / camera.scale });
        }
        rulerLabel.text =
          config.tool === 'ruler'
            ? feet +
              ' stóp' +
              (range
                ? ' · widzenie w ciemności ' +
                  range +
                  ' stóp · ' +
                  (distance <= range ? 'w zasięgu' : 'poza zasięgiem')
                : '')
            : `${config.tool === 'circle' ? 'Promień' : 'Bok'} ${config.measureSizeFeet ?? 20} stóp · podgląd`;
        rulerLabel.position.set((x + endX) / 2, (y + endY) / 2 - 18 / camera.scale);
        rulerLabel.scale.set(1 / camera.scale);
      }
      if (now - lastMetrics > 500) {
        lastMetrics = now;
        config.onMetrics({ zoom: Math.round(camera.scale * 100), fps: Math.round(app.ticker.FPS) });
      }
    };

    const resize = new ResizeObserver(() => {
      if (!initialized || disposed) return;
      if (!element.clientWidth || !element.clientHeight) {
        app.stop();
        return;
      }
      app.renderer.resize(element.clientWidth, element.clientHeight);
      if (needsFit) fit();
      app.start();
    });
    void app
      .init({
        width: element.clientWidth,
        height: element.clientHeight,
        background: '#25352e',
        antialias: true,
        preference: 'webgl',
        resolution: Math.min(devicePixelRatio, 2),
        autoDensity: true,
      })
      .then(() => {
        initialized = true;
        if (disposed) {
          app.destroy(true, { children: true });
          return;
        }
        element.appendChild(app.canvas);
        app.ticker.maxFPS = 60;
        app.canvas.setAttribute('aria-label', 'Wspólna mapa sesji');
        world.addChild(
          background,
          grid,
          lightOverlay,
          spellOverlay,
          areaLabels,
          drawings,
          strokePreview,
          fogLayer,
          pingLayer,
          markers,
          marquee,
          walkOverlay,
          walkLabel,
          ruler,
          rulerLabel,
        );
        app.stage.addChild(world);
        fit();
        resize.observe(element);
        app.ticker.add(update);
        app.canvas.addEventListener('dragover', (event) => {
          if (event.dataTransfer?.types.includes('application/x-przystan-creature'))
            event.preventDefault();
        });
        app.canvas.addEventListener('drop', (event) => {
          const data = event.dataTransfer?.getData('application/x-przystan-creature');
          if (!data) return;
          event.preventDefault();
          try {
            current.current.onCreatureDrop?.(JSON.parse(data), worldPoint(event));
          } catch {
            current.current.onError('Nieprawidłowy wzorzec przeciwnika.');
          }
        });
        app.canvas.addEventListener('pointerdown', down);
        app.canvas.addEventListener('pointermove', move);
        app.canvas.addEventListener('pointerup', up);
        app.canvas.addEventListener('pointercancel', () => {
          stroke = null;
          strokePreview.clear();
          painting = false;
          cancel();
        });
        app.canvas.addEventListener('wheel', wheel, { passive: false });
        app.canvas.addEventListener('contextmenu', contextMenu);
        window.addEventListener('keydown', keydown);
        window.addEventListener('keyup', keyup);
        window.addEventListener('blur', blur);
      })
      .catch(() => {
        if (!disposed) {
          setLoading(false);
          setFailure(
            'Nie można uruchomić mapy WebGL. Włącz akcelerację sprzętową w przeglądarce i odśwież stronę.',
          );
        }
      });

    return () => {
      disposed = true;
      cancel();
      resize.disconnect();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      if (initialized) {
        app.ticker.remove(update);
        app.destroy(true, { children: true });
      }
    };
  }, []);

  return (
    <div
      className={`map-canvas ${props.targeting ? 'targeting-map' : ''}`}
      data-testid="map-canvas"
      data-measure-tool={props.tool}
      data-measure-feet={props.measureSizeFeet ?? 20}
      data-drawing-count={props.session.snapshot?.scene.drawings?.length ?? 0}
      data-area-count={
        (props.session.snapshot?.combat.zones.length ?? 0) +
        (props.session.snapshot?.combat.concentrations.filter((c) => c.area).length ?? 0)
      }
    >
      <div className="pixi-host" ref={host} />
      {(count > 0 || plans.length > 0) && (
        <div className="formation-bar">
          {count ? 'Zaznaczono ' + count + ' · przeciągnij pionek' : 'Plan ruchu · ' + plans.length}
          {turn && !count && (
            <button disabled={executing} onClick={() => void execute(turn)}>
              Wykonaj ruch · {snapshot?.scene.tokens.find((t) => t.id === turn.id)?.name}
            </button>
          )}
          {!turn && !count && ' · czeka na turę'}
          <button
            onClick={() => {
              resetGroup.current();
              setPlans([]);
            }}
          >
            Anuluj
          </button>
        </div>
      )}
      {(loading || failure) && (
        <div className={`map-message ${failure ? 'failure' : ''}`}>
          {failure || 'Rozkładam mapę…'}
        </div>
      )}
    </div>
  );
});
