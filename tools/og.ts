import type { IncomingMessage, ServerResponse } from "node:http";
import { createCanvas } from "./node.ts";
import { decode, render, shareCard } from "../src/share.ts";
import { PICTURE, studyBy } from "../src/studies/index.ts";
import { LAYOUTS } from "../src/studies/survey.ts";
import { unpackBrief } from "../src/agent.ts";
import { texture } from "../src/textures.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function read(req: IncomingMessage) {
  const u = new URL(req.url!, "http://x"), code = u.searchParams.get("c") ?? "", m = code.length < 4000 ? decode(code) : undefined, study = (() => { const s = studyBy(u.searchParams.get("s")); return s && !s.many ? s : studyBy("palette")!; })(), turn = Math.min(999, Math.abs(+(u.searchParams.get("r") ?? 0) | 0));
  return { u, m, study, turn, tex: u.searchParams.get("t") ?? undefined, picks: u.searchParams.get("x")?.split(".").slice(0, 5), layout: LAYOUTS.find(([l]) => l === u.searchParams.get("l"))?.[0], set: Object.fromEntries((u.searchParams.get("k") ?? "").split("_").map((e) => e.split(".")).filter(([a, b]) => study.opts?.some((q) => q.id === a && q.items.some(([v]) => v === b)))), brief: unpackBrief(u.searchParams.get("b")) };
}
/** Link preview: tags for /s, and the picture they point to. */
export function og(req: IncomingMessage, res: ServerResponse): boolean {
  if (!req.url?.startsWith("/og.png")) return false;
  const { m, study, turn, tex, picks, layout, set, brief } = read(req);
  if (!m) { res.writeHead(400).end("Bad link"); return true; }
  const c = createCanvas(1200, 630); shareCard(c.getContext("2d") as never, m, render({ study, m, all: [m], turn, scale: study.strips ? 0.45 : 0.6, tex, picks, layout, set, brief }), study === PICTURE ? texture(tex)?.name ?? "The picture" : study.name);
  res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" }).end(c.toBuffer("image/png"));
  return true;
}
export function tags(req: IncomingMessage, html: string) {
  const { u, m, study, turn, picks, layout, set, brief } = read(req);
  if (!m) return html;
  const at = `${req.headers["x-forwarded-proto"] ?? "http"}://${req.headers.host}`, line = render({ study, m, all: [m], turn, scale: 0.2, picks, layout, set, brief }).line, img = `${at}/og.png${u.search}`;
  const t = [["og:title", line], ["og:description", study.says], ["og:image", img], ["og:image:width", "1200"], ["og:image:height", "630"], ["og:url", at + u.pathname + u.search], ["og:type", "website"]].map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`).join("");
  return html.replace("</head>", `${t}<meta name="twitter:card" content="summary_large_image"></head>`);
}
