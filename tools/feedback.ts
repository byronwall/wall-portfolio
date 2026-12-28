import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
/** One ranking for all pictures: `order` is OK, best first; `bad` is terrible, worst last. Then a comment on any display. Plain JSON, so an agent can read it. */
const file = resolve(import.meta.dirname, "..", process.env.FEEDBACK ?? "feedback/ranking.json");
type Feedback = { order: string[]; bad: string[]; notes: Record<string, string>; updated?: string };
const read = (): Feedback => { try { return { order: [], bad: [], notes: {}, ...JSON.parse(readFileSync(file, "utf8")) }; } catch (e) { if ((e as { code?: string }).code === "ENOENT") return { order: [], bad: [], notes: {} }; throw e; } };
export function feedback(req: IncomingMessage, res: ServerResponse): boolean {
  if (req.url?.split("?")[0] !== "/api/feedback") return false;
  const send = (code: number, o: unknown) => res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(o));
  if (req.method === "GET") { try { send(200, read()); } catch (e) { send(500, { error: String(e) }); } return true; }
  let s = ""; req.on("data", (d) => (s += d)).on("end", () => {
    try {
      const p = JSON.parse(s) as { order?: string[]; bad?: string[]; note?: { id: string; text: string } }, f = read(); // each change is merged, so a second tab cannot wipe a comment
      const ids = (l: string[]) => [...new Set(l.filter((x) => typeof x === "string"))];
      if (Array.isArray(p.order) && Array.isArray(p.bad)) { f.order = ids(p.order); f.bad = ids(p.bad).filter((x) => !f.order.includes(x)); }
      if (p.note && typeof p.note.id === "string") { if (p.note.text.trim()) f.notes[p.note.id] = p.note.text; else delete f.notes[p.note.id]; }
      f.updated = new Date().toISOString(); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + ".new", JSON.stringify(f, null, 2)); renameSync(file + ".new", file); send(200, f);
    } catch (e) { send(500, { error: String(e) }); }
  }); return true;
}
