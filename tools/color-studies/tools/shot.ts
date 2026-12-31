// Contact sheet: [SET=opt.value_opt.value] [NIGHT=1] [TURN=2] node tools/shot.ts <image[,image]> <study,study|all> [scale] -> tmp/<image>-<study>.png, one process per study
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import type { Canvas } from "@napi-rs/canvas";
import { load } from "./node.ts";
import { PRINTS, STUDIES as shown } from "../src/studies/index.ts";
import { render } from "../src/share.ts";

const STUDIES = [...shown, ...PRINTS];
const [imgs, which, sc = "0.4", child] = process.argv.slice(2);
mkdirSync("tmp", { recursive: true });
const names = imgs.split(","), ids = which === "all" ? STUDIES.map((s) => s.id) : which.split(",");
if (!child) {
  const q = [...ids];
  await Promise.all(Array.from({ length: Math.min(6, cpus().length - 2) }, async () => { for (let id = q.shift(); id; id = q.shift()) await new Promise((ok) => spawn(process.execPath, [import.meta.filename, imgs, id!, sc, "1"], { stdio: "inherit" }).on("exit", ok)); }));
} else {
  const ms = await Promise.all(names.map((n) => load(n.includes("/") ? n : `public/samples/${n}.jpg`))), m = ms[0], s = STUDIES.find((x) => x.id === ids[0])!, k = +sc;
  const tex = process.env.TEX, set = Object.fromEntries((process.env.SET ?? "").split("_").filter(Boolean).map((e) => e.split("."))), t = Date.now(), { cv, line } = render({ study: s, m, all: ms, turn: +(process.env.TURN ?? 0), scale: k, set, tex, night: !!process.env.NIGHT }), c = cv as unknown as Canvas;
  writeFileSync(`tmp/${m.name}-${s.id}.png`, c.toBuffer("image/png"));
  console.log(s.id, c.width + "x" + c.height, Date.now() - t + "ms", line ?? "");
}
