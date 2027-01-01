import { For, Show, createEffect, createMemo, createSignal, onMount, type JSX } from "solid-js";
import { render } from "solid-js/web";
import "./style.css";
import { AIRS, CRYSTALS, brush, chance, endings, kin, pack, says, unpack } from "./crystals";
import PAIRS from "./bentley/pairs.json";
import { Field, SIZE, VIEW, plate, rows, storm, type Box, type Cam, type Spot, same, which } from "./field";
import { LIGHTS, Painter, type Look, type Post } from "./render";
import { cutFile, film, give } from "./save";
import { DIALS, differs as parted, labOf, skyOf, turned as other } from "./lab";
import * as Link from "./link";
import { Search, closest, drawing, type Match, type Stroke } from "./match";
import { SHOWN, STARTS, Sketch } from "./sketch";
import { Science } from "./science";
import { chalk } from "./tile";
import { Sim, fold } from "./sim";
import { N, clamp, snap, weather, type Sky } from "./weather";
import { track } from "../../track.ts";

const prints = import.meta.glob("./bentley/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>, print = (n: number, ours = "") => prints[`./bentley/${n}${ours}.webp`];
const lightOf = (name: string) => LIGHTS.findIndex((l) => l.name === name);
/** The parts of the field. `draw` holds a pad and the crystals that fit the drawing. `vary` holds one crystal and four other endings of it. */
const PLACES = ["snow", "plate", "kept", "draw", "vary"] as const; type Place = (typeof PLACES)[number];
/** The crystal that fills the screen. `photo` is the number of the Bentley photo that hangs beside it, or 0. */
type State = { sky: Sky; photo: number };
/** The pairs, the closest match first. */
const BEST = [900, 893, 891, 892, 889, 898, 890, 895, 899, 872, 894, 897, 896].map((n) => PAIRS.find((q) => q.n === n)!);
const photoOf = (t: string) => PAIRS.some((q) => q.n === +t) ? +t : 0;

const ICON: Record<string, string> = {
  shape: "M5 4v16M12 4v16M19 4v16M3 9h4M10 15h4M17 7h4",
  pen: "M4 20l1-4.5L16.5 4 20 7.5 8.500 19zM14 6.500l3.500 3.500",
  book: "M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14",
  snow: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17", back: "M19 12H5M11 6l-6 6 6 6", keep: "M6 3h12v18l-6-5-6 5z", dice: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M7 18l1-4-4-1M17 6l-1 4 4 1",
  photo: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v10M7.7 9.5l8.6 5M16.3 9.5l-8.6 5", again: "M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5", undo: "M4 9h10a6 6 0 0 1 0 12h-3M4 9l5-5M4 9l5 5", redo: "M20 9H10a6 6 0 0 0 0 12h3M20 9l-5-5M20 9l-5 5", play: "M7 4l13 8-13 8z",
  tray: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", save: "M12 3v12M7 10l5 5 5-5M4 20h16", link: "M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2", done: "M4 12l6 6L20 6", close: "M5 5l14 14M19 5L5 19",
};
/** A small drawing of each ice: one arm, six times. */
const ARM = ["M0 0V-10L-8.7 -5", "M0 0V-10M-3.4 -9.6H3.4M-2.6 -5.6L0 -3.4L2.6 -5.6", "M0 0V-10.6M-3 -8.2L0 -5.4L3 -8.2", "M0 0V-11M-2.4 -10L0 -8L2.4 -10M-3.2 -7.8L0 -5.2L3.2 -7.8M-2.6 -4.8L0 -2.7L2.6 -4.8", "M0 0V-10.6L-9.2 -5.3M0 -7.2L-6.2 -3.6M0 -3.8L-3.3 -1.9"];
const Glyph = (p: { of: number }) => <svg viewBox="-12 -12 24 24" class="glyph" role="img" aria-label={AIRS[p.of].name}>{[0, 60, 120, 180, 240, 300].map((a) => <path d={ARM[p.of]} transform={`rotate(${a})`} />)}</svg>;
const Icon = (p: { of: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[p.of]} /></svg>;
const Btn = (p: { of: string; tip: string; on: () => void; off?: boolean; lit?: boolean; class?: string; children?: JSX.Element }) =>
  <button class={`btn ${p.class ?? ""}`} classList={{ lit: p.lit }} disabled={p.off} aria-label={p.tip} data-tip={p.children ? undefined : p.tip} onClick={p.on}><Icon of={p.of} />{p.children}</button>;
const ease = (f: number) => f < .5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2;

/** Crystals that are good to see alone, for a clean open. */
const OPENERS = [3, 7, 11, 19, 21, 30, 35, 42];
/** A first visit starts on the crystal that opens the video, in the same black light. */
const FIRST = "000000fryyyyyyyyyyyyyyyy000000000000000000000000", opener = () => localStorage.getItem("snow-knows")?.includes("ice") ? CRYSTALS[OPENERS[Math.floor(Math.random() * OPENERS.length)]].sky : unpack(FIRST)!;

function App() {
  const start = Link.read(location.hash), [light, setLight] = createSignal(start.what ? clamp(start.light, 0, LIGHTS.length - 1) | 0 : 0), [place, setPlace] = createSignal<Place>(PLACES.find((p) => p === start.what) ?? "snow");
  /** A clean open: one crystal grows alone, then the view moves back to the storm around it. Any touch ends that. */
  const [intro, setIntro] = createSignal(!start.what), [focus, setFocus] = createSignal(!!start.one || intro()), [moving, setMoving] = createSignal(false); // `moving`: the camera flies to a crystal or back
  /** A set that somebody else kept, from a link. */
  const [guest, setGuest] = createSignal<string[] | null>(null);
  const [state, setState] = createSignal<State>({ sky: start.one ?? (intro() ? opener() : CRYSTALS[3].sky), photo: photoOf(start.detail) }), [past, setPast] = createSignal<State[]>([]), [next, setNext] = createSignal<State[]>([]);
  const [kept, setKept] = createSignal<string[]>(JSON.parse(localStorage.getItem("snow-kept") ?? "[]")), [ring, setRing] = createSignal(0), [open, setOpen] = createSignal<"" | "photos" | "save" | "science">(start.what === "photos" || start.what === "science" ? start.what : ""), [scene, setScene] = createSignal(start.what === "science" ? +start.detail || 0 : 0), [copied, setCopied] = createSignal(false), [filming, setFilming] = createSignal(false);
  /** On a phone the curves and the settings are closed until a person asks for them, so that the crystal is large. `ready` is a film that waits for a tap. */
  const [deep, setDeep] = createSignal(false), [ready, setReady] = createSignal<[Blob, string] | null>(null);
  const [draft, setDraft] = createSignal<Sky | null>(null), [fault, setFault] = createSignal(""), [over, setOver] = createSignal<{ s: Spot; x: number; y: number; r: number } | null>(null), [names, setNames] = createSignal<{ name: string; x: number; y: number }[]>([]);
  /** The controls: the artist's two curves, or temperature, moisture and gaps in scientist mode. Only a person turns one into the other. */
  const [mode, setMode] = createSignal<"artist" | "cloud">((localStorage.getItem("snow-mode") ?? "artist") === "artist" ? "artist" : "cloud"), [dial, setDial] = createSignal(0), [dry, setDry] = createSignal(false);
  createEffect(() => { localStorage.setItem("snow-mode", mode()); setDial(0); });
  /** What can grow from the ring that was clicked. */
  const [offer, setOffer] = createSignal<{ k: number; x: number; y: number; from: number; t0: number; all: { name: string; sky: Sky }[] } | null>(null);
  const [aim, setAim] = createSignal(0), seen = () => over()?.s.sky ?? null;
  /** A page lies over the crystal, so nothing in the sidebar may change it. */
  const paged = () => open() === "photos" || open() === "science", alone = () => focus() && !paged();
  const sky = () => state().sky, shown = () => paged() ? null : draft() ?? (focus() ? sky() : seen()), nameOf = (k: Sky) => { const p = pack(k); return CRYSTALS.find((c) => pack(c.sky) === p)?.name; };
  let canvas!: HTMLCanvasElement, flurry!: HTMLCanvasElement, side!: HTMLElement, gl: WebGL2RenderingContext, sim: Sim, painter: Painter, field: Field, asked = 0, done = false, until = 1e9, sun: [number, number] = [-.6, .8], playing = 0, melt = 0, tall = 0, turned = -1e9, bare = 1e9;

  const held = () => guest() ?? kept();

  // ——— where things are ———
  const small = () => innerWidth <= 820;
  /** The part of the window beside the controls: its center, and the reach of a crystal that fills it. */
  /** How large the pictures of the grid of settings are, and how wide the grid is. */
  const tiles = () => {
    const w = innerWidth - side.offsetWidth, n = DIALS.length, t = Math.floor(clamp(Math.min(w * .28 / n - 10, (innerHeight - 130) / 4), 76, 170)); return { t, w: (t + 10) * n + 14 };
  };
  /** On a phone the panel is short until a crystal is open. This is its height then, so that a crystal can fly to the right place before it opens. `brief` is for the way out of the first crystal, which never opened it. */
  let brief = false, tallest = { key: "", h: 0 };
  const high = () => { if (side.classList.contains("open")) return side.offsetHeight; const key = `${innerWidth}.${deep()}.${bench()}`; if (tallest.key !== key) { side.classList.add("open"); tallest = { key, h: side.offsetHeight }; side.classList.remove("open"); } return tallest.h; };
  /** The free part of the window, and the size of one crystal in it. `one` is for one crystal, which leaves a place for the grid of settings. */
  const room = (one = focus()) => {
    const l = small() ? 0 : side.offsetWidth, b = !small() ? 0 : one && !intro() && !brief ? high() : side.offsetHeight, grid = one && !intro() && bench(), h = innerHeight - b, low = !small() || !one || intro() ? 0 : grid ? 126 : deep() ? 0 : 72, all = innerWidth - l, card = grid && !small() ? tiles().w + 14 : 0, y = (h - low) / 2;
    const w = all - card; return { x: l + w / 2, y, w, h, fit: small() ? Math.max(40, Math.min(w * .465, (h - low - 20) / 2)) : Math.min(w, h) * .465 };
  };
  /** How far a person has moved one crystal from its place (in px), and how much closer it is. */
  const HOME = { z: 1, x: 0, y: 0 }, CLOSEST = 4, [eye, setEye] = createSignal(HOME), moved = () => { const e = eye(); return e.z !== 1 || !!e.x || !!e.y; }; let gliding = 0, goal = HOME; // `goal`: where a glide ends
  /** Where the one crystal is, and its reach. */
  const seat1 = () => { const q = room(true), e = eye(); return { x: q.x + e.x, y: q.y + e.y, fit: q.fit * e.z }; };
  const aimAt = (z: number, x: number, y: number) => { cancelAnimationFrame(gliding); const q = room(true), w = q.w / 2 + q.fit * z * .5, h = q.h / 2 + q.fit * z * .5; setEye(goal = { z, x: clamp(x, -w, w), y: clamp(y, -h, h) }); stir(); }; // some of the ice is always in view
  const glide = (b = HOME, ms = 260) => { cancelAnimationFrame(gliding); goal = b; const a = eye(), t0 = performance.now(), go = () => { const f = calmly() ? 1 : clamp((performance.now() - t0) / ms), g = ease(f); setEye(f < 1 ? { z: a.z + (b.z - a.z) * g, x: a.x + (b.x - a.x) * g, y: a.y + (b.y - a.y) * g } : b); stir(); if (f < 1) gliding = requestAnimationFrame(go); }; go(); };
  /** The point under the pointer stays there. On the way out the crystal comes back to the middle. */
  const zoom1 = (x: number, y: number, by: number) => { const q = room(true), e = eye(), z = clamp(e.z * by, 1, CLOSEST), k = z / e.z, X = x - q.x, Y = y - q.y, back = z < e.z ? e.z > 1 ? (z - 1) / (e.z - 1) : 0 : 1; if (z === 1 && e.z === 1) return; aimAt(z, (X - (X - e.x) * k) * back, (Y - (Y - e.y) * k) * back); };
  const place1 = () => { const q = seat1(), m = Math.min(innerWidth, innerHeight); return { view: SIZE * m / 2 / q.fit, x: q.x, y: q.y, px: q.fit / SIZE, pan: [(q.x - innerWidth / 2) / (m / 2), (innerHeight / 2 - q.y) / (m / 2)] as [number, number] }; };
  /** How one crystal is drawn: 0 is real ice, 1 is an illustration. The crystal and its link stay the same. */
  const [pure, setPure] = createSignal(+localStorage.getItem("snow-pure")! >= .5 ? 1 : 0); createEffect(() => localStorage.setItem("snow-pure", `${pure()}`));
  const look = (): Look => { const p = place1(); return { light: LIGHTS[light()], pure: pure(), q: sky().branch, view: p.view, pan: p.pan, until, melt, ring: ring(), sun, ice: iced }; };
  const cams: Partial<Record<Place, Cam>> = {}, swaps = new Map<string, Sky>(); let cam: Cam = { x: 0, y: 0, z: 100 }, spot: Spot = { key: "s0,0", sky: start.one ?? CRYSTALS[3].sky, x: 0, y: 0, s: 1, rot: 0 }, wind = 0, busy = -1e9, vary: Spot[] = [], from: { sky: Sky; k: number } | null = null;
  /** The crystals of a place that are in the box, with a person's own changes in them. */
  const spots = (b: Box): Spot[] => {
    const p = place(), q = room(), across = Math.max(2, Math.round(Math.sqrt((p === "kept" ? Math.max(4, held().length) : 48) * q.w / q.h * 1.1)));
    const all: Spot[] = p === "snow" ? storm(b).map((s) => ({ ...s, key: `s${s.key}` })) : p === "plate" ? plate(across) : p === "kept" ? rows(held().map((k) => ({ sky: unpack(k)! })), Math.min(across, Math.max(1, held().length)), "k") : p === "draw" ? hits().map((m, i) => ({ key: `d${pack(m.sky)}`, sky: m.sky, rot: 0, ...seat(i) })) : vary;
    return all.map((s) => swaps.has(s.key) ? { ...s, sky: swaps.get(s.key)!, name: s.name && pack(swaps.get(s.key)!) !== pack(s.sky) ? `${s.name}, changed` : s.name } : s);
  };
  /** Closest and widest view. The storm never shows more than about 40 crystals. */
  const zooms = () => { const q = room(); return { lo: place() === "snow" ? Math.sqrt(q.w * q.h / 190) : Math.min(q.w, q.h) / 24, hi: q.fit * .9 }; };
  const whole = (): Cam => { // a view that holds all of a place
    const q = room(); if (place() === "snow") return { x: 0, y: 0, z: Math.sqrt(q.w * q.h / 80) };
    if (place() === "draw") { const [x0, x1, y0, y1] = tallRoom() ? [-2.25, 2.25, -6, 3.35] : [-2.5, 6.9, -3.5, 3.95]; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(q.w / (x1 - x0), q.h / (y1 - y0)) }; }
    const all = spots({ x0: 0, y0: 0, x1: 0, y1: 0 }); if (!all.length) return { x: 0, y: 0, z: 100 }; const xs = all.map((s) => s.x), ys = all.map((s) => s.y), x0 = Math.min(...xs) - 1.1, x1 = Math.max(...xs) + 1.1, y0 = Math.min(...ys) - 1.6, y1 = Math.max(...ys) + 1.3;
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(q.w / (x1 - x0), q.h / (y1 - y0), q.fit * .8) };
  };
  const box = (c = cam): Box => { const q = room(), w = q.w / 2 / c.z + 1, h = q.h / 2 / c.z + 1; return { x0: c.x - w, y0: c.y - h, x1: c.x + w, y1: c.y + h }; };
  const onto = (s: Spot, c = cam) => { const q = room(); return { x: q.x + (s.x - c.x) * c.z, y: q.y - (s.y - c.y) * c.z, r: s.s * c.z }; };
  const under = (x: number, y: number) => { let best: Spot | null = null, d = 1; for (const s of spots(box())) { const p = onto(s), e = Math.hypot(x - p.x, y - p.y) / p.r; if (e < d) { d = e; best = s; } } return best; };

  // ——— draw some lines, get crystals that have them ———
  const tallRoom = () => { const q = room(); return q.w < q.h; }, HAND = 2.2; // an arm on the pad is this long, from 0, 0
  /** The place of answer `i`, beside the pad or below it. */
  const seat = (i: number) => tallRoom() ? { x: (i % 3 - 1) * 1.45, y: -3.75 - Math.floor(i / 3) * 1.45, s: .68 } : { x: 3.75 + (i % 2) * 2.15, y: 1.95 - Math.floor(i / 2) * 2.13, s: 1 };
  const [strokes, setStrokes] = createSignal<Stroke[]>([]), [hits, setHits] = createSignal<Match[]>([]), [hunting, setHunting] = createSignal(false), [size, setSize] = createSignal(0), [line, setLine] = createSignal<Stroke>([]); let hunt: Search | null = null, hunted = 0, drawnAt = Infinity, shownAt = 0, dot: SVGCircleElement | undefined;
  /** Weak answers are left out. Some drawings have only one or two crystals. */
  const best = (all: Match[]) => all.filter((m, i) => !i || m.score > Math.max(.55, all[0].score - .16));
  const rest = () => { hunt?.stop(); hunt = null; setHunting(false); };
  const drawn1 = (s: Stroke[]) => { rest(); setStrokes(s); setOver(null); field.halt(); setHits(s.length ? best(closest(s)) : []); hits().forEach((m) => field.want(m.sky, { ms: 1800 })); drawnAt = s.length ? performance.now() : Infinity; shownAt = 0; ask(); };
  /** Goes on from the best answers, and grows new crystals that are closer. It starts by itself when the hand has rested. */
  const seek = () => { if (hunt || !strokes().length) return; hunt = new Search(gl, field.bed, strokes(), { plots: 36, size: SIZE }); hunted = performance.now(); drawnAt = Infinity; setHunting(true); ask(); };
  /** The lines of a pad in all twelve places, as one path. The crystal stands with one arm up, and a drawing has it at 0 degrees. */
  const inked = (all: Stroke[]) => Array.from({ length: 12 }, (_, i) => { const a = (i >> 1) * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), k = Math.sin(a), f = i & 1 ? -1 : 1; return all.map((s) => `M${s.map(([x, y]) => `${(f * (x * c - y * k)).toFixed(4)} ${(-(x * k + y * c)).toFixed(4)}`).join("L")}${s.length < 2 ? "h0" : ""}`).join(""); }).join("");
  const pad = () => { size(); const c = whole(), q = room(); return { left: `${q.x - c.x * c.z}px`, top: `${q.y + c.y * c.z}px`, width: `${HAND * 2 * c.z}px` }; };
  /** A box in the coordinates of the view, on the screen. */
  const at = (x0: number, x1: number, y: number) => { size(); const c = whole(), q = room(); return { left: `${q.x + (x0 - c.x) * c.z}px`, width: `${(x1 - x0) * c.z}px`, top: `${q.y - (y - c.y) * c.z}px` }; };
  const night = () => LIGHTS[light()].name === "Bentley", stood = ([x, y]: [number, number]) => { const c = Math.cos(Math.PI / 6); return [x * c - y * .5, -(x * .5 + y * c)]; };
  const Pad = () => {
    let el!: SVGSVGElement;
    const spot1 = (e: PointerEvent): [number, number] => { const b = el.getBoundingClientRect(), X = (e.clientX - b.left) / b.width * 2 - 1, Y = 1 - (e.clientY - b.top) / b.height * 2, k = Math.min(1, 1 / Math.hypot(X, Y)), c = Math.cos(Math.PI / 6); return [(X * c + Y * .5) * k, (-X * .5 + Y * c) * k]; };
    const begin = (e: PointerEvent) => { if (e.button) return; el.setPointerCapture(e.pointerId); rest(); drawnAt = Infinity; setLine([spot1(e)]); ask();
      el.onpointermove = (f) => { const p = spot1(f), l = line(), [x, y] = l.at(-1)!; if (Math.hypot(p[0] - x, p[1] - y) > .012) setLine([...l, p]); ask(); };
      const end = (on: boolean) => { el.onpointermove = el.onpointerup = el.onpointercancel = null; const l = line(); setLine([]); const long = l.length > 1 && Math.hypot(Math.max(...l.map((p) => p[0])) - Math.min(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1])) - Math.min(...l.map((p) => p[1]))) > .05; if (on && long) track("action", "draw_line"); if (on && long) drawn1([...strokes(), Link.inkIn(Link.inkOut(l))]); else if (strokes().length) drawnAt = performance.now(); };
      el.onpointerup = () => end(true); el.onpointercancel = () => end(false); };
    const empty = () => !strokes().length, wide = () => { size(); return !tallRoom(); };
    return <div class="sketch" classList={{ night: night() }}>
      <header style={at(-HAND, HAND, wide() ? 3.8 : 3.25)}><h2>Draw on any arm</h2><p><span>A line grows an arm.</span> <span>A closed loop grows a plate.</span></p>
        <Btn of="undo" tip="Undo the last line" off={empty()} on={() => { track("action", "undo"); drawn1(strokes().slice(0, -1)); }} /><Btn of="close" tip="Clear the drawing" off={empty()} on={() => { track("action", "draw_clear"); drawn1([]); }} /></header>
      <svg ref={el} class="pad" style={pad()} viewBox="-1 -1 2 2" onPointerDown={begin} role="img" aria-label="Drawing pad. A line is copied to all six arms."><path class="rule" d={`${Array.from({ length: 6 }, (_, i) => `M0 0L${Math.sin(i * Math.PI / 3)} ${Math.cos(i * Math.PI / 3)}`).join("")}M${Array.from({ length: 6 }, (_, i) => `${Math.sin(i * Math.PI / 3)} ${Math.cos(i * Math.PI / 3)}`).join("L")}Z`} /><Show when={line().length}><path class="ink" d={`M${line().map((p) => stood(p).join(" ")).join("L")}`} /></Show><circle ref={dot} class="hand" r=".022" /></svg>
      <header style={wide() ? at(2.75, 6.95, 3.8) : at(-HAND, HAND, -2.35)}><h2>{empty() ? "Or start from one of these" : "The nearest crystals that can grow"}</h2><p>{empty() ? "" : hunting() ? "Growing closer ones…" : `${small() ? "Tap" : "Click"} one to open it.`}</p></header>
      <Show when={empty() && !line().length}><For each={STARTS}>{(q, i) => { const p = () => { const k = seat(i()); return { ...at(k.x - k.s, k.x + k.s, k.y + k.s) }; }; return <button class="start" style={p()} aria-label={q.name} onClick={() => { track("action", "draw_start", q.name); drawn1(q.strokes.map((l) => Link.inkIn(Link.inkOut(l)))); }} />; }}</For></Show></div>;
  };
  /** The drawing as ice, or on an empty pad a hand that shows what to do. */
  let sketch: Sketch | null = null, starts: Sketch[] = [];
  const sketched = (now: number, d: number) => {
    const L = LIGHTS[light()], own = [...strokes(), ...(line().length > 1 ? [line()] : [])], out: { s: Sketch; x: number; y: number; r: number; fade: number }[] = [], c = onto({ x: 0, y: 0, s: HAND } as Spot); sketch ??= new Sketch(gl, painter, field.bed);
    let show = own, fade = 1, tip: [number, number] | null = null;
    if (!own.length && !line().length) {
      shownAt ||= now; const t = calmly() ? 3000 : (now - shownAt) % 5200, f = [clamp((t - 300) / 900), clamp((t - 1500) / 1300)]; show = SHOWN.map((l, i) => l.slice(0, Math.round(l.length * f[i]))).filter((l) => l.length > 1); fade = .75 * clamp((4900 - t) / 600);
      tip = calmly() || t > 3000 ? null : f[1] ? SHOWN[1][Math.max(0, Math.round(SHOWN[1].length * f[1]) - 1)] : SHOWN[0][Math.max(0, Math.round(SHOWN[0].length * f[0]) - 1)];
      STARTS.forEach((q, i) => { const s = starts[i] ??= new Sketch(gl, painter, field.bed), p = onto({ ...seat(i) } as Spot); s.show(q.strokes, L, p.r * 2 * VIEW * d, SIZE * VIEW); out.push({ s, x: p.x, y: p.y, r: p.r * .84, fade: .9 }); });
    }
    if (dot) { dot.style.opacity = tip ? "1" : "0"; if (tip) { const [x, y] = stood(tip); dot.setAttribute("cx", `${x}`); dot.setAttribute("cy", `${y}`); } }
    if (show.length) { sketch.show(show, L, c.r * 2 * VIEW * d, SIZE * VIEW); out.push({ s: sketch, x: c.x, y: c.y, r: c.r, fade }); }
    return out;
  };

  // ——— picture ———
  /** While something moves, a very large window is drawn with fewer pixels, so that growth and pointer keep pace. */
  const MOST = 5.4e6; let still = true, calm = 0, iced = "";
  const fitCanvas = () => { const most = still ? 1 : Math.sqrt(MOST / (innerWidth * innerHeight)) / Math.min(devicePixelRatio, 2), d = Math.min(devicePixelRatio, 2) * Math.min(1, most), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } return d; };
  const paint = () => { fitCanvas(); painter.draw(sim, canvas.width, canvas.height, look()); };
  // A change shows in two beats: the lost ice melts back to the ring, then the new ice grows out from it.
  const MELT = 320, GROW = () => intro() ? 2800 : 1000, FLY = 620;
  /** The view moves between the field and one crystal. */
  let fly: { t0: number; a: Cam; b: Cam; into: boolean; then?: () => void } | null = null;
  const close = (): Cam => { const q = room(false), o = seat1(), z = o.fit / spot.s; return { x: spot.x - (o.x - q.x) / z, y: spot.y + (o.y - q.y) / z, z }; };
  const flake = (now: number) => { // one frame of the field
    let e = 0; const quick = calmly();
    if (fly) { const f = quick ? 1 : clamp((now - fly.t0) / FLY), g = ease(f), { a, b } = fly; cam = { z: Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * g), x: 0, y: 0 }; const h = Math.abs(a.z - b.z) < 1e-6 ? g : (1 / cam.z - 1 / a.z) / (1 / b.z - 1 / a.z); cam.x = a.x + (b.x - a.x) * h; cam.y = a.y + (b.y - a.y) * h; e = fly.into ? g : 1 - g; if (f >= 1) { const q = fly; fly = null; setMoving(false); if (q.into) { setFocus(true); q.then?.(); return ask(); } q.then?.(); } }
    else if (place() === "snow" && !quick && !drag && !over()) { const want = now - busy > 1600 ? 1 : 0; wind += (want - wind) * (want ? .02 : .2); cam.y += wind * .0003 * Math.min(40, now - last) ; }
    last = now; drawn = false; field.grow();
    if (hunt) { if (place() !== "draw") rest(); else { hunt.step(6); if (now - hunted > 8000 && !over()) { const b = best(hunt.best); rest(); setHits(b); b.forEach((m) => field.want(m.sky, { ms: 1800 })); } } }
    else if (now - drawnAt > 2600 && place() === "draw" && !fly) seek();
    const d = fitCanvas(), w = canvas.width, h = canvas.height, q = room(), one = room(true), pen = place() === "draw" && !fly && size() ? sketched(now, d) : [], all = spots(box()).filter((s) => !fly || s.key !== spot.key), mine = fly ? [spot] : [], first = !cells++;
    const list = [...all, ...mine].map((s) => ({ s, g: field.want(s.sky, { wait: place() === "snow" ? first && !start.detail ? 200 + Math.hypot(onto(s).x - q.x, onto(s).y - q.y) * 3.2 : Math.random() * 900 : 0 }), p: onto(s) })).filter(({ s, p }) => fly && s.key === spot.key || (p.x + p.r > q.x - q.w / 2 && p.x - p.r < q.x + q.w / 2 && p.y + p.r > 0 && p.y - p.r < q.y + q.h / 2));
    const near = (s: Spot) => fly && s.key === spot.key, m = Math.max(innerWidth, innerHeight) / 2;
    field.draw(list.map(({ s, g, p }) => ({ g, px: (near(s) ? one.fit : p.r) * 2 * VIEW * d, spot: near(s) ? [(one.x - innerWidth / 2) / m, (innerHeight / 2 - one.y) / m, one.fit * VIEW / m] as [number, number, number] : undefined, pure: pure() })), light(), 2.6e6);
    painter.field(w, h, LIGHTS[light()], [...pen.map((k) => ({ c: k.s.card!, x: k.x * d, y: h - k.y * d, half: k.r * VIEW * d, rot: 0, fade: k.fade })), ...list.filter(({ g }) => g.card && g.seed).map(({ s, g, p }) => ({ c: g.card!, x: p.x * d, y: h - p.y * d, half: p.r * VIEW * d, rot: s.rot * (near(s) ? 1 - e : 1), fade: near(s) ? 1 : 1 - e }))]);
    setNames(fly || cam.z < 42 ? [] : list.filter(({ s }) => s.name).map(({ s, p }) => ({ name: s.name!, x: p.x, y: p.y + p.r * 1.04 })));
    canvas.dataset.field = `${list.filter(({ g }) => !field.moving(g)).length}/${list.length}`; canvas.dataset.grown = ""; ask();
  };
  let last = 0, cells = 0; const calmly = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = () => {
    asked = 0; if (open() === "science") return; const now = performance.now(); snowfall(now); if (!focus() && !filming()) return flake(now);
    if (!done && sim.grow(weather(sky(), SIZE), offer() ? 5 : 11)) { done = true; setDry(sim.radius < SIZE); sim.file(pack(sky())); }
    if (filming()) return; let rest = true;
    if (!playing) { const t = now - turned, f = clamp(t / MELT), g = clamp((t - MELT * .8) / GROW()); melt = f < 1 ? low + (tall - low) * (1 - f * f) : 0; until = g < 1 ? low + (SIZE + 4 - low) * g : 1e9; rest = done && g >= 1;
      const o = offer(); if (o) { const f = calmly() ? 1 : clamp((now - o.t0) / 520); bare = o.from + (ringAt(o.k) - o.from) * ease(f); if (f < 1) rest = drawn = false; } until = Math.min(until, bare); }
    if (rest && done && !playing && intro() && !leaving) leaving = window.setTimeout(() => { if (intro() && focus()) { out(); setIntro(false); } }, knows().includes("ice") ? 900 : 4500); // a first visit has time to touch the crystal
    if ((bench() || rest && done) && !playing && !intro() && !like().length) { const all = bench() ? ladder() : kin(sky()); field.quit(asked1.filter((k) => !all.some((q) => pack(q) === pack(k)))); asked1 = all; all.forEach((k) => { field.want(k, { ms: 1800 }); }); setLike(all); }
    const busy1 = !offer() && like().some((k, i) => boxes[i]?.dataset.is !== `${pack(k)}.${light()}.0`); if (offer() || busy1 && !playing) preview();
    canvas.dataset.grown = rest && done ? "1" : ""; iced = rest && done && !playing ? `${pack(sky())}.${bare}.${sim.held}` : ""; still = rest && done && !!offer(); if (!rest || !done || !drawn) { paint(); drawn = rest && done; } clearTimeout(calm);
    if (!rest || !done || offer() || busy1) ask(); else calm = window.setTimeout(() => { if (asked || filming() || playing || !focus()) return; still = true; paint(); }, 160);
  };
  createEffect(() => { intro(); light(); pure(); mode(); if (open() !== "science" && field) stir(); }); // what a still crystal is drawn with
  let low = 0, drawn = false, leaving = 0;
  /** Crystals like the one on the screen, offered when it is done. */
  const [like, setLike] = createSignal<Sky[]>([]); let asked1: Sky[] = [];
  /** In scientist mode: every setting, turned down and up. All other settings stay. */
  const lab = () => mode() === "cloud", bench = () => lab() && (!small() || deep()), STEPS = [-.3, -.15, .15, .3], rowsOf = () => !bench() ? [] : small() ? [dial()] : DIALS.map((_, i) => i);
  const ladder = () => rowsOf().flatMap((d) => STEPS.map((by) => other(sky(), "cloud", d, by * (d > 1 ? 1.7 : 1))));
  const ask = () => { asked ||= requestAnimationFrame(frame); }, stir = () => { drawn = false; ask(); };
  /** Grow what changed after `at`. A crystal that was finished before is there at once, or shows its new part growing. */
  const regrow = (at: number, show = false, cut = 1e9) => { // `cut`: ice further out than this has melted already
    stop(); const rho = weather(sky(), SIZE)(2).rho, was = Math.min(sim.held > sim.radius ? SIZE : sim.radius, until);
    if (sim.recall(pack(sky()), at, rho)) { turned = show ? performance.now() - MELT : -1e9; low = Math.min(at, cut); } else if (sim.turn(at, rho)) { turned = performance.now() - (cut < at + 14 ? MELT : 0); low = Math.min(at, cut); tall = Math.min(was, cut); }
    done = false; canvas.dataset.grown = ""; stir();
  };
  const stop = () => { if (playing) cancelAnimationFrame(playing); playing = 0; until = 1e9; };
  const replay = (ms = 4200, each?: () => void) => new Promise<void>((ok) => {
    stop(); const t0 = performance.now();
    const go = (t: number) => { const f = (t - t0) / ms; until = f >= 1 ? 1e9 : 3 + Math.max(0, f) ** .8 * SIZE; each ? each() : paint(); if (f < 1) playing = requestAnimationFrame(go); else { playing = 0; ok(); stir(); } };
    playing = requestAnimationFrame(go);
  });
  /** Small snow falls in front of everything. It is one layer of dots and changes nothing below it. */
  const DOTS = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), d: .25 + Math.random() ** 2 * .75, p: Math.random() * 7 }));
  let blown = 0; const snowfall = (now: number) => {
    const c = flurry.getContext("2d")!, w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, 2), dt = Math.min(50, now - blown); blown = now; if (flurry.width !== w * d || flurry.height !== h * d) { flurry.width = w * d; flurry.height = h * d; } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); if (filming()) return;
    c.fillStyle = LIGHTS[light()].name === "Paper" ? "#9dbbd4" : "#fff"; const zoom = focus() ? .5 : 1;
    for (const q of DOTS) { q.y += dt * .000035 * (.5 + q.d) * zoom; if (q.y > 1.02) { q.y = -.02; q.x = Math.random(); } const x = ((q.x + Math.sin(now * .0003 + q.p) * .012 - cam.x * cam.z * q.d * .25 / w) % 1 + 1) % 1; c.globalAlpha = (.12 + .4 * q.d) * (focus() ? .7 : 1); c.beginPath(); c.arc(x * w, q.y * h, .7 + 1.9 * q.d, 0, 7); c.fill(); }
  };

  // ——— state ———
  const differs = (a: Sky, b: Sky) => { const i = parted(a, b); return i < 0 ? -1 : Math.max(0, i - 1) / (N - 1) * SIZE; };
  const put = (s: State, show = false) => { const at = differs(sky(), s.sky), cut = bare; shut(); setState(s); if (at >= 0) regrow(at, show, cut); else stir(); };
  const keep = () => { setPast((p) => [...p.slice(-99), state()]); setNext([]); };
  const change = (s: Partial<State>, show = false) => { keep(); put({ ...state(), ...s }, show); };
  const undo = () => { const s = past().at(-1); if (!s) return; track("action", "undo"); setNext((n) => [...n, state()]); setPast((p) => p.slice(0, -1)); put(s); };
  const redo = () => { const s = next().at(-1); if (!s) return; track("action", "redo"); setPast((p) => [...p, state()]); setNext((n) => n.slice(0, -1)); put(s); };
  const link = () => {
    if (open() === "photos" || open() === "science") return Link.write(open(), light(), open() === "science" ? scene() : ""); if (focus() && !intro()) return Link.write(pack(sky()), light(), state().photo || ""); const p = place(), q = room();
    if (p === "kept") return Link.write(p, light(), "", held()); if (p === "vary") return Link.write(p, light(), from?.k ?? 0, vary.map((v) => pack(v.sky)));
    if (p === "draw") return Link.write(p, light(), strokes().length, [...strokes().map(Link.inkOut), ...hits().map((m) => pack(m.sky))]);
    if (p !== "snow") return Link.write(p, light()); const c = intro() ? { ...whole(), x: spot.x, y: spot.y } : fly ? fly.b : cam, near = spots(box(c)).filter((v) => swaps.has(v.key)).slice(0, 12); return Link.write(p, light(), Link.eye(c.x, c.y, c.z, q.w, q.h, which()), near.map((v) => `${v.key}=${pack(v.sky)}`));
  };
  const mark = () => { const h = link(); if (h !== location.hash) history.replaceState(history.state, "", h); };
  createEffect(() => { if (size()) mark(); }); setInterval(() => { if (size() && !focus() && !open() && place() === "snow" && !document.hidden) mark(); }, 1500); // the storm moves on its own
  /** Puts everything back that a link holds. */
  const open1 = () => {
    const q = room(), p = start.what; cam = whole();
    if (p === "snow") { const c = Link.look(start.detail, q.w, q.h); if (c) { same(c.storm); cam = { x: c.x, y: c.y, z: c.z }; busy = performance.now() + 6000; } for (const t of start.parts) { const [k, v] = t.split("="), one = unpack(v ?? ""); if (one) swaps.set(k, one); } }
    if (p === "kept") { const all = Link.skies(start.parts).map(pack), mine = kept(); if (all.length && all.join() !== mine.join()) setGuest(all); cam = whole(); }
    if (p === "draw") { const n = +start.detail || 0; setStrokes(start.parts.slice(0, n).map(Link.inkIn)); setHits(Link.skies(start.parts.slice(n)).map((k) => ({ sky: k, score: 1 }))); }
    if (p === "vary") { const [b, ...ends] = Link.skies(start.parts); if (b) { from = { sky: b, k: clamp(+start.detail || 6, 1, N - 3) }; vary = four(b, ends); cam = whole(); } else setPlace("snow"); }
    if (intro() || start.one) { // the crystal has a place in the storm, so that the way back leads to its neighbors
      const X = Math.round((Math.random() - .5) * 400), Y = Math.round((Math.random() - .5) * 400), s = storm({ x0: X - 4, y0: Y - 4, x1: X + 4, y1: Y + 4 }).sort((a, b) => Math.hypot(a.x - X, a.y - Y) - Math.hypot(b.x - X, b.y - Y))[0];
      spot = { ...s, key: `s${s.key}`, sky: sky() }; swaps.set(spot.key, sky()); cams.snow = { x: spot.x, y: spot.y, z: whole().z };
    }
  };
  const four = (base: Sky, ends: Sky[]): Spot[] => [{ key: `v${base.branch.join()}`, sky: base, x: 0, y: 0, s: .8, rot: 0 }, ...ends.map((e, i) => ({ key: `v${pack(e)}`, sky: e, x: (i & 1 ? 1 : -1) * (small() ? 1.1 : 2.45), y: (i & 2 ? -1 : 1) * (small() ? 2 : 1.12), s: 1, rot: 0 }))];
  createEffect(() => localStorage.setItem("snow-kept", JSON.stringify(kept())));
  const isKept = (k: Sky) => kept().includes(pack(k)), hold = (k: Sky) => { const p = pack(k); track("action", kept().includes(p) ? "unkeep" : "keep", nameOf(k)); setKept((a) => a.includes(p) ? a.filter((x) => x !== p) : [...a, p]); };
  /** Lift one moment of a curve, and the moments beside it with it. */
  const lift = (base: number[], t: number, by: number, wide: number) => base.map((v, i) => { const d = (i / (N - 1) - t) / wide; return clamp(v + by * Math.exp(-d * d)); });

  // ——— between the field and one crystal ———
  const enter = (s: Spot, photo = 0, more = false) => {
    brief = false; cancelAnimationFrame(gliding); setEye(goal = HOME); history.pushState({ in: true }, "", location.hash); const g = field.get(s.sky); setOver(null); setOpen(""); if (!more) { setPast([]); setNext([]); } else keep(); cams[place()] = cam; spot = s;
    setState({ sky: s.sky, photo }); const rho = weather(s.sky, SIZE)(2).rho; stop(); melt = 0; bare = 1e9;
    if (g?.seed?.done) { sim.lend(pack(s.sky), g.seed.leaf); sim.recall(pack(s.sky), 0, rho); turned = -1e9; } else if (g?.seed) { field.bed.show(g.seed); sim.take(g.seed); turned = -1e9; } else { sim.held = 0; sim.seed(rho); turned = performance.now() + FLY - MELT; low = 3; tall = 3; }
    done = false; canvas.dataset.grown = ""; history.replaceState({ in: true }, "", `#${pack(s.sky)}.${light()}${photo ? `.${photo}` : ""}`); fly = { t0: performance.now(), a: cam, b: close(), into: true }; setMoving(true); ask();
  };
  const leave = () => { if (history.state?.in) history.back(); else out(); };
  const out = (to: Place = place(), cam1?: Cam) => {
    if (!focus() || filming()) return; brief = intro(); stop(); shut(); setRing(0); const was = focus(); if (to !== place()) setPlace(to);
    if (done) field.adopt(sky(), sim.leaf[sim.at]); if (!cam1) swaps.set(spot.key, sky()); spot = { ...spot, sky: sky() }; relight(); setFocus(false); cam = close(); busy = performance.now(); fly = was ? { t0: performance.now(), a: cam, b: cam1 ?? cams[place()] ?? whole(), into: false } : null; setMoving(!!fly); ask();
  };
  /** Bentley's photos light the ice as he did, until a person leaves the crystal or picks a light. */
  let lamp: number | null = null; const relight = () => { if (lamp !== null) setLight(lamp); lamp = null; };
  /** Each view and each page is a step of the browser's Back button. */
  const step = (page = false) => { clearTimeout(leaving); setIntro(false); history.pushState({ page }, "", location.hash); };
  const turnPage = (p: "photos" | "science") => { if (open() === p) return shutPage(); track("view", p); step(true); shut(); setOver(null); setOpen(p); }, shutPage = () => { if (history.state?.page) history.back(); else setOpen(""); };
  const go = (p: Place, own = true) => {
    if (own && (p !== place() || paged())) { track("view", p); step(); }
    if (p === "kept") setGuest(null);     setOpen(""); setOver(null); if (focus()) { if (p === place()) return own ? leave() : out(); const c = cams[p]; out(); fly = null; setMoving(false); setPlace(p); cam = c ?? whole(); } else { cams[place()] = cam; if (p === place()) { fly = { t0: performance.now(), a: cam, b: whole(), into: false }; return ask(); } fly = null; setMoving(false); setPlace(p); cam = p === "snow" ? cams[p] ?? whole() : whole(); }
    setSize((n) => n + 1); if (p !== "snow") cam = whole(); // the sidebar of a phone has another height now
    if (p !== "vary") field.halt(); ask();
  };
  /** Keep the crystal up to moment `k`, and grow four other endings of it side by side. */
  const vary4 = (base: Sky, k: number) => {
    track("action", "four_endings");
    const old = vary.map((v) => pack(v.sky)); let ends = endings(base, k); for (let n = 0; n < 9 && ends.some((e) => old.includes(pack(e))); n++) ends = endings(base, k); // no ending twice in a row
    const at = k / (N - 1) * SIZE, m = focus() ? sim.before(at) : undefined; from = { sky: base, k }; field.halt();
    ends.forEach((e) => { const g = field.want(e, { from: m, low: at, ms: 2600 }); g.born = performance.now() + (focus() ? FLY : 0); });
    vary = four(base, ends);
    if (focus()) { if (place() !== "vary") { swaps.set(spot.key, sky()); origin = { place: place(), spot: { ...spot, sky: sky() } }; } spot = vary[0]; setPlace("vary"); const c = whole(); if (history.state?.in) history.replaceState(null, ""); out("vary", c); } else { mark(); ask(); }
  };

  /** Where the first crystal of the four endings lies. To zoom out of them leads back to it. */
  let origin: { place: Place; spot: Spot } = { place: "snow", spot };
  const home = () => { const c = cams[origin.place]; setOver(null); setPlace(origin.place); field.halt(); spot = origin.spot; const b = c ?? { ...whole(), x: spot.x, y: spot.y }; cam = { x: spot.x, y: spot.y, z: b.z * 1.7 }; busy = performance.now(); fly = { t0: performance.now(), a: cam, b, into: false }; ask(); };

  /** The buttons of a crystal lie below it, and below its name. At the lower edge of the window they lie above it. */
  const below = (o: { s: Spot; x: number; y: number; r: number }) => { const q = room(), gap = o.s.name && cam.z >= 42 ? o.r * .04 + 24 : 5, up = o.y + o.r + gap + 42 > q.y + q.h / 2; return { left: `${clamp(o.x, q.x - q.w / 2 + 62, q.x + q.w / 2 - 62)}px`, top: `${up ? o.y - o.r - 43 : o.y + o.r + gap}px`, "--gap": `${up ? 5 : gap}px` }; };

  // ——— pointer on the field ———
  let drag: { x: number; y: number; far: boolean; v: [number, number]; t: number } | null = null; const fingers = new Map<number, [number, number]>();
  const zoom = (x: number, y: number, by: number) => { const q = room(), { lo, hi } = zooms(), z = clamp(cam.z * by, lo, hi); cam = { z, x: cam.x + (x - q.x) * (1 / cam.z - 1 / z), y: cam.y - (y - q.y) * (1 / cam.z - 1 / z) }; busy = performance.now(); };
  const see = (x: number, y: number) => { const s = under(x, y), p = s && onto(s); setOver(s && p ? { s, ...p } : null); };
  /** Zoom out stops when the whole crystal is in view. To go on to the snow, a person has to stop, then push again. The crystal gives a little under the push. */
  const PUSH = 220, REST = 250; let push = { t: 0, free: false, sum: 0 }, spring = 0;
  const wheel1 = (e: WheelEvent) => {
    if (intro()) { if (e.deltaY > 30) leave(); return; } const now = performance.now(); if (now - push.t > REST) push = { t: 0, free: !moved(), sum: 0 }; push.t = now; clearTimeout(spring);
    if (e.deltaY < 0 || eye().z > 1) return zoom1(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? .012 : .0032)));
    if (!push.free) { if (moved() && !push.sum) { push.sum = 1; glide(); } return; } if (offer()) return;
    push.sum += Math.min(e.deltaY * (e.ctrlKey ? 5 : 1), 110); if (push.sum >= PUSH) return leave(); aimAt(1 - .1 * push.sum / PUSH, 0, 0); spring = window.setTimeout(glide, REST);
  };
  const wheel = (e: WheelEvent) => { e.preventDefault(); if (filming() || fly) return; if (focus()) return wheel1(e); if (place() === "draw") return; if (place() === "vary" && e.deltaY > 0 && cam.z < whole().z * .82) return home(); zoom(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? .012 : .0032))); see(e.clientX, e.clientY); };
  const down = (e: PointerEvent) => {
    if (e.button || filming() || fly) return; if (open()) return void setOpen(""); if (focus()) stop();
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, far: false, v: [0, 0], t: performance.now() }; else if (drag) drag.far = true;
  };
  const move = (e: PointerEvent) => {
    if (filming() || fly) return; busy = performance.now(); const was = fingers.get(e.pointerId), one = focus(); if (one && (!drag || !was)) return hover(e);
    if (!drag || !was) return void (e.pointerType !== "touch" && see(e.clientX, e.clientY));
    if (fingers.size === 2 && place() !== "draw") { const o = [...fingers].find(([i]) => i !== e.pointerId)![1], d0 = Math.hypot(was[0] - o[0], was[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); (one ? zoom1 : zoom)((e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2, d1 / Math.max(1, d0)); }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.far = true; setOver(null); if (one && !offer()) setRing(0); }
    if (one) { const q = eye(); if (drag.far && !intro()) aimAt(q.z, q.x + (e.clientX - was[0]) / fingers.size, q.y + (e.clientY - was[1]) / fingers.size); } else if (drag.far && place() !== "draw") cam = { ...cam, x: cam.x - (e.clientX - was[0]) / cam.z / fingers.size, y: cam.y + (e.clientY - was[1]) / cam.z / fingers.size };
  };
  const up = (e: PointerEvent) => { fingers.delete(e.pointerId); if (!drag || fingers.size) return; const d = drag; drag = null; if (d.far || e.type === "pointercancel") return; if (focus()) return tap(e); const s = under(e.clientX, e.clientY); if (s) { track("view", "crystal", place()); enter(s, 0, place() === "vary"); } };

  // ——— the crystal is its own timeline: click a ring, then pick what grows from there ———
  const ringAt = (k: number) => k / (N - 1) * SIZE;
  /** The moment under a point, as a step of the curves. 0 is off the crystal. */
  const moment = (x: number, y: number) => {
    const p = place1(), X = (x - p.x) / p.px, Y = (p.y - y) / p.px; if (Math.hypot(X, Y) > SIZE * 1.04) return 0;
    const a = Math.PI / 6, [u, v] = fold(X * Math.cos(a) + Y * Math.sin(a), -X * Math.sin(a) + Y * Math.cos(a)), i = Math.round(u);
    return clamp(Math.round((sim.froze(i, Math.min(Math.round(v), i >> 1)) || u) / SIZE * (N - 1)), 1, N - 3);
  };
  const point = (x: number, y: number) => { const k = moment(x, y); setRing(k && ringAt(k)); stir(); return k; };
  const hover = (e: PointerEvent) => { if (playing || offer() || e.pointerType === "touch") return; if (!point(e.clientX, e.clientY)) sun = [clamp((e.clientX / innerWidth - .5) * 1.6, -.8, .8), .8 - e.clientY / innerHeight * .9]; };
  /** A click that was no drag. Off the ice it closes the offer, then brings the crystal back to its place, then leaves it. */
  const tap = (e: PointerEvent) => { const k = point(e.clientX, e.clientY); if (k) { track("view", "regrow"); shut(false); ask4(k, e.clientX, e.clientY); } else if (offer()) shut(); else if (moved()) glide(); else leave(); };
  createEffect(() => { state(); focus(); mode(); dial(); deep(); setLike([]); boxes.forEach((c) => { delete c.dataset.on; }); ask(); }); createEffect(() => { state(); focus(); setDry(false); });
  /** Close the offer. The ice that melted for it grows back. */
  const shut = (all = true) => { if (offer()) { setOffer(null); setDraft(null); field.halt(); } if (all) { if (bare < 1e9) { low = bare; bare = 1e9; turned = performance.now() - MELT; } setRing(0); stir(); } };
  /** The ice from here on melts, and each ice that can take its place is offered. All of them start to grow at once, so that each picture is what a person gets. */
  const ask4 = (k: number, x: number, y: number) => {
    const p = place1(), at = ringAt(k), m = sim.before(at); field.halt(); const all = AIRS.map((a) => ({ name: a.name, sky: brush(sky(), a, k) }));
    all.forEach((o) => { const g = field.want(o.sky, { from: m, low: at, ms: 1500 }); if (!g.seed?.done) g.born = performance.now(); }); setOffer({ k, x: (x - p.x) / p.px, y: (y - p.y) / p.px, all, t0: performance.now(), from: Math.min(bare, until, SIZE) }); stir();
  };
  const boxes: HTMLCanvasElement[] = [], posts: (Post & { is: string; done: boolean; at: number })[] = []; let pixels: Uint8ClampedArray<ArrayBuffer> | null = null, beat = 0;
  /** Each small picture is drawn, then asked for, and put in its box when the GPU has it. At most four are asked for at a time, the oldest first. */
  const preview = () => {
    const all = offer()?.all.map((q) => q.sky) ?? like(), n = 256; field.grow(); if (beat++ % 2) return; pixels ??= new Uint8ClampedArray(n * n * 4); const todo: { i: number; at: number; ask: () => void }[] = [];
    all.forEach((s, i) => {
      const c = boxes[i], g = field.want(s), drawn = offer() ? pure() : 0, key = `${pack(s)}.${light()}.${drawn}`, p = posts[i]; g.seen = performance.now(); if (!c || !g.seed) return;
      if (p?.s) { if (painter.got(p, pixels!) && p.is === key) { if (!offer()) chalk(pixels!); c.getContext("2d")!.putImageData(new ImageData(pixels!, n, n), 0, 0); c.dataset.is = p.done ? key : ""; if (p.done || g.seed.radius > 12) c.dataset.on = "1"; } return; }
      if (c.dataset.is !== key) todo.push({ i, at: p?.is === key ? p.at : 0, ask: () => { const on = field.moving(g); field.draw([{ g, px: 230, pure: drawn }], light(), 0, true); if (g.card?.n === n) posts[i] = { ...painter.post(g.card, p), is: key, done: !on, at: performance.now() }; } });
    });
    todo.sort((a, b) => a.at - b.at).slice(0, Math.max(0, 4 - all.filter((_, i) => posts[i]?.s).length)).forEach((q) => q.ask());
  };
  const take = (s: Sky, action: string, item?: string) => { track("action", action, item); const g = field.get(s); if (g?.seed?.done) sim.lend(pack(s), g.seed.leaf); change({ sky: s }, true); };

  // ——— the same weather as two curves, from the center (below) to the tips (above) ———
  const H = 640, Y = (i: number) => H - 8 - i / (N - 1) * (H - 16);
  const Lane = (q: { of: "branch" | "web" | number; w: number; pad: number; tip: string }) => {
    const get = (k: Sky) => typeof q.of === "number" ? labOf(k, "cloud").c[q.of] : k[q.of], set = (k: Sky, c: number[]): Sky => { if (typeof q.of !== "number") return { branch: k.branch, web: k.web, [q.of]: c.map(snap) }; const l = labOf(k, "cloud"); return skyOf({ kind: l.kind, c: l.c.map((v, d) => d === q.of ? c : v) }); };
    const top = typeof q.of === "number" ? DIALS[q.of].top ?? 1 : 1, x = (v: number) => q.pad + Math.min(1, v / top) * (q.w - 2 * q.pad), all = createMemo(() => { const k = shown(); return k ? get(k) : null; }), pts = createMemo(() => all()?.map((v, i) => [x(v), Y(i)] as const) ?? []), line = () => pts().map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L");
    let el!: SVGSVGElement; const curve = typeof q.of === "number" ? DIALS[q.of].name : q.of;
    const when = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return clamp((b.bottom - e.clientY) / b.height * H - 8, 0, H - 16) / (H - 16); };
    const down = (e: PointerEvent) => { // draw the curve. The crystal shows what will go, and changes on release
      if (e.button || filming() || !alone()) return; shut(); el.setPointerCapture(e.pointerId); let last = -1;
      const move = (f: PointerEvent) => {
        const b = el.getBoundingClientRect(), v = top * clamp(((f.clientX - b.left) / b.width * q.w - q.pad) / (q.w - 2 * q.pad)), i = Math.round(when(f) * (N - 1)), d = draft() ?? sky(), c = [...get(d)], from = last < 0 ? i : last, was = last < 0 ? v : c[from];
        for (let k = Math.min(from, i); k <= Math.max(from, i); k++) c[k] = from === i ? v : was + (v - was) * (k - from) / (i - from);
        last = i; const to = set(d, c); setDraft(to); setAim(Math.max(4, i / (N - 1) * SIZE)); setRing(Math.max(4, differs(sky(), to))); stir();
      };
      const end = (on: boolean) => { const d = draft(); el.onpointermove = el.onpointerup = el.onpointercancel = null; setDraft(null); setAim(0); setRing(0); stir(); if (on && d && differs(sky(), d) >= 0) { track("action", "curve", curve); change({ sky: d }); } };
      move(e); el.onpointermove = move; el.onpointerup = () => end(true); el.onpointercancel = () => end(false);
    };
    const over = (e: PointerEvent) => { if (!draft() && alone() && !offer()) { setRing(Math.max(4, when(e) * SIZE)); stir(); } };
    return <svg ref={el} class={`lane ${typeof q.of === "number" ? "dial" : q.of}`} classList={{ off: !focus() }} viewBox={`0 0 ${q.w} ${H}`} preserveAspectRatio="none" style={{ width: `${q.w}px` }} tabindex={focus() ? 0 : -1} role="application" aria-label={`${q.tip}. Up and down pick a moment, left and right change it.`} onPointerDown={down}
      onKeyDown={(e) => { const x = { ArrowUp: 1, ArrowDown: -1 }[e.key], v = { ArrowRight: .06, ArrowLeft: -.06 }[e.key]; if ((!x && !v) || filming() || !focus()) return; e.preventDefault(); const i = clamp(Math.round((ring() || SIZE / 2) / SIZE * (N - 1)) + (x ?? 0), 0, N - 1); if (v && !e.repeat) track("action", "curve", curve); if (v) change({ sky: set(sky(), lift(get(sky()), i / (N - 1), v, .06).map((c) => Math.min(c, top))) }); setRing(Math.max(4, i / (N - 1) * SIZE)); stir(); }} onPointerMove={over} onPointerLeave={() => { if (!draft() && !offer() && focus()) { setRing(0); stir(); } }}>
      <Show when={q.of === "branch"}><path class="marks" d={AIRS.slice(0, 4).map((a) => `M${x(a.b)} 0V${H}`).join("")} /></Show>
      <Show when={pts().length}><path class="fill" d={`M0 ${Y(0)}L${line()}L0 ${Y(N - 1)}Z`} /><path class="line" d={`M${line()}`} /><Show when={focus()}><path class="dots" d={pts().filter((_, i) => i % 3 === 1).map(([a, b]) => `M${a} ${b}h0`).join("")} /></Show></Show>
      <Show when={ring() && focus()}><path class="now" d={`M0 ${Y((aim() || ring()) / SIZE * (N - 1))}H${q.w}`} /></Show>
    </svg>;
  };

  /** One picture: the crystal with one setting changed. It is empty at the end of the range. */
  const Rung = (q: { r: number; i: number; d: number }) => { const at = q.r * STEPS.length, k = () => like()[at + q.i], end = () => !!k() && (pack(k()) === pack(sky()) || q.i % 3 === 0 && pack(k()) === pack(like()[at + (q.i ? 2 : 1)])); return <button disabled={!k() || end()} classList={{ end: end() }} aria-label={`${DIALS[q.d].name}: ${q.i < 2 ? DIALS[q.d].less : DIALS[q.d].more}`} onClick={() => take(k(), "dial", `${DIALS[q.d].name} ${q.i < 2 ? DIALS[q.d].less : DIALS[q.d].more}`)}><canvas ref={(c) => { boxes[at + q.i] = c; }} width="256" height="256" />{end() ? <i>at its limit</i> : <Icon of="snow" />}</button>; };
  /** The value of a dial at the ring that a person points at. */
  const valueOf = (d: number) => { const s = shown(), D = DIALS[d]; const at = aim() || ring(); if (!s || !at) return ""; const c = labOf(s, "cloud").c[d]; return D.say(D.from + (D.to - D.from) * c[Math.round(at / SIZE * (N - 1))]); };

  /** Whether the crystals like this one have room beside it. Without it they lie at the lower edge. */
  /** The panel of scientist mode takes some of the room, so the crystal moves over. */
  const turn1 = (m: "artist" | "cloud") => { if (m === mode()) return; track("action", "mode", m === "cloud" ? "scientist" : m); shut(); if (!focus()) return void setMode(m); reseat(() => setMode(m)); };
  const reseat = (f: () => void) => { const a = seat1(), e = goal; f(); const q = room(true); setEye({ z: a.fit / q.fit, x: a.x - q.x, y: a.y - q.y }); glide(e); };
  const lab1 = () => bench() || small() && deep(), roomy = () => { const q = room(); return innerWidth - q.x - q.fit * .866 >= 205; };

  // ——— files ———
  const name = () => (state().photo ? `after-bentley-${state().photo}` : (nameOf(sky()) ?? "snowflake").toLowerCase().replaceAll(" ", "-"));
  const square = (n: number, k: Partial<Look>) => { canvas.width = canvas.height = n; painter.draw(sim, n, n, { light: LIGHTS[light()], pure: pure(), q: sky().branch, view: SIZE * 1.14, ...k }); };
  /** Counts a file that a person got, by its kind and the name of a crystal of ours. */
  const send = async (kind: string, given: Promise<boolean>) => { const item = state().photo ? `bentley ${state().photo}` : nameOf(sky()), ok = await given; if (ok) track("save", kind, item); return ok; };
  const picture = (alpha: boolean) => { square(3000, { alpha, view: SIZE * (alpha ? 1.03 : 1.14) }); canvas.toBlob((b) => { if (b) void send(alpha ? "png_clear" : "png", give(b, `${name()}${alpha ? "-clear" : ""}.png`)); else track("error", "save", "png"); stir(); }); setOpen(""); };
  const cut = () => { square(1600, { view: SIZE * 1.03, plain: true }); void send("svg", give(new Blob([cutFile(painter.fields(), 1600, SIZE)], { type: "image/svg+xml" }), `${name()}.svg`)); setOpen(""); stir(); };
  const movie = async () => {
    setOpen(""); shut(); setFilming(true); const n = 1080, k = { light: LIGHTS[light()], pure: pure(), q: sky().branch, view: SIZE * 1.14 }; square(n, { until: 3 });
    const end = film(canvas); await replay(4200, () => painter.draw(sim, n, n, { ...k, until }));
    const t0 = performance.now(); await new Promise<void>((ok) => { const hold = (t: number) => { painter.draw(sim, n, n, k); t - t0 < 1400 ? requestAnimationFrame(hold) : ok(); }; requestAnimationFrame(hold); });
    const [b, x] = await end(), f = `${name()}.${x}`; if (!await send("film", give(b, f))) setReady([b, f]); setFilming(false); stir();
  };
  const copy = async () => { mark(); await navigator.clipboard.writeText(location.href); track("save", "link"); setCopied(true); setTimeout(() => setCopied(false), 1400); };

  onMount(() => {
    try { gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" })!; if (!gl) throw new Error("This browser has no WebGL 2, so it cannot grow a crystal."); sim = new Sim(gl, SIZE); painter = new Painter(gl); field = new Field(gl, painter); }
    catch (e) { setFault((e as Error).message); return; }
    if (import.meta.env.DEV) (window as any).flakes = () => spots(box()).map((s) => ({ ...onto(s), says: says(s.sky), key: s.key }));
    if (import.meta.env.DEV) (window as any).ice = () => { const a = sim.read(); let h = 0; for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + Math.round(a[i] * 1e6)) | 0; return `${sim.steps}:${h}`; };
    open1(); setSize(1); sim.seed(weather(sky(), SIZE)(2).rho); turned = performance.now() - MELT; low = 3; ask(); const fit = () => { setSize((n) => n + 1); if (!focus() && place() !== "snow") cam = whole(); stir(); }; addEventListener("resize", fit); new ResizeObserver(() => { if (small()) fit(); }).observe(side);
    canvas.addEventListener("wheel", wheel, { passive: false });
    addEventListener("popstate", () => { const s = Link.read(location.hash); setOpen(""); if (!s.one) { const p = s.what as Place | "photos" | "science"; if (p === "photos" || p === "science") { if (focus()) out(); if (p === "science") setScene(+s.detail || 0); setOpen(p); } else if (!focus() && place() === "vary") home(); else if (focus() && place() === p || place() === "vary") out(); else if (PLACES.includes(p) && p !== place()) go(p, false); return mark(); } const photo = photoOf(s.detail); if (focus()) { if (pack(s.one) !== pack(sky()) || photo !== state().photo) { keep(); put({ sky: s.one, photo }); } } else enter({ ...spot, sky: s.one }, photo); });
    addEventListener("hashchange", () => { if (location.hash !== link()) location.reload(); }); // a link that was pasted into this tab
    for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, () => { if (small() && e === "pointerdown") clearTimeout(leaving); else setIntro(false); }, { capture: true, passive: true });
    addEventListener("pointerup", () => { if (!intro()) return; const a = seat1(); setIntro(false); if (!focus()) return; const b = room(true); setEye({ z: a.fit / b.fit, x: a.x - b.x, y: a.y - b.y }); glide(); }); // the panel of a phone opens under the crystal
    addEventListener("keydown", (e) => {
      if (filming()) return; const z = e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey);
      if (z && !focus() && place() === "draw" && !open()) { e.preventDefault(); if (strokes().length) { track("action", "undo"); drawn1(strokes().slice(0, -1)); } } else if (z && alone()) { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === "Escape") { if (paged()) shutPage(); else if (open()) setOpen(""); else if (offer()) shut(); else if (focus()) leave(); else if (place() === "vary") home(); (document.activeElement as HTMLElement)?.blur(); }
    });
    addEventListener("pointerdown", (e) => { if (open() === "save" && !(e.target as Element).closest(".saver")) setOpen(""); });
  });

  /** Says what a click does, until a person has done it once. */
  const [knows, setKnows] = createSignal<string[]>(JSON.parse(localStorage.getItem("snow-knows") ?? "[]")), learn = (t: string) => { if (!knows().includes(t)) { setKnows((a) => [...a, t]); localStorage.setItem("snow-knows", JSON.stringify(knows())); } };
  createEffect(() => { if (focus() && !intro()) learn("open"); }); createEffect(() => { if (offer()) learn("ice"); });
  const hint = () => { const tap = small() ? "Tap" : "Click"; return paged() || filming() || open() ? "" : intro() ? knows().includes("ice") ? "" : `${tap} the ice to change it` : focus() ? !bench() && !offer() && !knows().includes("ice") ? `${tap} the ice to regrow it from there` : "" : place() === "snow" && !knows().includes("open") ? `${tap} a snowflake to open it` : ""; };
  const lift1 = () => small() ? { bottom: `${size() && side.offsetHeight + 12}px` } : {}, making = () => alone() && !intro();
  const NAV = [["snow", "snow", "Snowfall"], ["draw", "pen", "Draw your own"], ["plate", "tray", "Gallery"], ["kept", "keep", "Saved"]] as const;
  /** The offer opens away from the center of the crystal, so that the ice that stays is in view. */
  const near = () => { const q = seat1(), at = offer()!, o = { k: at.k, x: q.x + at.x * q.fit / SIZE, y: q.y + at.y * q.fit / SIZE }, w = 476, h = 156, l = small() ? 0 : side.offsetWidth, r = ringAt(o.k) * q.fit / SIZE + 42; const x = clamp(o.x - w / 2, l + 12, Math.max(l + 12, innerWidth - 12 - w)); return small() ? {} : { "--tip": `${clamp(o.x - x, 16, w - 16)}px`, left: `${x}px`, top: `${clamp(o.y < q.y ? Math.min(o.y - 22, q.y - r) - h : Math.max(o.y + 22, q.y + r), 12, innerHeight - 12 - h)}px` }; };
  return <main data-place={focus() ? "one" : place()} data-light={LIGHTS[light()].name} style={{ "--back": LIGHTS[light()].sky[1], "--sky0": LIGHTS[light()].sky[0] }} classList={{ filming: filming() }}>
    <canvas ref={canvas} class="ice" classList={{ on: focus() ? !!ring() : !!over(), pan: focus() ? !ring() : !over() }} aria-label={focus() ? `A snow crystal: ${says(sky())}` : "A field of snow crystals"} onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (offer() || (e.relatedTarget as Element)?.closest?.(".tag")) return; setRing(0); setOver(null); if (focus()) stir(); }} />
    <canvas ref={flurry} class="flurry" aria-hidden="true" />
    <Show when={fault()}><p class="fault">{fault()}</p></Show>
    <Show when={!focus()}><For each={names()}>{(n) => <span class="name" classList={{ dark: LIGHTS[light()].name === "Paper" }} style={{ transform: `translate(${n.x}px, ${n.y}px) translateX(-50%)` }}>{n.name}</span>}</For></Show>
    <Show when={!focus() && over()}>{(o) => <div class="tag" style={below(o())} onPointerLeave={(e) => { if (e.relatedTarget !== canvas) setOver(null); }}>
      <Btn of="keep" tip={isKept(o().s.sky) ? "Remove from Saved" : "Save"} lit={isKept(o().s.sky)} on={() => hold(o().s.sky)} /><Btn of="play" tip="Watch it grow" on={() => { track("action", "play"); field.again(o().s.sky); }} /><Show when={place() === "snow"}><Btn of="again" tip="Another one here" on={() => { track("action", "another"); const s = { ...o().s, sky: chance() }; swaps.set(s.key, s.sky); field.want(s.sky, { ms: 3600 }); setOver({ ...o(), s }); }} /></Show></div>}</Show>
    <Show when={!focus() && place() === "kept" && !held().length}><p class="none"><Icon of="keep" /><b>Nothing saved yet</b><span>Open a crystal, then press this bookmark.</span></p></Show>
    <Show when={!focus() && place() === "vary"}><div class="more" style={lift1()}><Btn of="back" tip="Back to the crystal" on={home}>Back</Btn><Btn of="again" tip="Four more endings" on={() => from && vary4(from.sky, from.k)}>Four more</Btn></div></Show>
    <Show when={size() && !focus() && !moving() && place() === "draw" && !open()}><Pad /><Show when={over()}>{(o) => <svg class="traced" viewBox="-1 -1 2 2" style={{ left: `${o().x}px`, top: `${o().y}px`, width: `${o().r * 2}px` }}><path class="ink" d={inked(strokes().map((s) => s.map(([x, y]) => { const k = drawing(strokes()).scale; return [x * k, y * k] as [number, number]; })))} /></svg>}</Show></Show>
    <Show when={!bench() && focus() && state().photo}>{(n) => <figure class="print"><img src={print(n())} alt={`Photo of a snow crystal, No. ${n()}`} /><figcaption>Wilson Bentley’s No. {n()}<Btn of="close" tip="Take it down" on={() => { track("action", "photo_hide"); change({ photo: 0 }); }} /></figcaption></figure>}</Show>
    <Show when={focus() && !intro() && !filming() && !offer() && !draft() && !open() && !lab1() && like().length}><section class="like" classList={{ slim: !roomy(), away: moved() }} style={roomy() ? { right: `${innerWidth - room().x + room().fit * .866 + 18}px` } : small() ? { bottom: `${size() && side.offsetHeight + 8}px` } : {}} aria-label="More like this"><h2>More like this</h2><div><For each={like()}>{(k, i) => <button aria-label={`Like this one, ${i() + 1}`} onClick={() => take(k, "more_like_this")}><canvas ref={(c) => { boxes[i()] = c; }} width="256" height="256" /></button>}</For></div></section></Show>
    <Show when={focus() && !intro() && !filming() && !open() && size() && bench()}><section class="rungs" classList={{ busy: !!draft() || !!offer(), tall: !small() }} style={small() ? { bottom: `${size() && side.offsetHeight + 6}px` } : { "--tile-size": `${tiles().t}px` }} aria-label="This crystal with one setting changed">
      <For each={rowsOf()}>{(d, r) => <div class="rung"><p><b>{DIALS[d].name}</b> <em>{DIALS[d].what}</em></p><span>{small() ? "←" : "↑"} {DIALS[d].less}</span><i class="now">now</i><span>{DIALS[d].more} {small() ? "→" : "↓"}</span><For each={STEPS}>{(_, i) => <Rung r={r()} i={i()} d={d} />}</For></div>}</For></section></Show>
    <Show when={!focus() && place() === "kept" && guest()}><div class="more" style={lift1()}><Btn of="keep" tip="Save these too" on={() => { setKept((a) => [...new Set([...a, ...guest()!])]); setGuest(null); }}>Save these too</Btn></div></Show>
    <Show when={size() ? offer() : null}>{(o) => <svg class="out" aria-hidden="true" style={{ left: `${seat1().x}px`, top: `${seat1().y}px` }}><For each={[30, 90, 150, 210, 270, 330]}>{(a) => <g transform={`rotate(${a}) translate(${ringAt(o().k) * seat1().fit / SIZE + 12} 0)`}><path d="M0-7l7 7-7 7M9-7l7 7-7 7" /></g>}</For></svg>}</Show>
    <Show when={ready()}>{(f) => <div class="more" style={lift1()}><Btn of="save" tip="Save the film" on={() => { void send("film", give(...f())); setReady(null); }}>Save the film</Btn></div>}</Show>
    <Show when={offer()}>{(o) => <section class="offer" classList={{ below: o().y >= 0 }} aria-label="Choose how it regrows" style={near()}><h2>Choose how it regrows</h2>
      <For each={o().all}>{(a, i) => <button onPointerEnter={() => setDraft(a.sky)} onPointerLeave={() => setDraft(null)} onFocus={() => setDraft(a.sky)} onClick={() => take(a.sky, "regrow", a.name)}><canvas ref={(c) => { boxes[i()] = c; }} width="256" height="256" />{a.name}</button>}</For>
      <button class="four" onClick={() => vary4(sky(), o().k)}><Icon of="again" /><span>Grow four random endings<i> side by side</i></span></button></section>}</Show>
    <Show when={size() && !(small() && focus() && !intro()) && hint()}>{(t) => <p class="hint" classList={{ night: night() }} style={small() ? { bottom: `${size() && side.offsetHeight + 12}px` } : {}}>{t()}</p>}</Show>
    <aside class="side" classList={{ open: focus() && !intro(), deep: deep(), bench: bench() }} ref={side} aria-label="Controls">
      <header class="title"><b>Snow Studies</b><span>Open one. Make it yours.</span></header>
      <nav><For each={NAV}>{([p, icon, label]) => <Show when={p !== "kept" || kept().length || place() === p}><button class="go" classList={{ lit: place() === p && !focus() && !paged() }} onClick={() => go(p)}><Icon of={icon} />{label}<Show when={p === "kept"}><i>{kept().length || ""}</i></Show></button></Show>}</For>
        <button class="go real" classList={{ lit: paged() }} onClick={() => paged() ? shutPage() : turnPage("photos")}><Icon of="photo" />Real snowflakes</button></nav>
      <div class="label" classList={{ bare: !shown() }}><b>{paged() ? "" : focus() ? state().photo ? `After No. ${state().photo}` : nameOf(sky()) ?? "Snowflake" : seen() ? nameOf(seen()!) ?? "Snowflake" : ""}</b><span>{alone() && dry() ? "The air is too dry for it to grow further" : small() && focus() && hint() ? hint() : shown() ? says(shown()!) : ""}</span></div>
      <div class="glass"><Show when={making()}><div class="modes"><button classList={{ lit: !lab() }} onClick={() => turn1("artist")}>Artist</button><button classList={{ lit: !!lab() }} onClick={() => turn1("cloud")}>Scientist</button></div>
        <Show when={lab()} fallback={<><div class="over"><span>Branches</span><span>Fill</span></div><div class="heads"><For each={AIRS.slice(0, 4)}>{(a, i) => <span style={{ left: `${18 + a.b * (164 - 36)}px` }}><Glyph of={i()} /></span>}</For><span style={{ left: "190px" }}><Glyph of={4} /></span></div>
          <div class="lanes"><Lane of="branch" w={164} pad={18} tip="How much it branches, from the center to the tips" /><Lane of="web" w={44} pad={6} tip="How much thin ice fills the gaps" /><span class="tips">tips</span><span class="mid">center</span></div>
          <Show when={focus() && sky().lab}><p class="aside">These curves are only close to this crystal. If you change one, all of it changes.</p></Show></>}><>
          <div class="names"><For each={DIALS}>{(d, i) => <button classList={{ lit: small() && dial() === i() }} disabled={!small()} data-tip={d.what} style={{ width: `68px` }} onClick={() => setDial(i())}>{d.name}<i>{valueOf(i())}</i></button>}</For></div>
          <div class="lanes"><For each={DIALS}>{(d, i) => <Lane of={i()} w={68} pad={8} tip={`${d.what}, from the center to the tips`} />}</For><span class="tips">tips</span><span class="mid">center</span></div>
          <p class="aside">{focus() && sky().lab?.kind !== "cloud" ? "This is the closest match in temperature, moisture and gaps. If you change it, all of the crystal changes." : "Temperatures are matched to laboratory crystals. The model itself has none."}</p></></Show></Show></div>
      <div class="tools" classList={{ off: !making() }}><Btn of="back" tip="Back (esc)" off={!making()} on={leave} /><Btn of="undo" tip="Undo" off={!alone() || !past().length} on={undo} /><Btn of="redo" tip="Redo" off={!alone() || !next().length} on={redo} /><Btn of="play" tip="Watch it grow" off={!alone()} on={() => { track("action", "play"); shut(); if (done) void replay(); }} />
        <Btn of="shape" class="phone" tip="Shape it by hand" off={!alone()} lit={deep()} on={() => { if (!deep()) track("view", "shape"); shut(); reseat(() => setDeep(!deep())); }} />
        <Btn of="keep" tip={focus() && isKept(sky()) ? "Remove from Saved" : "Save"} off={!alone()} lit={alone() && isKept(sky())} on={() => hold(sky())} />
        <div class="saver"><Btn of="save" tip="Download" off={!alone()} lit={open() === "save"} on={() => { if (open() !== "save") track("view", "save"); setOpen(open() === "save" ? "" : "save"); }} />
          <Show when={open() === "save" && focus()}><div class="menu">
            <button onClick={() => picture(false)}>Picture <i>PNG</i></button><button onClick={() => picture(true)}>No background <i>PNG</i></button><button onClick={cut}>Cut file <i>SVG</i></button><button onClick={() => void movie()}>Film of it growing <i>video</i></button>
          </div></Show></div>
        <Btn of={copied() ? "done" : "link"} tip="Copy link" on={() => void copy()} /></div>
      <div class="paint"><div class="lights"><For each={LIGHTS}>{(l, i) => <button class="light" classList={{ lit: light() === i() }} aria-label={`${l.name} light`} data-tip={l.name} style={{ background: `linear-gradient(135deg, ${l.ice[2]} 0 32%, ${l.sky[1]} 32% 60%, ${l.sky[0]} 60%)` }} onClick={() => { track("action", "light", l.name); lamp = null; setLight(i()); stir(); }} />}</For></div>
      <div class="modes look" role="group" aria-label="How the ice is drawn"><button classList={{ lit: !pure() }} aria-pressed={!pure()} onClick={() => { track("action", "ice", "realistic"); setPure(0); }}>Realistic</button><button classList={{ lit: !!pure() }} aria-pressed={!!pure()} onClick={() => { track("action", "ice", "illustration"); setPure(1); }}>Illustration</button></div></div>
    </aside>
    <Show when={paged()}><header class="tabs"><div class="modes" role="group" aria-label="Real snowflakes"><button classList={{ lit: open() === "photos" }} aria-pressed={open() === "photos"} onClick={() => { track("view", "photos"); setOpen("photos"); }}>Photos from 1902</button><button classList={{ lit: open() === "science" }} aria-pressed={open() === "science"} onClick={() => { track("view", "science"); setOpen("science"); }}>How they grow</button></div><Btn of="close" tip="Close" on={shutPage} /></header></Show>
    <Show when={open() === "science"}><Science at={scene()} on={setScene} enter={(k) => { track("view", "crystal", "science"); setOpen(""); if (focus()) change({ sky: k, photo: 0 }); else enter({ ...(under(room().x, room().y) ?? spot), sky: k }); }} /></Show>
    <Show when={open() === "photos"}><section class="tray" aria-label="Bentley's photos">
      <div class="grid"><h1>Photos by Wilson Bentley, February 1902</h1><p>His photo is on the left of each pair. On the right is the closest match that this tool grew. Open any pair to change it.</p><For each={BEST}>{(q) => <button classList={{ lit: focus() && state().photo === q.n }} onClick={() => { track("view", "crystal", `bentley ${q.n}`); const s = unpack(q.sky)!; lamp ??= light(); if (focus()) { history.pushState({ in: true }, "", location.hash); setOpen(""); setLight(lightOf("Bentley")); change({ sky: s, photo: q.n }); } else setLight(lightOf("Bentley")); if (!focus()) enter({ ...(under(room().x, room().y) ?? spot), sky: s }, q.n); }}><img src={print(q.n)} alt="His photo" width="320" height="320" /><img src={print(q.n, "-ours")} alt="Grown here" width="320" height="320" /><span>No. {q.n}</span></button>}</For>
        <div class="bio">
        <p>Bentley was a farmer in Jericho, Vermont. He photographed his first snow crystal through a microscope on 15 January 1885, when he was 19, and took more than 5,000 photos before he died in 1931. These 13 crystals fell in three storms in February 1902.</p>
        <p>He caught snow on a black tray, moved one crystal to a cold glass slide and photographed it with daylight shining through it. The background came out bright. To make it black, he copied the negative and scraped the background away with a blade, so the sharp outlines are partly his handwork.</p>
        <p>Critics objected to those edited outlines. Bentley also wrote that he tended to pick the beautiful crystals, so his photos show few of the uneven and broken ones that fall in most storms. In the 1902 paper that printed these photos, he said that no two of his 1,000 or so crystals were alike.</p></div>
        <p class="credit">From “Studies among the snow crystals during the winter of 1901-2”, Monthly Weather Review, 1902: No. 872 from Plate XVII, Nos. 889 to 900 from Plate XIX. Copies from Wikimedia Commons, cut round and turned to match.</p></div></section></Show>
  </main>;
}
render(() => <App />, document.getElementById("app")!);
