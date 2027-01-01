// Makes src/grids.png again after a change in src/grids.ts: node tools/grids.mjs (with the dev server on 5207), then the ffmpeg line at the end of this file.
import { createRequire } from "node:module"; import { writeFileSync } from "node:fs";
const { chromium } = createRequire(new URL("../../plan-viewer/package.json", import.meta.url))("playwright-core");
const b=await chromium.launch({channel:"chrome",args:["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist","--use-mock-keychain","--password-store=basic"]});
const p=await b.newPage();p.on("pageerror",e=>console.log("ERR",e.stack.slice(0,400)));await p.routeWebSocket(/./,()=>{});await p.goto("http://localhost:5207/lab-science.html");await p.waitForFunction(()=>window.bake,null,{timeout:15000});
const r=await p.evaluate(()=>bake());writeFileSync(new URL("../tmp/grids.png", import.meta.url),Buffer.from(r.url.split(",")[1],"base64"));console.log("not finished",r.open.join());await b.close();
// ffmpeg -y -i tmp/grids.png -vf extractplanes=r -pix_fmt gray -compression_level 100 -pred mixed src/grids.png
