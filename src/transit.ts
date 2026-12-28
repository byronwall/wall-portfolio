/** Lays out train lines on a grid: 45 degree turns, few crossings, and lines on the same track run side by side. */
export type Stop = { x: number; y: number; ls: Set<number> };
export type Pt = [number, number];
/** `at` is where the line passes each of its grid points, moved to its own lane. `turn` is a point the line bends at. */
export type Lane = { pts: Pt[]; at: Map<number, Pt> };

// Eight directions, clockwise from east. Direction d and d + 4 are the same track.
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
const bend = (a: number, b: number) => ((b - a + 12) % 8) - 4; // -3 to 4, right is positive
const FREE = [0, 20, 90, 260, 900], HALT = [0, 8, 26, 70, 500]; // what a turn costs on open track and at a stop, for 0, 45, 90, 135 and 180 degrees

/** One path of grid points for each line, through its stops in order. Lines that are `kin` may cross for little, as the crossing becomes a station. */
export function tracks(gx: number, gy: number, stops: Stop[], lines: { id: number; q: Stop[] }[], kin: (a: number, b: number) => boolean): number[][] {
  const W = gx + 1, H = gy + 1, N = W * H, id = (s: { x: number; y: number }) => s.y * W + s.x, stop = new Map(stops.map((s) => [id(s), s]));
  const edge = (n: number, d: number) => (d < 4 ? n * 4 + d : (n + DY[d] * W + DX[d]) * 4 + d - 4), out = lines.map(() => [] as number[]), onEdge = new Uint8Array(N * 4), onNode = Array.from({ length: N }, () => [] as number[]);
  const meet = (n: number, line: number) => (onNode[n].length ? (onNode[n].every((l) => kin(l, line)) ? 16 : 60) : 0);
  const dirOf = (a: number, b: number) => { const dx = (b % W) - (a % W), dy = ((b / W) | 0) - ((a / W) | 0); return DX.findIndex((x, i) => x === dx && DY[i] === dy); };
  const mark = (p: number[], by: number, line: number) => p.forEach((n, i) => { if (by > 0) onNode[n].push(line); else onNode[n].splice(onNode[n].indexOf(line), 1); if (i) onEdge[edge(p[i - 1], dirOf(p[i - 1], n))] += by; });
  const dist = new Int32Array(N * 8), from = new Int32Array(N * 8);
  /** The cheapest way from one stop to the next. `came` is the direction the line arrives in. */
  const leg = (a: number, b: number, came: number, line: number, mine: Set<number>, own: Set<number>): { p: number[]; d: number; cost: number } => {
    dist.fill(1 << 30); const todo: number[][] = []; let left = 0; const put = (s: number, c: number, f: number) => { if (c < dist[s]) { dist[s] = c; from[s] = f; (todo[c] ??= []).push(s); left++; } };
    const tryStep = (n: number, d: number, was: number, c: number, f: number) => {
      const x = (n % W) + DX[d], y = ((n / W) | 0) + DY[d]; if (x < 0 || y < 0 || x >= W || y >= H) return; const v = y * W + x, e = edge(n, d), sh = onEdge[e], halt = stop.get(v), here = stop.get(n);
      let k = d % 2 ? 14 : 10; if (was >= 0) k += (here ? HALT : FREE)[Math.abs(bend(was, d))];
      k += sh === 0 ? 0 : sh === 1 ? 3 : sh === 2 ? 45 : 400; if (halt && !halt.ls.has(line)) k += 500; else if (halt && v !== b) k += 500;
      if (!sh) { if (!halt) k += meet(v, line); if (!here) k += meet(n, line); } if (mine.has(v)) k += 900;
      if (d % 2) { const o = d === 1 || d === 5 ? edge(d === 1 ? n + 1 : n - 1, d === 1 ? 3 : 7) : edge(d === 3 ? n - 1 : n + 1, d === 3 ? 1 : 5); if (onEdge[o]) k += 160; if (own.has(o)) k += 900; }
      put(v * 8 + d, c + k, f);
    };
    for (let d = 0; d < 8; d++) tryStep(a, d, came, 0, -1);
    for (let c = 0; left && c < 1e5; c++) for (const s of todo[c] ?? []) { left--; if (dist[s] !== c) continue; const n = s >> 3, d = s & 7; if (n === b) { const p: number[] = []; for (let q = s; q >= 0; q = from[q]) p.unshift(q >> 3); return { p, d, cost: c }; } for (let t = -3; t < 4; t++) tryStep(n, (d + t + 8) % 8, d, c, s); }
    return { p: [b], d: came, cost: 1e5 };
  };
  // Each line is laid again with the others in place, until nothing gets better.
  const cost = lines.map(() => 1e9); let best = out.map((p) => p), low = 1e9;
  for (let pass = 0; pass < 6; pass++) {
    lines.forEach(({ id: l, q }, k) => {
      mark(out[k], -1, l); let win: number[] = [id(q[0])], wc = 1e9;
      for (const Q of q.length > 1 ? [q, [...q].reverse()] : [q]) { const p = [id(Q[0])], mine = new Set(p), own = new Set<number>(); let d = -1, sum = 0; for (let i = 1; i < Q.length; i++) { const r = leg(id(Q[i - 1]), id(Q[i]), d, l, mine, own); r.p.forEach((n) => { own.add(edge(p.at(-1)!, dirOf(p.at(-1)!, n))); mine.add(n); p.push(n); }); d = r.d; sum += r.cost; } if (sum < wc) { wc = sum; win = p; } }
      out[k] = win; cost[k] = q.length > 1 ? wc : 0; mark(win, 1, l);
    });
    const sum = cost.reduce((a, b) => a + b, 0); if (pass && sum < low) { low = sum; best = [...out]; } else if (pass > 2) break;
  }
  return best;
}

/** Puts lines that share a track next to each other, on the side they leave from. `cross` lists where two lines meet with no stop. */
export function lanes(gx: number, paths: number[][], wide: number[], gap: number, cell: number, stops: Set<number>): { lanes: Lane[]; cross: { n: number; a: number; b: number }[] } {
  const W = gx + 1, dirs = paths.map((p) => p.slice(1).map((n, i) => { const dx = (n % W) - (p[i] % W), dy = ((n / W) | 0) - ((p[i] / W) | 0); return DX.findIndex((x, q) => x === dx && DY[q] === dy); }));
  const key = (k: number, i: number) => (dirs[k][i] < 4 ? paths[k][i] * 4 + dirs[k][i] : paths[k][i + 1] * 4 + dirs[k][i] - 4), use = new Map<number, Map<number, number>>(), cross: { n: number; a: number; b: number }[] = [];
  paths.forEach((_, k) => dirs[k].forEach((_, i) => { const e = key(k, i); if (!use.has(e)) use.set(e, new Map()); use.get(e)!.set(k, 0); }));
  for (let a = 0; a < paths.length; a++) for (let b = a + 1; b < paths.length; b++) {
    const A = dirs[a], B = dirs[b], pos = new Map(B.map((_, i) => [key(b, i), i])), near = new Set<number>();
    for (let i = 0; i < A.length; i++) {
      const s = pos.get(key(a, i)); if (s === undefined) continue; const way = A[i] === B[s] ? 1 : -1; let j = i, t = s; while (j + 1 < A.length && pos.get(key(a, j + 1)) === t + way) { j++; t += way; }
      for (let q = i; q <= j + 1; q++) near.add(paths[a][q]);
      const flip = (d: number | undefined) => (d === undefined ? undefined : (d + 4) % 8), bn = way > 0 ? B[t + 1] : flip(B[t - 1]), bp = way > 0 ? flip(B[s - 1]) : B[s + 1], an = A[j + 1], ap = flip(A[i - 1]), back = (A[i] + 4) % 8;
      const end = an === undefined || bn === undefined ? 0 : Math.sign(bend(A[j], an) - bend(A[j], bn)), start = ap === undefined || bp === undefined ? 0 : -Math.sign(bend(back, ap) - bend(back, bp)), side = end || start || 1;
      if (end && start && end !== start && !paths[a].slice(i, j + 2).some((n) => stops.has(n))) cross.push({ n: paths[a][i], a, b });
      for (let q = i; q <= j; q++) { const m = use.get(key(a, q))!, z = side * (A[q] < 4 ? 1 : -1); m.set(a, m.get(a)! + z); m.set(b, m.get(b)! - z); } i = j;
    }
    const inB = new Set(paths[b]); for (const n of paths[a]) if (inB.has(n) && !near.has(n) && !stops.has(n)) cross.push({ n, a, b });
  }
  const off = (k: number, i: number) => { const m = use.get(key(k, i))!; if (m.size < 2) return 0; const l = [...m].sort((p, q) => p[1] - q[1] || p[0] - q[0]).map(([z]) => z); let x = -(l.reduce((t, z) => t + wide[z], 0) + gap * (l.length - 1)) / 2; for (const z of l) { if (z === k) return (x + wide[z] / 2) * (dirs[k][i] < 4 ? 1 : -1); x += wide[z] + gap; } return 0; };
  return { cross, lanes: paths.map((p, k) => {
    const at = new Map<number, Pt>(), pts: Pt[] = [], unit = (d: number): Pt => { const l = Math.hypot(DX[d], DY[d]); return [DX[d] / l, DY[d] / l]; };
    p.forEach((n, i) => {
      const x = (n % W) * cell, y = ((n / W) | 0) * cell, d = dirs[k][i - 1], e = dirs[k][i], shift = (q: number, o: number): Pt => { const [ux, uy] = unit(q); return [x - uy * o, y + ux * o]; };
      if (d === undefined && e === undefined) { at.set(n, [x, y]); pts.push([x, y]); return; }
      if (d === undefined || e === undefined) { const z = shift(d ?? e, off(k, d === undefined ? i : i - 1)); at.set(n, z); pts.push(z); return; }
      const o = off(k, i - 1), r = off(k, i), a = shift(d, o), b = shift(e, r), t = bend(d, e), [ux, uy] = unit(d), [vx, vy] = unit(e);
      if (t === 0) { at.set(n, shift(d, (o + r) / 2)); if (Math.abs(o - r) > 0.01) { const s = cell * 0.3; pts.push([a[0] - ux * s, a[1] - uy * s], [b[0] + vx * s, b[1] + vy * s]); } return; }
      if (Math.abs(t) > 2) { const z: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; at.set(n, z); pts.push(z); return; }
      const det = ux * vy - uy * vx, g = ((b[0] - a[0]) * vy - (b[1] - a[1]) * vx) / det, z: Pt = [a[0] + ux * g, a[1] + uy * g]; at.set(n, z); pts.push(z);
    });
    return { pts, at };
  }) };
}
