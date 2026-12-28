import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { viteSingleFile } from "vite-plugin-singlefile";
import { feedback } from "./tools/feedback.ts";
import { og, tags } from "./tools/og.ts";
const one = process.env.ONE === "1"; // one self-contained file, for an artifact
export default defineConfig({
  plugins: [solid(), one && viteSingleFile(), { name: "link-previews", configureServer(s) { s.middlewares.use((q, r, n) => { if (!og(q, r) && !feedback(q, r)) n(); }); }, transformIndexHtml: { order: "post", handler: (html, c) => (c.originalUrl?.startsWith("/s?") ? tags({ url: c.originalUrl, headers: { host: "localhost:5186" } } as never, html) : html) } }],
  build: { outDir: one ? "dist-one" : "dist", chunkSizeWarningLimit: 2000 },
  server: { watch: { ignored: ["**/tmp/**", "**/feedback/**"] } },
});
