import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { viteSingleFile } from "vite-plugin-singlefile";
import { feedback } from "./tools/feedback.ts";
import { blogPage, HOME } from "./tools/blog.ts";
import { og, tags } from "./tools/og.ts";
const one = process.env.ONE === "1"; // one self-contained file, for an artifact
const blog = process.env.BLOG === "1"; // the public version, served at /tools/color-studies
export default defineConfig({
  base: blog ? `${HOME}/` : "/",
  define: { __BLOG__: JSON.stringify(blog) },
  plugins: [solid(), one && viteSingleFile(), blog && blogPage(), { name: "link-previews", configureServer(s) { s.middlewares.use((q, r, n) => { if (!og(q, r) && !feedback(q, r)) n(); }); }, transformIndexHtml: { order: "post", handler: (html, c) => (c.originalUrl?.startsWith("/s?") ? tags({ url: c.originalUrl, headers: { host: "localhost:5186" } } as never, html) : html) } }],
  build: { copyPublicDir: false, outDir: blog ? "dist-blog" : one ? "dist-one" : "dist", chunkSizeWarningLimit: 2000 },
  server: { watch: { ignored: ["**/tmp/**", "**/feedback/**"] } },
});
