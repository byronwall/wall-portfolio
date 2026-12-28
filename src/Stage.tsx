import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { lch, css, toRgb, type Lab } from "./color.ts";
import { frameSize, size, stripsOf } from "./share.ts";
import { studyBy } from "./studies/index.ts";
import { LAYOUTS } from "./studies/survey.ts";
import type { Study } from "./study.ts";
import { reversed, targets } from "./studies/eye.ts";
import { cap, nm, picture } from "./study.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, canLink, cur, group, idsFor, link, model, night, open, say, setLayout, setNight, setStage, stage, STUDIES, tune, kept, setKept } from "./state.ts";
import { Pick } from "./Side.tsx";
import type { Out } from "./pool.ts";
import { Note } from "./Ranking.tsx";
import { bad, byRank, canRank, display, groupOf, idOf, order } from "./ranking.ts";
import { RankButton } from "./Wall.tsx";
import { BLOG, count, CREDIT } from "./blog.ts";
import { save } from "./save.ts";
import { GradientEditor, PickOne } from "./Gradient.tsx";
import { zip } from "./zip.ts";

export function Stage() {
  const [out, setOut] = createSignal<Out>(), [busy, setBusy] = createSignal(false), [err, setErr] = createSignal(""), [did, setDid] = createSignal(""), [guess, setGuess] = createSignal<Lab[]>(), [play, setPlay] = createSignal(false), [feed, setFeed] = createSignal(false), [trying, setTrying] = createSignal(false), [box, setBox] = createSignal({ w: 800, h: 700 }), [mark, setMark] = createSignal(BLOG), [codes, setCodes] = createSignal(true), [shown, setShown] = createSignal(false), [near, setNear] = createSignal(false), [past, setPast] = createSignal<Snap[]>([]), [every, setEvery] = createSignal(false);
  const isSurvey = () => st().study.id === "survey";
  let cv!: HTMLCanvasElement, area!: HTMLDivElement;
  const st = () => stage()!, framed = () => codes() && !st().study.own, seen = () => shown() && framed(), z = createMemo(() => { const { w, h } = size(st().study, model()!, st()); return seen() ? frameSize(w, h, mark()) : { w, h }; });
  onMount(() => { const ro = new ResizeObserver(() => setBox({ w: area.clientWidth - 48, h: area.clientHeight - 48 })); ro.observe(area); const k = (e: KeyboardEvent) => { if (e.key === "Escape") return document.querySelector(":popover-open") ? undefined : play() ? setPlay(false) : near() ? setNear(false) : setStage(); if ((e.target as HTMLElement).matches("input:not([type=checkbox]),select,textarea")) return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }; addEventListener("keydown", k); document.documentElement.classList.add("staged"); onCleanup(() => { ro.disconnect(); removeEventListener("keydown", k); document.documentElement.classList.remove("staged"); }); });
  const job = () => ({ study: st().study.id, ids: idsFor(st().study), turn: st().turn, tex: st().tex, grain: st().grain, picks: st().picks, layout: st().layout, set: st().set, night: night(), framed: framed(), guess: guess(), credit: mark() ? CREDIT : undefined });
  createEffect(on(createMemo(() => st().study), () => { setGuess(); setPlay(false); setFeed(false); setTrying(false); setNear(false); setPast([]); setEvery(false); setShown(false); }));
  createEffect(on([stage, guess, cur, () => seen() && mark(), seen, framed, night, group], () => {
    let live = true; onCleanup(() => (live = false)); setErr(""); setBusy(true); const big = z().w > 1400 ? 0.75 : 1;
    // A small one first, so a click answers at once; the full one replaces it.
    const show = (o: Out) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setOut(o); };
    let full = false; ask({ ...job(), frame: seen(), scale: big }).then((o) => { full = true; show(o); if (live) setBusy(false); }, () => live && (setErr("This study could not be drawn for this picture."), setBusy(false)));
    ask({ ...job(), frame: seen(), scale: 0.25 }).then((o) => (full ? o.bmp?.close() : show(o)), () => {});
  }));
  // The arrows follow the wall: OK first, then unranked, then Terrible.
  const along = createMemo(() => { const l = [...order().flatMap((id) => display(id) ?? []), ...STUDIES.filter((s) => !groupOf(s.id)).map((study) => ({ study, tex: undefined as string | undefined })), ...bad().flatMap((id) => display(id) ?? [])], at = Math.max(l.findIndex((x) => x.study === st().study && x.tex === st().tex), l.findIndex((x) => x.study === st().study && !x.tex && !l.some((y) => y.study === x.study && y.tex === st().tex))); return { l, at }; }), step = (d: number) => { const { l, at } = along(), n = l[(at + d + l.length) % l.length]; open(n.study, n.tex); };
  const n = () => stripsOf(st().study, model()!, st());
  const ok = (s: string) => { setDid(s); setTimeout(() => setDid((d) => (d === s ? "" : d)), 1300); };
  const file = () => `${cur()!.name}-${st().study.id}${st().tex ? "-" + st().tex : ""}${Object.entries(st().set ?? {}).map(([k, v]) => (st().study.free?.[k] ? "" : "-" + v)).join("")}`.replace(/[^\w-]+/g, "-").toLowerCase();
  const act = async (id: string, f: () => Promise<void | boolean>) => { try { setDid(id + "…"); if ((await f()) === false) setDid(""); else ok(id); } catch (e) { setDid(""); say(e instanceof Error && e.message ? e.message : "That did not work."); } };
  const png = (as: "png" | "card" | "strips") => { if (as !== "strips" || !feed()) count(`color_study_${as}`, st().study.id); return ask({ ...job(), scale: as === "card" ? 0.6 : 1, frame: as === "png" && framed(), as }); };
  const copyPng = () => act("copy", async () => { await navigator.clipboard.write([new ClipboardItem({ "image/png": png("png").then((o) => o.blobs[0]) })]); });
  const fitted = () => Math.min(box().w / z().w, box().h / z().h), k = () => (near() ? Math.max(1, fitted() * 1.8) : fitted());
  // The point you click stays under the pointer.
  const zoom = (e: MouseEvent) => { const b = cv.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height; setNear(!near()); if (near()) area.scrollTo(u * cv.offsetWidth + 24 - (e.clientX - area.getBoundingClientRect().left), v * cv.offsetHeight + 24 - (e.clientY - area.getBoundingClientRect().top)); };
  const snap = () => { const { turn, set, tex, grain } = st(); setPast([...past().slice(-59), { turn, set, tex, grain }]); }, change = (p: Partial<Snap>) => { snap(); tune(p); };
  const again = () => { const { line: _, stops: __, a: ___, ...rest } = st().set ?? {}; change({ turn: 1 + Math.floor(Math.random() * 99999), set: Object.keys(rest).length ? rest : undefined }); }, undo = () => { const l = past(); tune(l.at(-1)!); setPast(l.slice(0, -1)); };
  const changed = () => !!st().set || !!st().tex || !!st().turn || st().grain !== 1, reset = () => { change({ set: undefined, tex: undefined, turn: 0, grain: 1 }); };
  const with_ = (id: string, v: string, or: string) => { const { [id]: _, ...rest } = st().set ?? {}; if (id === "n") delete rest.stops; const set = v === or ? rest : { ...rest, [id]: v }; return Object.keys(set).length ? set : undefined; };
  const wears = () => byRank(st().study.wears ?? [], (t) => idOf(st().study.id, t)), some = () => (every() || wears().length <= 8 ? wears() : wears().filter((t, i) => i < 7 || t === st().tex));
  const Btn = (p: { id: string; children: string; done?: string; main?: boolean; go: () => void }) => <button class="act" classList={{ main: p.main }} disabled={did() === p.id + "…"} onClick={p.go}><span classList={{ hide: did() === p.id }}>{p.children}</span><span class="done" classList={{ show: did() === p.id }}>{p.done ?? "Saved"}</span></button>;
  return (
    <div class="stage" role="dialog" aria-label={st().study.name}>
      <div class="area" classList={{ near: near() }} ref={area} onClick={(e) => e.target === area && setStage()}>
        <canvas ref={cv} role="img" aria-label={`${st().study.name}. ${out()?.line ?? ""}`} title={near() ? "Click to fit" : "Click to enlarge"} classList={{ gone: play() || feed() }} style={{ width: `${z().w * k()}px`, height: `${z().h * k()}px` }} onClick={zoom} />
        <Show when={feed() && out()}><Feed n={n()} get={() => png("strips")} /></Show>
        <Show when={play() && st().study.id === "stare"}><Stare /></Show>
        <Show when={play() && st().study.id === "memory"}><Memory done={(g) => { setGuess(g); setPlay(false); }} /></Show>
        <Show when={err()}><p class="err">{err()}</p></Show>
        <button class="go l" aria-label="Previous" onClick={() => step(-1)}>‹</button><button class="go r" aria-label="Next" onClick={() => step(1)}>›</button>
      </div>
      <aside class="ctl" aria-label={`Controls for ${st().study.name}`}>
        <div class="bar"><button class="act" onClick={() => setStage()} title="Escape">‹ All studies</button><span>{along().at + 1} of {along().l.length}</span><button class="icon" aria-label="Previous study" title="Left arrow" onClick={() => step(-1)}>‹</button><button class="icon" aria-label="Next study" title="Right arrow" onClick={() => step(1)}>›</button></div>
        <div class="body2">
          <h2>{st().study.name}</h2>
          <p class="says">{st().study.says}</p>
          <Show when={!st().study.still || st().study.opts || st().study.wears}><div class="redo"><Show when={!st().study.still}><button class="act" onClick={again}>{/^gradient/.test(st().study.id) ? "New lines" : "Draw again"}</button></Show><button class="act" disabled={!past().length} onClick={undo}>Undo</button><button class="act" disabled={!changed()} onClick={reset}>Reset</button></div></Show>
          <Show when={isSurvey()}><Pick name="Layout" value={st().layout ?? "strips"} items={LAYOUTS as unknown as [string, string][]} set={(id) => { setLayout(id as "strips"); setStage({ ...st(), layout: id as "strips" }); }} /></Show>
          <For each={st().study.opts}>{(q) => { const def = q.or ?? q.items[0][0], at = () => st().set?.[q.id] ?? def; return <div class="choice" role="group" aria-label={q.name}><h3>{q.name}</h3><div class="chips" classList={{ few: q.items.length < 4 }}><For each={q.items}>{([v, name]) => <Chip name={name} on={at() === v} how={{ ...st(), set: with_(q.id, v, def) }} go={() => change({ set: with_(q.id, v, def) })} />}</For></div></div>; }}</For>
          <Show when={st().study.id === "gradients"}><PickOne go={(line) => { const { turn } = st(); setKept({ ...kept(), gradient: { turn, grain: 1, set: { line } } }); open(studyBy("gradient")!); }} /></Show>
          <Show when={st().study.id === "gradient"}><GradientEditor begin={snap} put={(set) => tune({ set })} file={`${cur()!.name}-gradient`.replace(/[^\w-]+/g, "-").toLowerCase()} /></Show>
          <Show when={st().study.wears}><div class="choice" role="group" aria-label="Finish"><h3>Finish <Show when={wears().length > 8}><button class="more" onClick={() => setEvery(!every())}>{every() ? "Show fewer" : `Show all ${wears().length + 1}`}</button></Show></h3><div class="chips"><Chip name="As drawn" on={!st().tex} how={{ ...st(), tex: undefined }} go={() => change({ tex: undefined })} /><For each={some()}>{(t) => <Chip name={texture(t)!.name} on={st().tex === t} how={{ ...st(), tex: t }} go={() => change({ tex: t })} />}</For></div></div></Show>
          <Show when={!isSurvey() && (st().study.wears || st().tex)}><label class="grain" classList={{ off: !st().tex }}><span>Finish size</span><input type="range" min="0.5" max="2.5" step="0.1" disabled={!st().tex} value={st().grain} onChange={(e) => change({ grain: +e.currentTarget.value })} /></label></Show>
          <Show when={st().study.dark}><Pick name="Background" value={night() ? "dark" : "light"} items={[["light", "Light"], ["dark", "Dark"]]} set={(v) => setNight(v === "dark")} /></Show>
          <div class="saved">
            <Show when={!st().study.own} fallback={<h3>The saved picture</h3>}><Pick name="The saved picture" value={codes() ? "all" : "one"} items={[["all", "Picture, colors, study"], ["one", "Study only"]]} set={(v) => { setCodes(v === "all"); if (v === "one") setShown(false); }} /></Show>
            <Show when={framed()}><Framed job={job()} on={shown()} go={() => setShown(!shown())} /></Show>
            <label class="mark"><input type="checkbox" checked={mark()} onChange={(e) => setMark(e.currentTarget.checked)} /> A small byroni.us credit</label></div>
          <Show when={!BLOG && !isSurvey()}><button class="try" onClick={() => setTrying(!trying())}>{trying() ? "Hide textures" : st().study.wears ? "Try the other textures" : "Try a texture on this"}<span class="busy" classList={{ on: busy() }}>Drawing…</span></button><Show when={trying()}><div class="chips"><For each={TEXTURES.map((t) => t.id).filter((t) => !st().study.wears?.includes(t))}>{(t) => <Chip name={texture(t)!.name} on={st().tex === t} how={{ ...st(), tex: t }} go={() => tune({ tex: st().tex === t ? undefined : t })} />}</For></div></Show></Show>
          <Show when={canRank()}><div class="judge"><RankButton id={idOf(st().study.id, st().tex)} /><Note id={idOf(st().study.id, st().tex)} /></div></Show>
        </div>
        <div class="acts">
          <Show when={st().study.id === "stare"}><button class="act main all" onClick={() => setPlay(!play())}>{play() ? "Stop" : "Try it on screen"}</button></Show>
          <Show when={st().study.id === "memory"}><button class="act main all" onClick={() => { setGuess(); setPlay(!play()); }}>{play() ? "Stop" : guess() ? "Try again" : "Start"}</button></Show>
          <Btn id="png" main go={() => act("png", async () => save(`${file()}.png`, (await png("png")).blobs[0]))}>Save picture</Btn>
          <Btn id="copy" done="Copied" go={copyPng}>Copy picture</Btn>
          <Show when={canLink && !st().study.many}><Btn id="link" done="Copied" go={() => act("link", () => { count("color_study_link", st().study.id); return navigator.clipboard.writeText(link()); })}>Copy link</Btn></Show>
          <Show when={n()}><Btn id="strips" go={() => act("strips", async () => { const b = (await png("strips")).blobs; return save(`${file()}-strips.zip`, await zip(b.map((blob, i) => ({ name: `${file()}-${String(i + 1).padStart(2, "0")}.png`, blob })))); })}>{`Save ${n()} strips`}</Btn><button class="act" classList={{ on: feed() }} onClick={() => setFeed(!feed())}>See as a post</button></Show>
          <Show when={!BLOG}><Btn id="card" go={() => act("card", async () => save(`${file()}-link-card.png`, (await png("card")).blobs[0]))}>Save link card</Btn></Show>
        </div>
      </aside>
    </div>);
}
/** What Save picture will write, small. A click shows it on the stage. */
function Framed(p: { job: Omit<Parameters<typeof ask>[0], "scale">; on: boolean; go: () => void }) {
  let cv!: HTMLCanvasElement; const z = () => { const s = size(studyBy(p.job.study)!, model()!, p.job); return frameSize(s.w, s.h, !!p.job.credit); };
  createEffect(on(() => p.job, (job) => { let live = true; onCleanup(() => (live = false)); void ask({ ...job, frame: true, scale: Math.min(0.5, 620 / z().w) }).then((o) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); }, () => {}); }));
  return <button class="framed" classList={{ on: p.on }} aria-pressed={p.on} onClick={p.go}><canvas ref={cv} style={{ "aspect-ratio": `${z().w} / ${z().h}` }} /><span>{p.on ? "Back to the study" : "See it large"}</span></button>;
}
const chips = new Map<string, ImageBitmap>();
type Snap = { turn: number; set?: Record<string, string>; tex?: string; grain: number };
type How = { study: Study; set?: Record<string, string>; tex?: string; turn: number };
/** One choice, drawn: this study as it would be with that choice made, so you see what it does before you press it. */
function Chip(p: { name: string; on: boolean; how: How; go: () => void }) {
  let c!: HTMLCanvasElement; const z = createMemo(() => size(p.how.study, model()!, p.how)), W = 200, H = () => Math.round(W / Math.min(1.5, Math.max(0.8, z().w / z().h)));
  const key = createMemo(() => JSON.stringify([idsFor(p.how.study), p.how.study.id, p.how.set, p.how.tex, p.how.turn, night() && p.how.study.dark]));
  createEffect(on(key, (id) => {
    const put = (b: ImageBitmap) => { c.width = W; c.height = H(); const k = Math.max(W / b.width, H() / b.height); c.getContext("2d")!.drawImage(b, z().w / z().h > 1.6 ? 0 : (W - b.width * k) / 2, -(b.height * k - H()) * 0.25, b.width * k, b.height * k); }, had = chips.get(id); let live = true; onCleanup(() => (live = false)); if (had) return put(had);
    void ask({ study: p.how.study.id, ids: idsFor(p.how.study), turn: p.how.turn, scale: Math.min(0.3, Math.max(W / z().w, H() / z().h) * 1.2), tex: p.how.tex, set: p.how.set, framed: true, night: night() }, true).then((o) => { if (chips.size > 300) chips.clear(); chips.set(id, o.bmp!); if (live) put(o.bmp!); }, () => {});
  }));
  return <button class="chip" classList={{ on: p.on }} aria-pressed={p.on} title={p.name} onClick={p.go}><canvas ref={c} width={W} height={H()} /><span>{p.name}</span></button>;
}
/** How the first four strips look in a feed before anyone taps: X crops each one to the middle. */
function Feed(p: { n: number; get: () => Promise<Out> }) {
  const [u, setU] = createSignal<string[]>([]); let live = true;
  onMount(() => void p.get().then((o) => { const l = o.blobs.map((b) => URL.createObjectURL(b)); live ? setU(l) : l.forEach(URL.revokeObjectURL); })); onCleanup(() => { live = false; u().forEach(URL.revokeObjectURL); });
  return <div class="feed"><div class="post"><For each={u().slice(0, 4)}>{(s) => <img src={s} alt="" />}</For></div><p>In a feed, four pictures are cropped to their middles. A tap shows each one whole.{p.n > 4 ? ` This rail has ${p.n}, so post it in parts or as one wide picture.` : ""}</p></div>;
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
