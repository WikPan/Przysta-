import { useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';
import { GripHorizontal, Minus, Plus, Scan, RotateCcw } from 'lucide-react';
import './forge-board.css';
export type Point = { x: number; y: number };
export type Layout = Record<string, Point>;
export type Tile = {
  id: string;
  title: string;
  x: number;
  y: number;
  body: ReactNode;
  w?: number;
  h?: number;
  port?: 'spell' | 'power' | 'pool' | 'die' | 'type';
  active?: boolean;
  onSelect?: () => void;
};
type Gesture = { start: Point; origin: Point; id: string; wire: boolean };
export function ForgeBoard({
  tiles,
  help,
  edges,
  layout,
  move,
  connect,
}: {
  tiles: Tile[];
  help?: string;
  edges: [string, string][];
  layout: Layout;
  move: (l: Layout) => void;
  connect: (a: string, b: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null),
    board = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(680),
    [factor, zoom] = useState(1),
    [gesture, set] = useState<Gesture | null>(null),
    [wire, draw] = useState<Point | null>(null),
    [picked, pick] = useState(''),
    [top, raise] = useState('');
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    obs.observe(frame.current!);
    return () => obs.disconnect();
  }, []);
  const nodes = tiles.map((t) => ({ ...t, w: t.w ?? 180, h: t.h ?? 82, ...layout[t.id] }));
  const byId = new Map(nodes.map((t) => [t.id, t]));
  const wide = Math.max(684, ...nodes.map((t) => t.x + t.w + 20)),
    high = Math.max(260, ...nodes.map((t) => t.y + t.h + 36));
  const scale = Math.min(1.25, width / 684) * factor;
  const position = (e: PointerEvent) => {
    const box = board.current!.getBoundingClientRect();
    return { x: (e.clientX - box.left) / scale, y: (e.clientY - box.top) / scale };
  };
  const compatible = (a: string, b: string) =>
    ['spell-spell', 'power-pool', 'pool-power', 'type-die', 'die-type'].includes(
      byId.get(a)?.port + '-' + byId.get(b)?.port,
    );
  function start(e: PointerEvent, id: string, wire = false) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (wire && picked && id !== picked && compatible(picked, id)) {
      connect(picked, id);
      pick('');
      return;
    }
    board.current!.setPointerCapture(e.pointerId);
    const t = byId.get(id)!;
    raise(id);
    pick(wire ? id : '');
    set({ id, wire, start: position(e), origin: { x: t.x, y: t.y } });
  }
  function end(e: PointerEvent) {
    if (gesture?.wire) {
      const dest = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>('[data-tile]')?.dataset.tile;
      if (dest && dest !== gesture.id && compatible(gesture.id, dest)) {
        connect(gesture.id, dest);
        pick('');
      } else if (!dest) pick('');
    }
    set(null);
    draw(null);
  }
  function anchor(id: string, other: Point) {
    const n = byId.get(id)!;
    const x = n.x + n.w / 2,
      y = n.y + n.h / 2;
    const dx = other.x - x,
      dy = other.y - y;
    if (Math.abs(dx) > Math.abs(dy)) return { x: x + (Math.sign(dx) * n.w) / 2, y };
    return { x, y: y + (Math.sign(dy) * n.h) / 2 };
  }
  function line(a: Point, b: Point) {
    const v = Math.abs(b.x - a.x) < Math.abs(b.y - a.y);
    const mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2;
    return (
      'M' +
      a.x +
      ' ' +
      a.y +
      ' C' +
      (v ? a.x : mx) +
      ' ' +
      (v ? my : a.y) +
      ' ' +
      (v ? b.x : mx) +
      ' ' +
      (v ? my : b.y) +
      ' ' +
      b.x +
      ' ' +
      b.y
    );
  }
  return (
    <div className="fb">
      <div className="fb-bar">
        <strong>02 · Projekt</strong>
        <button title="Oddal" onClick={() => zoom(Math.max(0.45, factor - 0.1))}>
          <Minus size={14} />
        </button>
        <span>{Math.round(scale * 100)}%</span>
        <button title="Przybliż" onClick={() => zoom(Math.min(2, factor + 0.1))}>
          <Plus size={14} />
        </button>
        <button
          title="Dopasuj"
          onClick={() => {
            zoom(
              Math.min(
                1,
                width / wide / Math.min(1.25, width / 684),
                frame.current!.clientHeight / high / Math.min(1.25, width / 684),
              ),
            );
            frame.current!.scrollTo(0, 0);
          }}
        >
          <Scan size={14} />
        </button>
        <button
          onClick={() => {
            move({});
            zoom(1);
            frame.current!.scrollTo(0, 0);
          }}
        >
          <RotateCcw size={14} />
          Ułóż
        </button>
      </div>
      <p>
        {picked
          ? 'Wskaż podświetlony bloczek, aby połączyć.'
          : (help ??
            'Przeciągaj za nagłówki. Połącz kółko zdolności z pulą lub kość z typem obrażeń.')}
      </p>
      <div className="fb-frame" ref={frame}>
        <div style={{ width: wide * scale, height: high * scale, overflow: 'hidden' }}>
          <div
            className="fb-map"
            ref={board}
            style={{ width: wide, height: high, transform: 'scale(' + scale + ')' }}
            onPointerDown={() => pick('')}
            onPointerMove={(e) => {
              if (!gesture) return;
              const p = position(e);
              if (gesture.wire) {
                draw(p);
                return;
              }
              const { id, start, origin } = gesture;
              move({
                ...layout,
                [id]: {
                  x: Math.max(4, Math.round(origin.x + p.x - start.x)),
                  y: Math.max(4, Math.round(origin.y + p.y - start.y)),
                },
              });
            }}
            onPointerUp={end}
            onPointerCancel={() => {
              set(null);
              draw(null);
              pick('');
            }}
          >
            <svg className="fb-links" width={wide} height={high}>
              {edges.map(([a, b]) => {
                const l = byId.get(a),
                  r = byId.get(b);
                if (!l || !r) return null;
                const p = anchor(a, { x: r.x + r.w / 2, y: r.y + r.h / 2 }),
                  q = anchor(b, { x: l.x + l.w / 2, y: l.y + l.h / 2 });
                return (
                  <g
                    key={a + ':' + b}
                    stroke={
                      r.port === 'spell' && r.id.startsWith('fx')
                        ? r.active
                          ? '#ffc579'
                          : '#62d1bc'
                        : r.port === 'pool'
                          ? '#65d8bf'
                          : r.port === 'type'
                            ? '#df9f70'
                            : '#778da7'
                    }
                  >
                    <path d={line(p, q)} />
                    <circle cx={q.x} cy={q.y} r="3" />
                  </g>
                );
              })}
              {wire && gesture && (
                <path
                  stroke="#fdd494"
                  strokeDasharray="5 3"
                  d={line(anchor(gesture.id, wire), wire)}
                />
              )}
            </svg>
            {nodes.map((t) => (
              <section
                key={t.id}
                data-tile={t.id}
                className={
                  'fb-box ' +
                  (t.port ?? '') +
                  (t.active ? ' selected' : '') +
                  (picked === t.id || compatible(picked, t.id) ? ' linkable' : '')
                }
                style={{
                  left: t.x,
                  top: t.y,
                  width: t.w,
                  height: t.h,
                  zIndex: top === t.id ? 2 : 1,
                }}
                onClick={t.onSelect}
              >
                <div className="fb-handle" onPointerDown={(e) => start(e, t.id)}>
                  <GripHorizontal size={15} />
                  <span>{t.title}</span>
                  {t.port && (
                    <button
                      className="fb-port"
                      aria-label={'Połącz · ' + t.title}
                      title="Przeciągnij połączenie"
                      onPointerDown={(e) => start(e, t.id, true)}
                    />
                  )}
                </div>
                <div className="fb-content">{t.body}</div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
