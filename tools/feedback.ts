import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
/** One ranking for all pictures, best first, and a comment on any display. Plain JSON, so an agent can read it. */
const file = resolve(import.meta.dirname, "..", process.env.FEEDBACK ?? "feedback/ranking.json");
type Feedback = { order: string[]; notes: Record<string, string>; updated?: string };
const read = (): Feedback => { try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { if ((e as { code?: string }).code === "ENOENT") return { order: [], notes: {} }; throw e; } };
export function feedback(req: IncomingMessage, res: ServerResponse): boolean {
  if (req.url?.split("?")[0] !== "/api/feedback") return false;
  const send = (code: number, o: unknown) => res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(o));
  if (req.method === "GET") { try { send(200, read()); } catch (e) { send(500, { error: String(e) }); } return true; }
  let s = ""; req.on("data", (d) => (s += d)).on("end", () => {
    try {
      const p = JSON.parse(s) as { order?: string[]; note?: { id: string; text: string } }, f = read(); // each change is merged, so a second tab cannot wipe a comment
      if (Array.isArray(p.order)) f.order = [...new Set(p.order.filter((x) => typeof x === "string"))];
      if (p.note && typeof p.note.id === "string") { if (p.note.text.trim()) f.notes[p.note.id] = p.note.text; else delete f.notes[p.note.id]; }
      f.updated = new Date().toISOString(); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + ".new", JSON.stringify(f, null, 2)); renameSync(file + ".new", file); send(200, f);
    } catch (e) { send(500, { error: String(e) }); }
  }); return true;
}
