// The built app plus live link previews: pnpm build && pnpm start
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { feedback } from "./feedback.ts";
import { og, tags } from "./og.ts";
const root = new URL("../dist/", import.meta.url).pathname, port = +(process.env.PORT ?? 5187), type: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };
createServer(async (req, res) => {
  try {
    if (og(req, res) || feedback(req, res)) return;
    const p = new URL(req.url!, "http://x").pathname;
    if (p === "/" || p === "/s") return void res.writeHead(200, { "content-type": type[".html"] }).end(tags(req, await readFile(root + "index.html", "utf8")));
    const f = join(root, normalize(decodeURIComponent(p))); if (!f.startsWith(root)) throw 0;
    res.writeHead(200, { "content-type": type[extname(f)] ?? "application/octet-stream" }).end(await readFile(f));
  } catch { if (!res.headersSent) res.writeHead(404); res.end("Not found"); }
}).listen(port, () => console.log(`http://localhost:${port}`));
