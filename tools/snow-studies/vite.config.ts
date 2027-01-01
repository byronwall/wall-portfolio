import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

// ONE=1 puts the whole tool in one HTML file, dist-one/index.html.
const one = (): Plugin => ({
  name: "one-file", enforce: "post",
  generateBundle(_, all) {
    const page = all["index.html"]; if (page?.type !== "asset") throw new Error("No index.html to fill"); let html = String(page.source), css = "", js = "";
    for (const [n, f] of Object.entries(all)) { if (f === page) continue; if (f.type === "chunk") js += f.code; else if (n.endsWith(".css")) css += f.source; else throw new Error(`${n} is not in the page`); delete all[n]; }
    html = html.replace(/<script type="module"[^>]*><\/script>/, "").replace(/<link rel="stylesheet"[^>]*>/, "");
    page.source = html.replace("</head>", () => `<style>${css}</style></head>`).replace("</body>", () => `<script type="module">${js.replaceAll("</script", "<\\/script")}</script></body>`);
  },
});
export default defineConfig({
  plugins: [solid(), ...(process.env.ONE ? [one()] : [])], server: { watch: { ignored: ["**/tmp/**"] } },
  build: process.env.ONE ? { outDir: "dist-one", assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false } : {},
});
