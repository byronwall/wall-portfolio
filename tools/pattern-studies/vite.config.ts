import { defineConfig, type Plugin } from "vite";
import solid from "vite-plugin-solid";

// ONE=1 puts the whole app in one HTML file, dist-one/index.html, for byroni.us/tools/pattern-studies.
const HOME = "https://byroni.us/tools/pattern-studies", CARD = `${HOME}/card.png`, title = "Pattern Studies: cut one block and print a whole sheet";
const about = "Start from 48 printed patterns, or drag a flower onto a bare block and watch it fill the sheet. Change the inks, pull the layers apart, and save the repeat as SVG or PNG. Free, in your browser.";
const app = { "@context": "https://schema.org", "@type": "WebApplication", name: "Pattern Studies", url: HOME, description: about, image: CARD, applicationCategory: "DesignApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Byron Wall", url: "https://byroni.us" } };
const head = `<title>${title} | Byron Wall</title><meta name="description" content="${about}"><link rel="canonical" href="${HOME}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta property="og:type" content="website"><meta property="og:site_name" content="Byron Wall"><meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:url" content="${HOME}"><meta property="og:image" content="${CARD}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${about}"><meta name="twitter:image" content="${CARD}"><script type="application/ld+json">${JSON.stringify(app)}</script><script src="/ga.js" data-tool="pattern-studies" async></script>`;
const one = (): Plugin => ({
  name: "one-file", enforce: "post",
  generateBundle(_, all) {
    const page = all["index.html"]; if (page?.type !== "asset") throw new Error("No index.html to fill"); let html = String(page.source), css = "", js = "";
    for (const [n, f] of Object.entries(all)) { if (f === page) continue; if (f.type === "chunk") js += f.code; else if (n.endsWith(".css")) css += f.source; else throw new Error(`${n} is not in the page`); delete all[n]; }
    html = html.replace(/<script type="module"[^>]*><\/script>/, "").replace(/<link rel="stylesheet"[^>]*>/, "");
    html = html.replace(/<title>.*?<\/title>/, () => head);
    html = html.replace("</head>", () => `<style>${css}</style></head>`).replace("</body>", () => `<script type="module">${js.replaceAll("</script", "<\\/script")}</script></body>`);
    page.source = html;
  },
});
export default defineConfig({
  base: process.env.ONE ? "/tools/pattern-studies/" : "/", // the photos lie beside the page
  plugins: [solid(), ...(process.env.ONE ? [one()] : [])], server: { watch: { ignored: ["**/tmp/**"] } },
  build: process.env.ONE ? { outDir: "dist-one", assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false } : {},
});
