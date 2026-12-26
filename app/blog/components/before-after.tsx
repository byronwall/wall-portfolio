"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { COMPARISONS, type Box, type Change, type Comparison } from "./before-after-data";
import styles from "./before-after.module.css";

const DIR = "/images/posts/before-and-after-a-40-rule-ui-prompt";
const SIDES = ["before", "after"] as const;
type Side = (typeof SIDES)[number];

// z is CSS pixels per image unit, shared so both sides always show the same size.
// Each side has its own offset, because content below a cut moves up in the after.
type Point = { x: number; y: number };
type View = { z: number; before: Point; after: Point };
type Size = { w: number; h: number };

const MAX_Z = 2.5;
// How long auto-play stays on the whole screen, and on each change.
const OVERVIEW_MS = 2500;
const CHANGE_MS = 3800;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function bounds(boxes: Box[]) {
  const x = Math.min(...boxes.map((b) => b[0]));
  const y = Math.min(...boxes.map((b) => b[1]));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b[0] + b[2])) - x,
    h: Math.max(...boxes.map((b) => b[1] + b[3])) - y,
  };
}

function minZoom(data: Comparison, box: Size) {
  return Math.min(...SIDES.map((s) => Math.min(box.w / data.size[s][0], box.h / data.size[s][1])));
}

// Keep the image over the pane, and center it on an axis where it fits.
function keepIn(p: Point, z: number, [iw, ih]: [number, number], box: Size): Point {
  const w = iw * z;
  const h = ih * z;
  return {
    x: w <= box.w ? (box.w - w) / 2 : clamp(p.x, box.w - w, 0),
    y: h <= box.h ? 0 : clamp(p.y, box.h - h, 0),
  };
}

function fit(data: Comparison, box: Size): View {
  const z = minZoom(data, box);
  const at = (s: Side) => keepIn({ x: 0, y: 0 }, z, data.size[s], box);
  return { z, before: at("before"), after: at("after") };
}

function focus(data: Comparison, change: Change, box: Size): View {
  const room = SIDES.map((s) => {
    const b = bounds(change[s]);
    return Math.min((box.w * 0.8) / b.w, (box.h * 0.62) / b.h);
  });
  const lo = minZoom(data, box);
  const z = clamp(Math.min(...room), lo, Math.max(lo, 1.7));
  const at = (s: Side) => {
    const b = bounds(change[s]);
    return keepIn({ x: box.w / 2 - (b.x + b.w / 2) * z, y: box.h / 2 - (b.y + b.h / 2) * z }, z, data.size[s], box);
  };
  return { z, before: at("before"), after: at("after") };
}

export function BeforeAfter({ id }: { id: string }) {
  const data = COMPARISONS[id];
  const [full, setFull] = useState(false);
  const [marks, setMarks] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  // Steps through the changes until the reader takes over.
  const [auto, setAuto] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  const open = () => {
    setHeight(holder.current?.offsetHeight ?? 0);
    setAuto(false);
    setFull(true);
  };

  useLayoutEffect(() => {
    if (!full) return;
    const el = dialog.current!;
    const root = document.documentElement;
    const prev = root.style.overflow;
    el.showModal();
    el.focus();
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
      el.close();
    };
  }, [full]);

  const viewer = (
    <Viewer
      id={id}
      data={data}
      full={full}
      marks={marks}
      picked={picked}
      auto={auto}
      onAuto={setAuto}
      onMarks={(on) => {
        setMarks(on);
        if (!on) setPicked(null);
      }}
      onPick={(i) => {
        setPicked(i);
        if (i !== null) setMarks(true);
      }}
      onFull={full ? () => setFull(false) : open}
    />
  );

  return (
    <div ref={holder} className={`not-prose ${styles.holder}`} style={full ? { minHeight: height } : undefined} data-no-viewer>
      {full ? (
        <dialog
          ref={dialog}
          className={styles.dialog}
          tabIndex={-1}
          aria-label={data.title}
          onCancel={(e) => {
            e.preventDefault();
            setFull(false);
          }}
        >
          {viewer}
        </dialog>
      ) : (
        viewer
      )}
    </div>
  );
}

function Viewer({
  id,
  data,
  full,
  marks,
  picked,
  auto,
  onAuto,
  onMarks,
  onPick,
  onFull,
}: {
  id: string;
  data: Comparison;
  full: boolean;
  marks: boolean;
  picked: number | null;
  auto: boolean;
  onAuto: (on: boolean) => void;
  onMarks: (on: boolean) => void;
  onPick: (i: number | null) => void;
  onFull: () => void;
}) {
  const panes = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [drag, setDrag] = useState(false);
  const count = data.changes.length;

  const latest = useRef({ box, view, picked });
  latest.current = { box, view, picked };

  // Measure one pane (both are the same size) and refit when it changes.
  useLayoutEffect(() => {
    const el = first.current!;
    const measure = () => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      if (!next.w || !next.h) return;
      setBox(next);
      const p = latest.current.picked;
      setView(p === null ? fit(data, next) : focus(data, data.changes[p], next));
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [data]);

  const pick = (i: number | null) => {
    onPick(i);
    if (box) setView(i === null ? fit(data, box) : focus(data, data.changes[i], box));
  };

  // Auto-play runs in the viewer at the middle of the window. A mouse on it, a finger
  // on it or keyboard focus in it holds the current change; using it stops the play.
  const root = useRef<HTMLElement>(null);
  const [centered, setCentered] = useState(false);
  const [held, setHeld] = useState(false);
  const playing = auto && centered && !held && !full && marks;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onAuto(false);
    const seen = new IntersectionObserver(([e]) => setCentered(e.isIntersecting), { rootMargin: "-50% 0px -50% 0px" });
    seen.observe(root.current!);
    return () => seen.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing) return;
    const next = picked === null ? 0 : picked + 1 < count ? picked + 1 : null;
    const wait = setTimeout(
      () => {
        setDrag(false);
        pick(next);
      },
      picked === null ? OVERVIEW_MS : CHANGE_MS,
    );
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, picked]);

  const step = (d: number) => pick(picked === null ? (d > 0 ? 0 : count - 1) : (picked + d + count) % count);

  // Zoom both sides around the same pane point (px, py).
  const zoomBy = useCallback(
    (by: number, px?: number, py?: number) => {
      setView((v) => {
        const b = latest.current.box;
        if (!v || !b) return v;
        const z = clamp(v.z * by, minZoom(data, b), MAX_Z);
        const cx = px ?? b.w / 2;
        const cy = py ?? b.h / 2;
        const at = (s: Side) =>
          keepIn({ x: cx - ((cx - v[s].x) * z) / v.z, y: cy - ((cy - v[s].y) * z) / v.z }, z, data.size[s], b);
        return { z, before: at("before"), after: at("after") };
      });
    },
    [data],
  );

  const panBy = useCallback(
    (dx: number, dy: number) => {
      setView((v) => {
        const b = latest.current.box;
        if (!v || !b) return v;
        const at = (s: Side) => keepIn({ x: v[s].x + dx, y: v[s].y + dy }, v.z, data.size[s], b);
        return { z: v.z, before: at("before"), after: at("after") };
      });
    },
    [data],
  );

  // In the page, a plain wheel scrolls the page and a pinch (or ⌘/Ctrl + wheel) zooms.
  // Full screen has nothing to scroll, so a plain wheel zooms there.
  useEffect(() => {
    const el = panes.current!;
    const onWheel = (e: WheelEvent) => {
      if (!full && !e.ctrlKey && !e.metaKey) return;
      const pane = (e.target as Element).closest<HTMLElement>("[data-pane]");
      if (!pane) return;
      e.preventDefault();
      onAuto(false);
      const r = pane.getBoundingClientRect();
      setDrag(true);
      zoomBy(Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.01 : 0.004)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, zoomBy]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "+" || e.key === "=") zoomBy(1.4);
      else if (e.key === "-") zoomBy(1 / 1.4);
      else if (e.key === "0") pick(null);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // One pointer pans, two pinch.
  const pointers = useRef(new Map<number, Point>());
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as Element).closest("button")) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(true);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const was = pointers.current.get(e.pointerId);
    if (!was) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([key]) => key !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    if (!other) return panBy(now.x - was.x, now.y - was.y);
    const r = e.currentTarget.getBoundingClientRect();
    const span = (p: Point) => Math.hypot(p.x - other.x, p.y - other.y);
    if (span(was) > 0) zoomBy(span(now) / span(was), (now.x + other.x) / 2 - r.left, (now.y + other.y) / 2 - r.top);
    panBy((now.x - was.x) / 2, (now.y - was.y) / 2);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDrag(false);
  };
  // A button press animates the move; a drag or wheel follows the hand.
  const smooth = (run: () => void) => () => {
    setDrag(false);
    run();
  };

  const [bw, bh] = data.size.before;
  return (
    <section
      ref={root}
      className={`${styles.viewer} ${full ? styles.full : ""}`}
      aria-label={`${data.title}, before and after`}
      data-playing={playing || undefined}
      // Scrolling the page under a still mouse also sends pointer events, with no movement.
      onPointerMove={(e) => {
        if (e.pointerType === "mouse" && (e.movementX || e.movementY)) setHeld(true);
      }}
      onPointerLeave={() => setHeld(false)}
      onPointerDown={() => setHeld(true)}
      onPointerCancel={() => setHeld(false)}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) setHeld(true);
      }}
      onBlur={() => setHeld(false)}
      onClickCapture={(e) => {
        if (!(e.target as Element).closest("[data-play]")) onAuto(false);
      }}
    >
      <div className={styles.bar}>
        <p className={styles.title}>{data.title}</p>
        <div className={styles.tools}>
          <label className={styles.toggle}>
            <input type="checkbox" checked={marks} onChange={(e) => onMarks(e.target.checked)} />
            Point out changes
          </label>
          <div className={styles.zoom}>
            <button type="button" onClick={smooth(() => zoomBy(1 / 1.4))} aria-label="Zoom out">
              <Icon d="M3.5 8h9" />
            </button>
            <button type="button" onClick={smooth(() => pick(null))}>Fit</button>
            <button type="button" onClick={smooth(() => zoomBy(1.4))} aria-label="Zoom in">
              <Icon d="M3.5 8h9M8 3.5v9" />
            </button>
          </div>
          <button type="button" className={styles.fullButton} onClick={onFull}>
            {full ? "Close" : "Full screen"}
          </button>
        </div>
      </div>

      <div ref={panes} className={styles.panes}>
        {SIDES.map((side) => (
          <figure key={side} className={styles.side} data-side={side}>
            <figcaption>{side === "before" ? "Before" : "After"}</figcaption>
            <div
              ref={side === "before" ? first : undefined}
              className={styles.pane}
              data-pane
              data-drag={drag || undefined}
              style={{ aspectRatio: full ? undefined : `${bw} / ${bh}` }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onDoubleClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setDrag(false);
                zoomBy(1.8, e.clientX - r.left, e.clientY - r.top);
              }}
            >
              <Picture id={id} data={data} side={side} view={view} marks={marks} picked={picked} onPick={(i) => { setDrag(false); pick(i); }} />
            </div>
          </figure>
        ))}
      </div>

      <div className={styles.foot}>
        <ul className={styles.list}>
          {data.changes.map((change, i) => (
            <li key={change.text}>
              <button
                type="button"
                data-note={change.note}
                aria-pressed={picked === i}
                onClick={smooth(() => pick(picked === i ? null : i))}
              >
                <span className={styles.number}>{i + 1}</span>
                {change.text}
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.steps}>
          {!full && (
            <button
              type="button"
              data-play
              className={styles.play}
              aria-label={auto ? "Pause" : "Play through the changes"}
              onClick={() => {
                setHeld(false);
                onMarks(true);
                onAuto(!auto);
              }}
            >
              <Icon d={auto ? "M5.5 3.5v9M10.5 3.5v9" : "M5 3.2v9.6L12.5 8z"} />
            </button>
          )}
          <button type="button" className={styles.next} onClick={smooth(() => step(1))}>
            {playing && (
              <span
                key={String(picked)}
                className={styles.timer}
                style={{ animationDuration: `${picked === null ? OVERVIEW_MS : CHANGE_MS}ms` }}
              />
            )}
            <span>Next change</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function Picture({
  id,
  data,
  side,
  view,
  marks,
  picked,
  onPick,
}: {
  id: string;
  data: Comparison;
  side: Side;
  view: View | null;
  marks: boolean;
  picked: number | null;
  onPick: (i: number) => void;
}) {
  const [w, h] = data.size[side];
  const z = view?.z ?? 1;
  const shown = data.changes.map((change, i) => ({ change, i })).filter(({ i }) => picked === null || picked === i);
  const hole = (b: Box) => `M${b[0]} ${b[1]}h${b[2]}v${b[3]}h${-b[2]}z`;
  return (
    <div
      className={styles.picture}
      style={{
        width: w,
        height: h,
        transform: view ? `translate(${view[side].x}px, ${view[side].y}px) scale(${z})` : undefined,
        visibility: view ? undefined : "hidden",
        ["--k" as string]: 1 / z,
      }}
    >
      <img
        src={data.images?.[side] ?? `${DIR}/${id}-${side}.webp`}
        width={w}
        height={h}
        alt={`${data.title}, ${side} the cleanup`}
        loading="lazy"
        draggable={false}
      />
      {marks && picked !== null && (
        <svg className={styles.dim} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <path fillRule="evenodd" d={`M0 0h${w}v${h}h${-w}z${data.changes[picked][side].map(hole).join("")}`} />
        </svg>
      )}
      {marks &&
        shown.map(({ change, i }) => {
          const target = change[side][0];
          const from = change.arrowFrom ?? (target[0] > w / 2 ? "left" : "right");
          const left = from === "left";
          // The overview marks one spot per change. Picking a change marks them all.
          const boxes = picked === null ? [target] : change[side];
          return (
            <div key={i} className={styles.mark} data-note={change.note} data-gone={(side === "after" && change.gone) || undefined}>
              {boxes.map((b) => (
                <span key={b.join()} className={styles.box} style={{ left: b[0], top: b[1], width: b[2], height: b[3] }} />
              ))}
              {/* The arrow keeps its size at any zoom. */}
              <button
                type="button"
                tabIndex={-1}
                className={styles.pointer}
                data-from={from}
                style={{
                  // Keep the 54px arrow and badge on the image when the box runs to its edge.
                  left: left ? Math.max(target[0], 58 / z) : Math.min(target[0] + target[2], w - 58 / z),
                  top: clamp(target[1] + Math.min(target[3] / 2, 16 / z), 13 / z, h - 13 / z),
                }}
                aria-label={`Zoom to change ${i + 1}: ${change.text}`}
                onClick={() => onPick(i)}
              >
                <svg viewBox="0 0 34 14" aria-hidden="true">
                  <path d="M33 7H3M9 1.5 3 7l6 5.5" />
                </svg>
                <span>{i + 1}</span>
              </button>
            </div>
          );
        })}
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
