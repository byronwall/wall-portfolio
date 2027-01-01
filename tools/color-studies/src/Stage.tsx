import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { lch, css, toRgb, type Lab } from "./color.ts";
import { frameSize, size, stripsOf } from "./share.ts";
import { PRESETS, sourceOf, studyBy } from "./studies/index.ts";
import { roams, windowOf } from "./studies/prints.ts";
import { LAYOUTS, MOST, type Layout } from "./studies/survey.ts";
import type { Opt, Study } from "./study.ts";
import { reversed, targets } from "./studies/eye.ts";
import { cap, nm, picture } from "./study.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, isPrint as printed, openPreset, setPicks, canLink, cur, group, idsFor, link, model, night, open, say, setLayout, setNight, setStage, stage, tune, kept, setKept, page, setPage } from "./state.ts";
import { Icon, Pick, Switch, type IconName } from "./Controls.tsx";
import type { Out } from "./pool.ts";
import { Note } from "./Ranking.tsx";
import { byRank, canRank, idOf, inOrder } from "./ranking.ts";
import { RankButton } from "./Wall.tsx";
import { BLOG, CREDIT } from "./blog.ts";
import { track } from "../../track.ts";
import { save } from "./save.ts";
import { GradientEditor, PickOne } from "./Gradient.tsx";
import { zip } from "./zip.ts";

export function Stage() {
  const [out, setOut] = createSignal<Out>(), [busy, setBusy] = createSignal(false), [err, setErr] = createSignal(""), [did, setDid] = createSignal(""), [guess, setGuess] = createSignal<Lab[]>(), [play, setPlay] = createSignal(false), [feed, setFeed] = createSignal(false), [trying, setTrying] = createSignal(false), [box, setBox] = createSignal({ w: 800, h: 700 }), [mark, setMark] = createSignal(true), [near, setNear] = createSignal(false), [past, setPast] = createSignal<Snap[]>([]), [every, setEvery] = createSignal(false);
  const isPrint = () => printed(st().study), isSurvey = () => st().study.id === "survey";
  let cv!: HTMLCanvasElement, area!: HTMLDivElement;
  const st = () => stage()!, paged = () => page() && !st().study.own, z = createMemo(() => { const { w, h } = size(st().study, model()!, st()); return paged() ? frameSize(w, h) : { w, h }; });
  onMount(() => { const ro = new ResizeObserver(() => setBox({ w: area.clientWidth - 48, h: area.clientHeight - 48 })); ro.observe(area); const k = (e: KeyboardEvent) => { if (e.key === "Escape") return document.querySelector(":popover-open") ? undefined : play() ? setPlay(false) : near() ? setNear(false) : setStage(); if ((e.target as HTMLElement).matches("input:not([type=checkbox]),select,textarea")) return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }; addEventListener("keydown", k); document.documentElement.classList.add("staged"); onCleanup(() => { ro.disconnect(); removeEventListener("keydown", k); document.documentElement.classList.remove("staged"); }); });
  const job = () => ({ study: st().study.id, ids: idsFor(st().study), turn: st().turn, tex: st().tex, grain: st().grain, picks: st().picks, layout: st().layout, set: st().set, night: night(), framed: paged(), guess: guess(), credit: mark() ? CREDIT : undefined });
  createEffect(on(createMemo(() => st().study), () => { setGuess(); setPlay(false); setFeed(false); setTrying(false); setNear(false); setPast([]); setEvery(false); }));
  // Drags the picture inside its page. While it moves, only a small drawing is made, and the next one waits for it.
  const [drag, setDrag] = createSignal(false), moves = () => !!st().study.free?.x; let goal: Record<string, string> | undefined, idle = true, moved = false;
  const push = () => { if (goal && idle) { idle = false; tune({ set: goal }); goal = undefined; } };
  const grab = (e: PointerEvent) => {
    moved = false; if (!moves() || e.button) return; const w = windowOf(model()!, st()), at = { x: ((0.5 - w.x) / w.u) * 100, y: ((0.5 - w.y) / w.v) * 100 }, b = cv.getBoundingClientRect(), a = size(st().study, model()!, st()), W = (b.width * a.w) / z().w, H = (b.height * a.h) / z().h; cv.setPointerCapture(e.pointerId);
    const go = (v: PointerEvent) => { const dx = v.clientX - e.clientX, dy = v.clientY - e.clientY; if (!moved) { if (Math.hypot(dx, dy) < 4) return; moved = true; idle = true; track("action", "move"); snap(); setDrag(true); } const o = { ...st().set, x: String(Math.round(at.x + (dx / W) * 100)), y: String(Math.round(at.y + (dy / H) * 100)) }, q = windowOf(model()!, { ...st(), set: o }); goal = { ...o, x: String(Math.round(((0.5 - q.x) / q.u) * 100)), y: String(Math.round(((0.5 - q.y) / q.v) * 100)) }; push(); };
    const end = () => { cv.removeEventListener("pointermove", go); cv.removeEventListener("pointerup", end); cv.removeEventListener("pointercancel", end); if (moved) { idle = true; push(); setDrag(false); } }; cv.addEventListener("pointermove", go); cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  };
  createEffect(on([stage, guess, cur, () => paged() && mark(), paged, night, group, drag], () => {
    let live = true; onCleanup(() => (live = false)); setErr(""); setBusy(true); const big = z().w > 1400 ? 0.75 : 1;
    // A small one first, so a click answers at once; the full one replaces it.
    const show = (o: Out) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setOut(o); };
    if (drag()) { ask({ ...job(), frame: paged(), scale: 0.5 }).then(show, () => {}).finally(() => { idle = true; push(); }); return; }
    let full = false; ask({ ...job(), frame: paged(), scale: big }).then((o) => { full = true; show(o); if (live) setBusy(false); }, () => live && (setErr("This study could not be drawn for this picture."), setBusy(false)));
    ask({ ...job(), frame: paged(), scale: 0.25 }).then((o) => (full ? o.bmp?.close() : show(o)), () => {});
  }));
  const step = (d: number) => {
    if (isPrint()) { const l = PRESETS[sourceOf(st().study)], at = l.findIndex((p) => p.name === st().from); return openPreset(l[(Math.max(at, d < 0 ? 0 : -1) + d + l.length) % l.length]); }
    const l = inOrder(); open(l[(l.indexOf(st().study) + d + l.length) % l.length]);
  };
  const flip = (t: string) => { const p = st().picks ?? []; if (!p.includes(t) && p.length === MOST) return say("Five is the most. Take one out first."); const l = p.includes(t) ? p.filter((x) => x !== t) : [...p, t]; setPicks(l); change({ picks: l.length ? l : undefined }, "texture", t); };
  const n = () => stripsOf(st().study, model()!, st());
  const ok = (s: string) => { setDid(s); setTimeout(() => setDid((d) => (d === s ? "" : d)), 1300); };
  const file = () => `${cur()!.name}-${st().study.id}${st().tex ? "-" + st().tex : ""}${Object.entries(st().set ?? {}).map(([k, v]) => (st().study.free?.[k] ? "" : "-" + v)).join("")}`.replace(/[^\w-]+/g, "-").toLowerCase();
  const act = async (id: string, f: () => Promise<void | boolean>) => { const study = st().study.id; try { setDid(id + "…"); if ((await f()) === false) setDid(""); else { ok(id); track("save", id === "copy" ? "copy_png" : id, study); } } catch (e) { track("error", "save", id); setDid(""); say(e instanceof Error && e.message ? e.message : "That did not work."); } };
  const png = (as: "png" | "card" | "strips") => { return ask({ ...job(), scale: as === "card" ? 0.6 : 1, frame: as === "png" && paged(), as }); };
  const copyPng = () => act("copy", async () => { await navigator.clipboard.write([new ClipboardItem({ "image/png": png("png").then((o) => o.blobs[0]) })]); });
  const fitted = () => Math.min(box().w / z().w, box().h / z().h), k = () => (near() ? Math.max(1, fitted() * 1.8) : fitted());
  // The point you click stays under the pointer.
  const zoom = (e: MouseEvent) => { if (moved) return; const b = cv.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height; setNear(!near()); if (near()) area.scrollTo(u * cv.offsetWidth + 24 - (e.clientX - area.getBoundingClientRect().left), v * cv.offsetHeight + 24 - (e.clientY - area.getBoundingClientRect().top)); };
  const snap = () => { const { turn, set, tex, grain, picks } = st(); setPast([...past().slice(-59), { turn, set, tex, grain, picks }]); }, change = (p: Partial<Snap>, action: string, item?: string) => { track("action", action, item); snap(); tune(p); };
  const again = () => { const { line: _, stops: __, a: ___, ...rest } = st().set ?? {}; change({ turn: 1 + Math.floor(Math.random() * 99999), set: Object.keys(rest).length ? rest : undefined, picks: undefined }, "redraw", st().study.id); }, undo = () => { track("action", "undo"); const l = past(); tune(l.at(-1)!); setPast(l.slice(0, -1)); };
  // A print goes back to the card it was opened from.
  const base = (): Partial<Snap> => { const p = isPrint() ? PRESETS[sourceOf(st().study)].find((p) => p.name === st().from) : undefined; return { set: p?.set, tex: p?.tex, turn: p?.turn ?? 0, grain: 1, picks: undefined }; };
  const same = (a: Partial<Snap>, b: Partial<Snap>) => JSON.stringify([a.set, a.tex, a.turn, a.grain, a.picks]) === JSON.stringify([b.set, b.tex, b.turn, b.grain, b.picks]), changed = () => !same(st(), base()), reset = () => change(base(), "reset");
  const with_ = (id: string, v: string, or: string) => { const { [id]: _, ...rest } = st().set ?? {}; if (id === "n") delete rest.stops; const set = v === or ? rest : { ...rest, [id]: v }; return Object.keys(set).length ? set : undefined; };
  /** What a choice changes. Some also change a print's material, or an option they work with. */
  const picked = (q: Opt, v: string): Partial<Snap> => { const [id, ...l] = q.needs ?? [], has = st().set?.[id!] ?? "", set = with_(q.id, v, q.or ?? q.items[0][0]); return { set: id && !l.includes(has) ? { ...set, [id]: l[0] } : set, ...(q.id === "screen" ? { tex: undefined } : {}) }; }, idleOpt = (q: Opt) => (q.id === "screen" && !!st().tex) || (!!q.needs && !q.needs.slice(1).includes(st().set?.[q.needs[0]] ?? ""));
  const wears = () => byRank(st().study.wears ?? [], (t) => idOf(st().study.id, t)), some = () => (every() || wears().length <= 8 ? wears() : wears().filter((t, i) => i < (isPrint() ? 8 : 7) || t === st().tex));
  const Btn = (p: { id: string; icon: IconName; children: string; done?: string; main?: boolean; go: () => void }) => <button class="act" classList={{ main: p.main, all: p.main && !n() }} disabled={did() === p.id + "…"} onClick={p.go}><span classList={{ hide: did() === p.id }}><Icon is={p.icon} />{p.children}</span><span class="done" classList={{ show: did() === p.id }}>{p.done ?? "Saved"}</span></button>;
  const Made = () => <Show when={st().study.wears}><div class="choice" role="group" aria-label={isPrint() ? "Made of" : "Finish"}><h3>{isPrint() ? "Or made of" : "Finish"} <Show when={wears().length > 8}><button class="more" onClick={() => setEvery(!every())}>{every() ? "Show fewer" : `Show all ${wears().length + (isPrint() ? 0 : 1)}`}</button></Show></h3><div class="chips"><Show when={!isPrint()}><Chip name="As drawn" on={!st().tex} how={{ ...st(), tex: undefined }} go={() => change({ tex: undefined }, "finish", "drawn")} /></Show><For each={some()}>{(t) => <Chip name={texture(t)!.name} on={st().tex === t} how={{ ...st(), tex: t }} go={() => change({ tex: t }, "finish", t)} />}</For></div></div></Show>;
  return (
    <div class="stage" role="dialog" aria-label={st().study.name}>
      <div class="area" classList={{ near: near() }} ref={area} onClick={(e) => e.target === area && setStage()}>
        <canvas ref={cv} role="img" aria-label={`${st().study.name}. ${out()?.line ?? ""}`} classList={{ gone: play() || feed(), hand: moves() }} onPointerDown={grab} style={{ width: `${z().w * k()}px`, height: `${z().h * k()}px` }} onClick={zoom} />
        <Show when={feed() && out()}><Feed n={n()} get={() => png("strips")} /></Show>
        <Show when={play() && st().study.id === "stare"}><Stare /></Show>
        <Show when={play() && st().study.id === "memory"}><Memory done={(g) => { setGuess(g); setPlay(false); }} /></Show>
        <Show when={err()}><p class="err">{err()}</p></Show>
        
      </div>
      <aside class="ctl" aria-label={`Controls for ${st().study.name}`}>
        <div class="bar"><button class="act" onClick={() => setStage()}>‹ {isPrint() ? "All prints" : "All studies"}</button><Show when={!st().study.own}><Switch on={page()} set={(v) => { track("action", "art_page", v ? "on" : "off"); setPage(v); }}>Art page</Switch></Show><button class="icon" aria-label="Previous study" onClick={() => step(-1)}>‹</button><button class="icon" aria-label="Next study" onClick={() => step(1)}>›</button></div>
        <div class="body2">
          <h2>{st().study.name}</h2>
          <p class="says">{st().study.says}</p>
          <Show when={!st().study.still || st().study.opts || st().study.wears}><div class="redo"><Show when={!st().study.still}><button class="act" onClick={again}><Icon is="again" />{/^gradient/.test(st().study.id) ? "New lines" : "Draw again"}</button></Show><button class="act" disabled={!past().length} onClick={undo}><Icon is="undo" />Undo</button><button class="act" disabled={!changed()} onClick={reset}><Icon is="reset" />Reset</button></div></Show>
          <Show when={isSurvey()}><Pick name="Layout" value={st().layout ?? "strips"} items={LAYOUTS as unknown as [string, string][]} set={(id) => { track("action", "layout", id); setLayout(id as "strips"); setStage({ ...st(), layout: id as "strips" }); }} /></Show>
          <Show when={st().study.dark}><Pick row name="Background" value={night() ? "dark" : "light"} items={[["light", "Light"], ["dark", "Dark"]]} set={(v) => setNight(v === "dark")} /></Show>
          <For each={st().study.opts?.filter((q) => !q.when || q.when(model()!))}>{(q) => { const def = q.or ?? q.items[0][0], at = () => st().set?.[q.id] ?? def; return q.plain ? <Pick row name={q.name} value={at()} items={q.items as [string, string][]} set={(v) => change({ set: with_(q.id, v, def) }, `option_${q.id}`, v)} /> : <><div class="choice" role="group" aria-label={q.name}><h3>{q.name}</h3><div class="chips"><For each={q.items as [string, string][]}>{([v, name]) => <Chip name={name} on={at() === v && !idleOpt(q)} how={{ ...st(), ...picked(q, v) }} go={() => change(picked(q, v), `option_${q.id}`, v)} />}</For></div></div>{q.id === "screen" ? <Made /> : undefined}</>; }}</For>
          <Show when={moves()}><label class="grain zoomer"><b>Picture size</b><input type="range" min={roams(model()!, st()) ? 50 : 100} max="300" step="1" value={+(st().set?.z ?? 100)} onInput={(e) => { if (!drag()) { idle = true; snap(); setDrag(true); } goal = with_("z", e.currentTarget.value, "100") ?? {}; push(); }} onChange={() => { idle = true; push(); setDrag(false); }} /></label></Show>
          <Show when={st().study.id === "gradients"}><PickOne go={(line) => { const { turn } = st(); setKept({ ...kept(), gradient: { turn, grain: 1, set: { line } } }); open(studyBy("gradient")!); }} /></Show>
          <Show when={st().study.id === "gradient"}><GradientEditor begin={() => { track("action", "gradient_edit"); snap(); }} put={(set) => tune({ set })} file={`${cur()!.name}-gradient`.replace(/[^\w-]+/g, "-").toLowerCase()} /></Show>
          <Show when={!isPrint()}><Made /></Show>
          <Show when={!isPrint() && st().tex}><label class="grain"><span>Finish size</span><input type="range" min="0.5" max="2.5" step="0.1" value={st().grain} onChange={(e) => change({ grain: +e.currentTarget.value }, "finish_size")} /></label></Show>
          <Show when={isSurvey()}><For each={[...new Set(TEXTURES.map((t) => t.group))]}>{(g) => <div class="choice" role="group" aria-label={g}><h3>{g}</h3><div class="chips"><For each={TEXTURES.filter((t) => t.group === g)}>{(t) => <Chip name={t.name} on={!!st().picks?.includes(t.id)} how={{ study: st().study, turn: 0, picks: [t.id], layout: "patch" }} go={() => flip(t.id)} />}</For></div></div>}</For></Show>
          <Show when={!BLOG && !isPrint()}><button class="try" onClick={() => setTrying(!trying())}>{trying() ? "Hide textures" : st().study.wears ? "Try the other textures" : "Try a texture on this"}<span class="busy" classList={{ on: busy() }}>Drawing…</span></button><Show when={trying()}><div class="chips"><For each={TEXTURES.map((t) => t.id).filter((t) => !st().study.wears?.includes(t))}>{(t) => <Chip name={texture(t)!.name} on={st().tex === t} how={{ ...st(), tex: t }} go={() => tune({ tex: st().tex === t ? undefined : t })} />}</For></div></Show></Show>
          <Show when={canRank() && !isPrint()}><div class="judge"><RankButton id={idOf(st().study.id, st().tex)} /><Note id={idOf(st().study.id, st().tex)} /></div></Show>
        </div>
        <div class="acts">
          <div class="flips"><Switch on={mark()} set={(v) => { track("action", "credit", v ? "on" : "off"); setMark(v); }}>byroni.us credit</Switch><Show when={n()}><Switch on={feed()} set={(v) => { track("action", "post_preview", v ? "on" : "off"); setFeed(v); }}>Preview as a post</Switch></Show></div>
          <Show when={st().study.id === "stare"}><button class="act all" onClick={() => { if (!play()) track("action", "play", st().study.id); setPlay(!play()); }}>{play() ? "Stop" : "Try it on screen"}</button></Show>
          <Show when={st().study.id === "memory"}><button class="act all" onClick={() => { if (!play()) track("action", "play", st().study.id); setGuess(); setPlay(!play()); }}>{play() ? "Stop" : guess() ? "Try again" : "Start"}</button></Show>
          <Btn id="png" icon="save" main go={() => act("png", async () => save(`${file()}.png`, (await png("png")).blobs[0]))}>{paged() ? "Save art page" : "Save image"}</Btn>
          <Show when={n()}><Btn id="strips" icon="strips" go={() => act("strips", async () => { const b = (await png("strips")).blobs; return save(`${file()}-strips.zip`, await zip(b.map((blob, i) => ({ name: `${file()}-${String(i + 1).padStart(2, "0")}.png`, blob })))); })}>{`Save ${n()} strips`}</Btn></Show>
          <Btn id="copy" icon="copy" done="Copied" go={copyPng}>Copy image</Btn>
          <Show when={canLink && !st().study.many}><Btn id="link" icon="link" done="Copied" go={() => act("link", () => navigator.clipboard.writeText(link()))}>Copy link</Btn></Show>
          <Show when={!BLOG}><Btn id="card" icon="save" go={() => act("card", async () => save(`${file()}-link-card.png`, (await png("card")).blobs[0]))}>Save link card</Btn></Show>
        </div>
      </aside>
    </div>);
}
const chips = new Map<string, ImageBitmap>();
type Snap = { picks?: string[]; turn: number; set?: Record<string, string>; tex?: string; grain: number };
type How = { study: Study; set?: Record<string, string>; tex?: string; turn: number; picks?: string[]; layout?: Layout };
/** One choice, drawn: this study as it would be with that choice made, so you see what it does before you press it. */
function Chip(p: { name: string; on: boolean; how: How; go: () => void }) {
  let c!: HTMLCanvasElement; const z = createMemo(() => size(p.how.study, model()!, p.how)), W = 200, H = () => Math.round(W / Math.min(1.6, Math.max(1, z().w / z().h)));
  const key = createMemo(() => JSON.stringify([idsFor(p.how.study), p.how.study.id, p.how.set, p.how.tex, p.how.turn, p.how.picks, p.how.layout, night() && p.how.study.dark]));
  createEffect(on(key, (id) => {
    const put = (b: ImageBitmap) => { c.width = W; c.height = H(); const k = Math.max(W / b.width, H() / b.height); c.getContext("2d")!.drawImage(b, z().w / z().h > 1.6 ? 0 : (W - b.width * k) / 2, -(b.height * k - H()) * 0.25, b.width * k, b.height * k); }, had = chips.get(id); let live = true; onCleanup(() => (live = false)); if (had) return put(had);
    void ask({ study: p.how.study.id, ids: idsFor(p.how.study), turn: p.how.turn, scale: Math.min(0.3, Math.max(W / z().w, H() / z().h) * 1.2), tex: p.how.tex, set: p.how.set, picks: p.how.picks, layout: p.how.layout, framed: true, night: night() }, true).then((o) => { if (chips.size > 300) chips.clear(); chips.set(id, o.bmp!); if (live) put(o.bmp!); }, () => {});
  }));
  return <button class="chip" classList={{ on: p.on }} aria-pressed={p.on} onClick={p.go}><canvas ref={c} width={W} height={H()} /><span>{p.name}</span></button>;
}
/** How the strips look in a feed: side by side at full height, in a row that slides. */
function Feed(p: { n: number; get: () => Promise<Out> }) {
  const [u, setU] = createSignal<string[]>([]); let live = true;
  onMount(() => void p.get().then((o) => { const l = o.blobs.map((b) => URL.createObjectURL(b)); live ? setU(l) : l.forEach(URL.revokeObjectURL); })); onCleanup(() => { live = false; u().forEach(URL.revokeObjectURL); });
  return <div class="feed"><div class="post"><For each={u()}>{(s) => <img src={s} alt="" />}</For></div><p>{p.n > 1 ? `X shows ${p.n} tall pictures side by side, whole, in a row that slides.` : "X shows one tall picture whole."}</p></div>;
}
function Stare() {
  const [t, setT] = createSignal(20); let c!: HTMLCanvasElement; const m = model()!;
  const draw = (gray: boolean) => { const p = picture(m), w = (c.width = p.width), h = (c.height = p.height), x = c.getContext("2d")!; if (gray) { x.filter = "grayscale(1)"; x.drawImage(p as CanvasImageSource, 0, 0); } else { x.imageSmoothingQuality = "high"; x.drawImage(reversed(m).cv as CanvasImageSource, 0, 0, w, h); } };
  onMount(() => { draw(false); const i = setInterval(() => { const n = t() - 1; if (n < 0) return clearInterval(i); setT(n); if (!n) draw(true); }, 1000); onCleanup(() => clearInterval(i)); });
  return <div class="stare"><div><canvas ref={c} /><i /></div><p>{t() ? `Keep your eyes on the dot. ${t()}` : "This picture is gray. Keep looking at the dot: your eye adds the color, then it fades."}</p></div>;
}
function Memory(p: { done: (g: Lab[]) => void }) {
  const m = model()!, T = targets(m), [t, setT] = createSignal(8), [i, setI] = createSignal(0), [g, setG] = createSignal(T.map(() => ({ L: 0.6, C: 0.02, H: 40 }))); let c!: HTMLCanvasElement;
  onMount(() => { const q = picture(m); c.width = q.width; c.height = q.height; c.getContext("2d")!.drawImage(q as CanvasImageSource, 0, 0); const k = setInterval(() => { setT(t() - 1); if (t() <= 0) clearInterval(k); }, 1000); onCleanup(() => clearInterval(k)); });
  const v = () => g()[i()], rgb = (o = v()) => css(toRgb(lch(o.L, o.C, o.H))), set = (k: "L" | "C" | "H", n: number) => setG(g().map((o, j) => (j === i() ? { ...o, [k]: n } : o)));
  const track = (k: "L" | "C" | "H", a: number, b: number) => `linear-gradient(90deg, ${Array.from({ length: 9 }, (_, q) => rgb({ ...v(), [k]: a + ((b - a) * q) / 8, ...(k === "H" ? { C: Math.max(0.1, v().C) } : {}) })).join(",")})`;
  return <Show when={t() <= 0} fallback={<div class="stare"><div><canvas ref={c} /></div><p>Remember the colors. {t()}</p></div>}>
    <div class="mem"><p>Where was the <b>{nm(T[i()])}</b>? Set the color you remember.</p><div class="big" style={{ background: rgb() }} />
      <For each={[["Light", "L", 0.1, 0.98, 0.005], ["Vivid", "C", 0, 0.26, 0.002], ["Hue", "H", 0, 360, 1]] as const}>{([n, k, a, b, s]) => <label>{n}<input type="range" min={a} max={b} step={s} value={v()[k]} style={{ background: track(k, a, b) }} onInput={(e) => set(k, +e.currentTarget.value)} /></label>}</For>
      <div class="dots"><For each={T}>{(s, j) => <button classList={{ on: j() === i() }} aria-label={cap(nm(s))} style={{ background: rgb(g()[j()]) }} onClick={() => setI(j())} />}</For></div>
      <button class="act main" onClick={() => (i() < T.length - 1 ? setI(i() + 1) : p.done(g().map((o) => lch(o.L, o.C, o.H))))}>{i() < T.length - 1 ? "Next color" : "Show how close"}</button></div></Show>;
}
