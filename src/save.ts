// Files a person takes away: a picture, a cut file and a film.
/** A phone gets its own share sheet, because the browser inside an app such as X cannot download a file. False: it needs a new tap first. */
export const give = async (blob: Blob, name: string) => {
  const f = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { return (e as Error).name !== "NotAllowedError"; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
};

/** Closed outlines where field `ch` passes `level`, joined from marching squares. */
const outlines = (a: Float32Array, n: number, level: number, ch: number, inside: (i: number) => boolean) => {
  const v = (x: number, y: number) => { const i = (y * n + x) * 4; return a[i + ch] - level; }, next = new Map<number, [number, number, number]>();
  const cut = (x0: number, y0: number, x1: number, y1: number): [number, number, number] => { const p = v(x0, y0), q = v(x1, y1), f = p / (p - q); return [(Math.min(y0, y1) * n + Math.min(x0, x1)) * 2 + (y0 === y1 ? 0 : 1), x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]; };
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const c: [number, number][] = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], on = c.map(([i, j]) => v(i, j) > 0);
    if (on.every((o) => o === on[0]) || !c.every(([i, j]) => inside(j * n + i))) continue;
    const outs: [number, number, number][] = [], ins: [number, number, number][] = [];
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (on[k] !== on[m]) (on[k] ? outs : ins).push(cut(...c[k], ...c[m])); }
    outs.forEach((o, k) => { const e = ins[outs.length === 2 ? 1 - k : k]; next.set(o[0], [e[0], o[1], o[2]]); });
  }
  const loops: [number, number][][] = [];
  const heads = new Set([...next.values()].map((q) => q[0])), starts = [...[...next.keys()].filter((k) => !heads.has(k)), ...next.keys()];
  for (const s of starts) { const l: [number, number][] = []; let k = s; while (next.has(k)) { const q = next.get(k)!; next.delete(k); l.push([q[1], q[2]]); k = q[0]; } if (l.length > 8) loops.push(l); }
  return loops;
};
const area = (l: [number, number][]) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const thin = (l: [number, number][], e: number): [number, number][] => { // Douglas-Peucker
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1; const todo = [[0, l.length - 1]];
  while (todo.length) { const [a, b] = todo.pop()!; let far = 0, at = -1; const [ax, ay] = l[a], [bx, by] = l[b], d = Math.hypot(bx - ax, by - ay);
    for (let i = a + 1; i < b; i++) { const h = d < 1e-6 ? Math.hypot(l[i][0] - ax, l[i][1] - ay) : Math.abs((bx - ax) * (ay - l[i][1]) - (ax - l[i][0]) * (by - ay)) / d; if (h > far) { far = h; at = i; } }
    if (far > e) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return l.filter((_, i) => keep[i]);
};
/** A 100 mm cut file: red is the one connected outline to cut, blue the growth lines to engrave. */
export const cutFile = (a: Float32Array, n: number, tip: number) => {
  const mm = (v: number) => (v / n * 100).toFixed(2), d = (l: [number, number][], shut: boolean) => "M" + thin(l, .35).map(([x, y]) => `${mm(x)} ${mm(n - y)}`).join("L") + (shut ? "Z" : "");
  const all = outlines(a, n, .5, 0, () => true), big = all.reduce((m, l) => Math.abs(area(l)) > Math.abs(area(m)) ? l : m), sign = Math.sign(area(big));
  const cut = [big, ...all.filter((l) => Math.sign(area(l)) !== sign && Math.abs(area(l)) > 30)]; // holes stay, loose crumbs go
  const lines = [.2, .4, .6, .8].flatMap((t) => outlines(a, n, tip * t, 2, (i) => a[i * 4] > .8));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100" fill="none" stroke-width=".1"><path id="cut" stroke="#f00" d="${cut.map((l) => d(l, true)).join("")}"/><path id="engrave" stroke="#00f" d="${lines.map((l) => d(l, false)).join("")}"/></svg>`;
};
export const film = (canvas: HTMLCanvasElement) => {
  const type = ["video/mp4;codecs=avc1.640033", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t))!, parts: Blob[] = [];
  const m = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 16e6 }); m.ondataavailable = (e) => parts.push(e.data); m.start();
  return () => new Promise<[Blob, string]>((ok) => { m.onstop = () => ok([new Blob(parts, { type: type.split(";")[0] }), type.includes("mp4") ? "mp4" : "webm"]); m.stop(); });
};
