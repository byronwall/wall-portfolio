/** A store-only zip: PNGs are already compressed. */
export async function zip(files: { name: string; blob: Blob }[]) {
  const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const parts: Uint8Array<ArrayBuffer>[] = [], dir: Uint8Array<ArrayBuffer>[] = []; let at = 0;
  const head = (sig: number, body: number[][]) => { const b = new Uint8Array(4 + body.reduce((t, [, n]) => t + n, 0)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let p = 4; for (const [x, n] of body) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return b; };
  for (const f of files) {
    const d = new Uint8Array(await f.blob.arrayBuffer()), nm = new TextEncoder().encode(f.name); let c = -1; for (const b of d) c = T[(c ^ b) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const core = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [c, 4], [d.length, 4], [d.length, 4], [nm.length, 2], [0, 2]], h = head(0x04034b50, core);
    parts.push(h, nm, d); dir.push(head(0x02014b50, [[20, 2], ...core, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), nm); at += h.length + nm.length + d.length;
  }
  const n = dir.reduce((t, b) => t + b.length, 0);
  return new Blob([...parts, ...dir, head(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [n, 4], [at, 4], [0, 2]])], { type: "application/zip" });
}
