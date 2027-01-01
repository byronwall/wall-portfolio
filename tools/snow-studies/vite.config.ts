import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

// BLOG=1 makes the public version, dist-blog, for byroni.us/tools/snow-studies.
const HOME = "https://byroni.us/tools/snow-studies", CARD = `${HOME}/card.jpg`, title = "Snow Studies: grow your own snowflake";
const about = "Tap the ice and the outside melts. Choose how it grows back, or draw one and find the closest snowflake that can grow. Free, in your browser.", alt = "A snow crystal with six feathered arms on pale blue, and the words Grow your own snowflake.";
const app = { "@context": "https://schema.org", "@type": "WebApplication", name: "Snow Studies", url: HOME, description: about, image: CARD, applicationCategory: "DesignApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Byron Wall", url: "https://byroni.us" } };
const meta = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `<meta ${/^(og|twitter):/.test(k) ? (k.startsWith("og:") ? "property" : "name") : "name"}="${k}" content="${v}">`).join("");
const head = `<title>${title} | Byron Wall</title><link rel="canonical" href="${HOME}">${meta({ description: about, "og:type": "website", "og:site_name": "Byron Wall", "og:title": title, "og:description": about, "og:url": HOME, "og:image": CARD, "og:image:width": "1200", "og:image:height": "630", "og:image:alt": alt, "twitter:card": "summary_large_image", "twitter:title": title, "twitter:description": about, "twitter:image": CARD, "twitter:image:alt": alt })}<script type="application/ld+json">${JSON.stringify(app)}</script><script src="/ga.js" data-tool="snow-studies" async></script>`;
const blog = (): Plugin => ({ name: "blog-page", transformIndexHtml: { order: "post", handler: (html) => { const old = /<title>.*?<\/title>|<meta name="description"[^>]*>/g; if (html.match(old)?.length !== 2) throw new Error("No title or description to replace"); let i = 0; return html.replace(old, () => (i++ ? "" : head)); } } });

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
  base: process.env.BLOG ? "/tools/snow-studies/" : "/",
  plugins: [solid(), ...(process.env.ONE ? [one()] : []), ...(process.env.BLOG ? [blog()] : [])], server: { watch: { ignored: ["**/tmp/**"] } },
  build: process.env.ONE ? { outDir: "dist-one", assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false } : process.env.BLOG ? { outDir: "dist-blog", copyPublicDir: false, chunkSizeWarningLimit: 2000 } : {},
});
