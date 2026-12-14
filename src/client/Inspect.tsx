import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
  type HTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Dice5 } from 'lucide-react';
import type { ChatEntry } from '../shared/model';
import { damageKey } from '../shared/progression-schema';
type Props = {
  label: string;
  children?: ReactNode;
  anchor?: (
    props: HTMLAttributes<HTMLElement> & { ref: (node: HTMLElement | null) => void },
  ) => ReactNode;
  content: ReactNode | (() => ReactNode);
  className?: string;
};
export function Inspect(props: Props) {
  return <HoverCard {...props} button />;
}
export function HoverCard({
  label,
  children,
  content,
  className = '',
  button = false,
  anchor: renderAnchor,
}: Props & { button?: boolean }) {
  const [open, setOpen] = useState(false),
    [pinned, setPinned] = useState(false),
    [position, setPosition] = useState({ left: 8, top: 8, width: undefined as number | undefined });
  const anchor = useRef<HTMLElement | null>(null),
    popover = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    id = useId();
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  const show = () => {
    cancel();
    setOpen(true);
  };
  const hide = () => {
    cancel();
    if (!pinned && !popover.current?.matches(':hover'))
      timer.current = setTimeout(() => setOpen(false), 140);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const box = anchor.current?.getBoundingClientRect(),
        popup = popover.current?.getBoundingClientRect();
      if (!box || !popup) return;
      if (box.bottom < 0 || box.top > innerHeight) {
        setOpen(false);
        setPinned(false);
        return;
      }
      const region = className.includes('spell-choice')
        ? anchor.current?.closest('.builder-body')
        : className.startsWith('library-')
          ? anchor.current?.closest('aside')
          : null;
      const edge = region?.getBoundingClientRect().right,
        space = edge === undefined ? 0 : innerWidth - edge - 16;
      const width = edge !== undefined && space >= 260 ? Math.min(360, space) : undefined;
      const below = box.bottom + 8,
        top = width
          ? box.top
          : below + popup.height <= innerHeight - 8
            ? below
            : box.top - popup.height - 8;
      setPosition({
        left: Math.max(
          8,
          Math.min(width ? edge! + 8 : box.left, innerWidth - (width ?? popup.width) - 8),
        ),
        top: Math.max(8, Math.min(top, innerHeight - popup.height - 8)),
        width,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    if (popover.current) observer.observe(popover.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, className]);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    const outside = (e: PointerEvent) => {
      if (
        !anchor.current?.contains(e.target as Node) &&
        !popover.current?.contains(e.target as Node)
      ) {
        setOpen(false);
        setPinned(false);
      }
    };
    window.addEventListener('keydown', escape);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('pointerdown', outside);
    };
  }, [open]);
  const Container = button ? 'span' : 'div';
  const handlers = {
    ref: (node: HTMLElement | null) => {
      anchor.current = node;
    },
    className: `inspect hover-card-anchor ${className}`,
    onMouseEnter: show,
    onMouseMove: show,
    onMouseLeave: hide,
    onFocusCapture: show,
    onBlurCapture: hide,
    'aria-describedby': open ? id : undefined,
  };
  const popup =
    open &&
    createPortal(
      <div
        id={id}
        ref={popover}
        className={`inspect-popover ${className.includes('spell') ? 'spell-popover' : ''}`}
        role="tooltip"
        aria-label={label}
        style={position}
        onMouseEnter={cancel}
        onMouseLeave={hide}
      >
        <strong>{label}</strong>
        {typeof content === 'function' ? content() : content}
      </div>,
      document.body,
    );
  if (renderAnchor)
    return (
      <>
        {renderAnchor(handlers)}
        {popup}
      </>
    );
  return (
    <Container
      ref={(node) => {
        anchor.current = node;
      }}
      className={`inspect ${button ? '' : 'hover-card-anchor'} ${className}`}
      onMouseEnter={show}
      onMouseMove={show}
      onMouseLeave={hide}
      onFocusCapture={show}
      onBlurCapture={hide}
      aria-describedby={open ? id : undefined}
    >
      {button ? (
        <button
          type="button"
          className="inspect-trigger"
          aria-label={label}
          aria-expanded={open}
          onClick={() => {
            cancel();
            if (pinned) {
              setPinned(false);
              setOpen(false);
            } else {
              setPinned(true);
              setOpen(true);
            }
          }}
        >
          {children}
        </button>
      ) : (
        children
      )}
      {popup}
    </Container>
  );
}
export function rollDescription(entry: ChatEntry) {
  const r = entry.roll;
  if (!r) return entry.text;
  return [
    r.label ?? entry.text,
    r.formula ?? '',
    ...(r.groups?.map(
      (g) =>
        `${g.label}: ${g.dice.map((value, i) => `kość ${i + 1} = ${value}`).join(', ')}${g.bonus ? ` · bonus ${g.bonus}` : ''}`,
    ) ?? [`Kości: ${r.dice.join(', ')} · bonus ${r.bonus ?? 0}`]),
    r.detail ?? '',
    `Wynik: ${r.result}`,
  ].join('\n');
}
export function RollInspect({ entry }: { entry: ChatEntry }) {
  const r = entry.roll!;
  return (
    <Inspect
      label={`Szczegóły rzutu: ${r.label ?? entry.text}`}
      className="roll-inspect"
      content={
        <>
          <p>{r.formula ?? r.detail}</p>
          {r.groups?.length ? (
            r.groups.map((g, i) => (
              <div className={`roll-group damage-${damageKey(g.label)}`} key={i}>
                <span>
                  {g.label} · {g.dice.length}d{g.sides}
                  {g.sign < 0 ? ' (odejmowane)' : ''}
                </span>
                <div>
                  {g.dice.map((value, n) => (
                    <b
                      key={n}
                      className={`dice-chip die-${g.sides}`}
                      title={`d${g.sides} #${n + 1}: ${value}`}
                    >
                      {value}
                    </b>
                  ))}
                  {g.bonus !== 0 && (
                    <em>
                      {g.bonus > 0 ? '+' : ''}
                      {g.bonus}
                    </em>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="roll-group">
              <span>Wyniki poszczególnych kości</span>
              <div>
                {r.dice.map((value, i) => (
                  <b key={i} className="dice-chip">
                    {value}
                  </b>
                ))}
                <em>bonus {r.bonus ?? 0}</em>
              </div>
            </div>
          )}
          <p>{r.detail}</p>
          {r.review?.replacement && <p>{r.review.replacement} · zadeklarowane przed rzutem</p>}
          <strong>Łącznie: {r.result}</strong>
        </>
      }
    >
      {<Dice5 size={20} />}
    </Inspect>
  );
}
