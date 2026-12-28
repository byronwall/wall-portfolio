import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { lch, css, toRgb, type Lab } from "./color.ts";
import { footerOf, size, stripsOf } from "./share.ts";
import { LAYOUTS } from "./studies/survey.ts";
import type { Study } from "./study.ts";
import { reversed, targets } from "./studies/eye.ts";
import { cap, nm, picture } from "./study.ts";
import { texture, TEXTURES } from "./textures.ts";
import { ask, canLink, cur, group, idsFor, link, model, night, open, say, setLayout, setNight, setStage, stage, STUDIES, tune } from "./state.ts";
import { Pick } from "./Side.tsx";
import type { Out } from "./pool.ts";
import { Note } from "./Ranking.tsx";
import { bad, byRank, canRank, display, groupOf, idOf, order } from "./ranking.ts";
import { RankButton } from "./Wall.tsx";
import { BLOG, count, CREDIT } from "./blog.ts";
import { save } from "./save.ts";
import { zip } from "./zip.ts";

export function Stage(p: { slot: HTMLElement }) {
  const [out, setOut] = createSignal<Out>(), [busy, setBusy] = createSignal(false), [err, setErr] = createSignal(""), [did, setDid] = createSignal(""), [guess, setGuess] = createSignal<Lab[]>(), [play, setPlay] = createSignal(false), [feed, setFeed] = createSignal(false), [trying, setTrying] = createSignal(false), [box, setBox] = createSignal({ w: 800, h: 700 }), [mark, setMark] = createSignal(BLOG), [codes, setCodes] = createSignal(true);
  let cv!: HTMLCanvasElement, area!: HTMLDivElement;
  const st = () => stage()!, list = () => codes() && !st().study.own, z = createMemo(() => { const { w, h } = size(st().study, model()!, st()); return { w, h: h + footerOf(w, h, list(), mark()) }; });
  onMount(() => { const ro = new ResizeObserver(() => setBox({ w: area.clientWidth - 48, h: area.clientHeight - 48 })); ro.observe(area); const k = (e: KeyboardEvent) => { if (e.key === "Escape") return play() ? setPlay(false) : setStage(); if ((e.target as HTMLElement).matches("input:not([type=checkbox]),select,textarea")) return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }; addEventListener("keydown", k); document.documentElement.classList.add("staged"); onCleanup(() => { ro.disconnect(); removeEventListener("keydown", k); document.documentElement.classList.remove("staged"); }); });
  const job = () => ({ study: st().study.id, ids: idsFor(st().study), turn: st().turn, tex: st().tex, grain: st().grain, picks: st().picks, layout: st().layout, set: st().set, night: night(), guess: guess(), foot: true, list: list(), credit: mark() ? CREDIT : undefined });
  createEffect(on(() => st().study, () => { setGuess(); setPlay(false); setFeed(false); setTrying(false); }));
  createEffect(on([stage, guess, cur, mark, codes, night, group], () => {
    let live = true; onCleanup(() => (live = false)); setErr(""); setBusy(true); const big = z().w > 1400 ? 0.75 : 1;
    // A small one first, so a click answers at once; the full one replaces it.
    const show = (o: Out) => { if (!live) return o.bmp?.close(); cv.width = o.bmp!.width; cv.height = o.bmp!.height; cv.getContext("bitmaprenderer")!.transferFromImageBitmap(o.bmp!); setOut(o); };
    let full = false; ask({ ...job(), scale: big }).then((o) => { full = true; show(o); if (live) setBusy(false); }, () => live && (setErr("This study could not be drawn for this picture."), setBusy(false)));
    ask({ ...job(), scale: 0.25 }).then((o) => (full ? o.bmp?.close() : show(o)), () => {});
  }));
  // The arrows follow the wall: OK first, then unranked, then Terrible.
  const step = (d: number) => { const l = [...order().flatMap((id) => display(id) ?? []), ...STUDIES.filter((s) => !groupOf(s.id)).map((study) => ({ study, tex: undefined as string | undefined })), ...bad().flatMap((id) => display(id) ?? [])], i = Math.max(l.findIndex((x) => x.study === st().study && x.tex === st().tex), l.findIndex((x) => x.study === st().study && !x.tex && !l.some((y) => y.study === x.study && y.tex === st().tex))), n = l[(i + d + l.length) % l.length]; open(n.study, n.tex); };
  const n = () => stripsOf(st().study, model()!, st());
  const ok = (s: string) => { setDid(s); setTimeout(() => setDid((d) => (d === s ? "" : d)), 1300); };
  const file = () => `${cur()!.name}-${st().study.id}${st().tex ? "-" + st().tex : ""}${Object.values(st().set ?? {}).map((v) => "-" + v).join("")}`.replace(/[^\w-]+/g, "-").toLowerCase();
  const act = async (id: string, f: () => Promise<void | boolean>) => { try { setDid(id + "…"); if ((await f()) === false) setDid(""); else ok(id); } catch (e) { setDid(""); say(e instanceof Error && e.message ? e.message : "That did not work."); } };
  const shot = () => !!model()!.px && !st().study.many;
  const png = (as: "png" | "card" | "strips" | "beside") => { if (as !== "strips" || !feed()) count(`color_study_${as}`, st().study.id); return ask({ ...job(), scale: as === "card" ? 0.6 : as === "beside" && z().w > 2400 ? 0.7 : 1, as }); };
  const copyPng = () => act("copy", async () => { await navigator.clipboard.write([new ClipboardItem({ "image/png": png("png").then((o) => o.blobs[0]) })]); });
  const k = () => Math.min(box().w / z().w, box().h / z().h);
  const Btn = (p: { id: string; children: string; done?: string; main?: boolean; go: () => void }) => <button class="act" classList={{ main: p.main }} disabled={did() === p.id + "…"} onClick={p.go}><span classList={{ hide: did() === p.id }}>{p.children}</span><span class="done" classList={{ show: did() === p.id }}>{p.done ?? "Saved"}</span></button>;
  return (
    <div class="stage" role="dialog" aria-label={st().study.name}>
      <div class="area" ref={area} onClick={(e) => e.target === area && setStage()}>
        <canvas ref={cv} classList={{ gone: play() || feed() }} style={{ width: `${z().w * k()}px`, height: `${z().h * k()}px` }} />
        <Show when={feed() && out()}><Feed n={n()} get={() => png("strips")} /></Show>
        <Show when={play() && st().study.id === "stare"}><Stare /></Show>
        <Show when={play() && st().study.id === "memory"}><Memory done={(g) => { setGuess(g); setPlay(false); }} /></Show>
        <Show when={err()}><p class="err">{err()}</p></Show>
        <button class="go l" aria-label="Previous" onClick={() => step(-1)}>‹</button><button class="go r" aria-label="Next" onClick={() => step(1)}>›</button>
      </div>
      <Portal mount={p.slot}>
        <button class="act back" onClick={() => setStage()}>‹ All studies <kbd>Esc</kbd></button>
        <h2>{st().study.name}</h2>
        <p class="find">{out()?.line}</p><p class="says">{st().study.says}</p>
        <Show when={st().study.dims}><Pick name="Layout" value={st().layout ?? "strips"} items={LAYOUTS as unknown as [string, string][]} set={(id) => { setLayout(id as "strips"); setStage({ ...st(), layout: id as "strips" }); }} /></Show>
        <For each={st().study.opts}>{(q) => <Pick name={q.name} value={st().set?.[q.id] ?? q.items[0][0]} items={q.items} set={(v) => { const { [q.id]: _, ...rest } = st().set ?? {}, set = v === q.items[0][0] ? rest : { ...rest, [q.id]: v }; tune({ set: Object.keys(set).length ? set : undefined }); }} />}</For>
        <Show when={st().study.dark}><Pick name="Background" value={night() ? "dark" : "light"} items={[["light", "Light"], ["dark", "Dark"]]} set={(v) => setNight(v === "dark")} /></Show>
        <Show when={!st().study.still}><button class="act wide" onClick={() => tune({ turn: 1 + Math.floor(Math.random() * 99999) })}>Draw again</button></Show>
        <Show when={st().study.wears}><div class="choice"><h3>Finish</h3><Picker study={st().study} list={byRank(st().study.wears!, (t) => idOf(st().study.id, t))} value={st().tex} pick={(t) => tune({ tex: t })} /></div></Show>
        <Show when={!BLOG && !st().study.dims}><button class="try" onClick={() => setTrying(!trying())}>{trying() ? "Hide textures" : st().study.wears ? "Try the other textures" : "Try a texture on this"}<span class="busy" classList={{ on: busy() }}>Drawing…</span></button></Show>
        <Show when={(trying() || st().tex) && !st().study.dims}><label class="grain">Texture size <input type="range" min="0.5" max="2.5" step="0.1" disabled={!st().tex} value={st().grain} onChange={(e) => tune({ grain: +e.currentTarget.value })} /></label></Show>
        <Show when={trying() && !st().study.dims}><Picker study={st().study} list={TEXTURES.map((t) => t.id).filter((t) => !st().study.wears?.includes(t))} value={st().tex} pick={(t) => tune({ tex: t })} /></Show>
        <Show when={canRank()}><div class="judge"><RankButton id={idOf(st().study.id, st().tex)} /><Note id={idOf(st().study.id, st().tex)} /></div></Show>
        <Show when={!st().study.own}><label class="mark"><input type="checkbox" checked={codes()} onChange={(e) => setCodes(e.currentTarget.checked)} /> List every color below it</label></Show>
        <label class="mark"><input type="checkbox" checked={mark()} onChange={(e) => setMark(e.currentTarget.checked)} /> Add a small byroni.us credit</label>
        <div class="acts">
          <Show when={st().study.id === "stare"}><button class="act main" onClick={() => setPlay(!play())}>{play() ? "Stop" : "Try it on screen"}</button></Show>
          <Show when={st().study.id === "memory"}><button class="act main" onClick={() => { setGuess(); setPlay(!play()); }}>{play() ? "Stop" : guess() ? "Try again" : "Start"}</button></Show>
          <Btn id="png" main go={() => act("png", async () => save(`${file()}.png`, (await png("png")).blobs[0]))}>Save picture</Btn>
          <Btn id="copy" done="Copied" go={copyPng}>Copy picture</Btn>
          <Show when={shot()}><Btn id="beside" go={() => act("beside", async () => save(`${file()}-beside.png`, (await png("beside")).blobs[0]))}>Save with original</Btn></Show>
          <Show when={n()}><Btn id="strips" go={() => act("strips", async () => { const b = (await png("strips")).blobs; return save(`${file()}-strips.zip`, await zip(b.map((blob, i) => ({ name: `${file()}-${String(i + 1).padStart(2, "0")}.png`, blob })))); })}>{`Save ${n()} strips`}</Btn><button class="act" classList={{ on: feed() }} onClick={() => setFeed(!feed())}>See as a post</button></Show>
          <Show when={!BLOG}><Btn id="card" go={() => act("card", async () => save(`${file()}-link-card.png`, (await png("card")).blobs[0]))}>Save link card</Btn></Show>
          <Show when={canLink && !st().study.many}><Btn id="link" done="Copied" go={() => act("link", () => { count("color_study_link", st().study.id); return navigator.clipboard.writeText(link()); })}>Copy link</Btn></Show>
        </div>
      </Portal>
    </div>);
}
const chips = new Map<string, ImageBitmap>();
/** Each chip is this study in that texture, so the choice shows what it will do. */
function Picker(p: { study: Study; list: string[]; value?: string; pick: (t?: string) => void }) {
  return <div class="pick"><button classList={{ on: !p.value }} onClick={() => p.pick()}><span class="plain" />As drawn</button><For each={p.list}>{(id) => { let c!: HTMLCanvasElement; createEffect(on(() => p.study, (s) => { const key = `${cur()!.id}-${s.id}-${id}`, z = size(s, model()!), put = (b: ImageBitmap) => { c.width = 192; c.height = 128; const k = Math.max(192 / b.width, 128 / b.height, 1); c.getContext("2d")!.drawImage(b, (192 - b.width * k) / 2, -(b.height * k - 128) * 0.25, b.width * k, b.height * k); }, h = chips.get(key); let live = true; onCleanup(() => (live = false)); if (h) put(h); else { c.width = 192; void ask({ study: s.id, ids: idsFor(s), turn: 0, scale: Math.min(0.3, Math.max(192 / z.w, 128 / z.h) * 1.6), tex: id }, true).then((o) => { chips.set(key, o.bmp!); if (live) put(o.bmp!); }, () => {}); } })); return <button classList={{ on: p.value === id }} onClick={() => p.pick(id)}><canvas ref={c} />{texture(id)!.name}</button>; }}</For></div>;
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
