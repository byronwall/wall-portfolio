// Contact sheet: node tools/shot.ts <image[,image]> <study,study|all> [scale] -> tmp/<image>-<study>.png, one process per study
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { createCanvas, load } from "./node.ts";
import { STUDIES } from "../src/studies/index.ts";
import { rng } from "../src/kit.ts";

const [imgs, which, sc = "0.4", child] = process.argv.slice(2);
mkdirSync("tmp", { recursive: true });
const names = imgs.split(","), ids = which === "all" ? STUDIES.map((s) => s.id) : which.split(",");
if (!child) {
  const q = [...ids];
  await Promise.all(Array.from({ length: Math.min(6, cpus().length - 2) }, async () => { for (let id = q.shift(); id; id = q.shift()) await new Promise((ok) => spawn(process.execPath, [import.meta.filename, imgs, id!, sc, "1"], { stdio: "inherit" }).on("exit", ok)); }));
} else {
  const ms = await Promise.all(names.map((n) => load(n.includes("/") ? n : `public/samples/${n}.jpg`))), m = ms[0], s = STUDIES.find((x) => x.id === ids[0])!, k = +sc;
  const n = s.strips?.(m) ?? 1, w = Math.round(s.w * n * k), h = Math.round(s.h * k), c = createCanvas(w, h), t = Date.now();
  const line = s.draw(c.getContext("2d") as never, m, { w, h, r: rng(m.seed), seed: m.seed, all: ms });
  writeFileSync(`tmp/${m.name}-${s.id}.png`, c.toBuffer("image/png"));
  console.log(s.id, w + "x" + h, Date.now() - t + "ms", line ?? "");
}
