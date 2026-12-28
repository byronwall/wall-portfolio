import type { Plugin } from "vite";
import { CREDITS } from "../src/credits.ts";
/** Where the public version lives. */
export const HOME = "/tools/color-studies", SITE = "https://byroni.us";
const credits = Object.values(CREDITS).map((c) => `<a href="${c.url}">${c.title}</a>${c.by ? ` by ${c.by}` : ""} (${c.from}).`).join(" ");
const TITLE = "Color Studies: see what the colors in a picture are doing", ABOUT = "Drop in a picture and get about 30 color studies of it: a train map of its colors, inked rollers, thrown pots, a woven rug, a full design system and more. Free, and the picture stays on your device.";
const IMG = `${SITE}${HOME}/card.png`, GA = "G-GQQ3NPGZYD";
const ld = { "@context": "https://schema.org", "@type": "WebApplication", name: "Color Studies", url: SITE + HOME, description: ABOUT, image: IMG, applicationCategory: "DesignApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Byron Wall", url: SITE } };
const head = `<title>${TITLE} | Byron Wall</title><meta name="description" content="${ABOUT}"><link rel="canonical" href="${SITE}${HOME}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="Byron Wall"><meta property="og:title" content="${TITLE}"><meta property="og:description" content="${ABOUT}"><meta property="og:url" content="${SITE}${HOME}"><meta property="og:image" content="${IMG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${TITLE}"><meta name="twitter:description" content="${ABOUT}"><meta name="twitter:image" content="${IMG}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script>if(location.hostname==="byroni.us"){var s=document.createElement("script");s.async=1;s.src="https://www.googletagmanager.com/gtag/js?id=${GA}";document.head.append(s);window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config","${GA}")}</script>`;
const below = `<footer class="about"><section><h2>What this does</h2><p>Each study measures one thing about the colors in your picture, such as how much of each there is, where it sits, or which ones touch. Then it draws it.</p></section>
<section><h2>Using the pictures</h2><p>Load your own picture, drop it on the page, or paste it. Photos, paintings, film stills, screenshots and logos all work. Pictures with one small bright thing in them are often the best.</p><p>Open a study to change it, then save or copy it. Art page adds the picture and every color code. You can post what you save anywhere. Gradient also copies as CSS, Tailwind, SVG or canvas code.</p></section>
<section><h2>Privacy</h2><p>The colors are found on your device. Your picture is not uploaded. A copied link holds only the colors and a rough map of where they sit.</p></section>
<section><h2>More</h2><p><a href="/blog/color-studies">What I kept, and why</a></p><p><a href="/tools">Other tools</a></p><p><a href="/blog">The blog</a></p></section>
<section class="wide"><h2>The sample pictures</h2><p>${credits} They are in the public domain, CC0, or free to use under the Unsplash License. The rest were painted by code for this tool.</p></section></footer>`;
/** Turns the app's page into a page of the blog. */
export const blogPage = (): Plugin => ({ name: "blog-page", transformIndexHtml: { order: "post", handler: (html) => { const one = (a: RegExp, b: string) => { if (!a.test(html)) throw new Error(`blog page: no match for ${a}`); html = html.replace(a, () => b); }; one(/<title>.*?<\/title>/, head); one(/<meta name="claude:search".*?>/, ""); one(/<div id="app"><\/div>/, `<div id="app"><h1>Color studies</h1></div>${below}`); return html; } } });
