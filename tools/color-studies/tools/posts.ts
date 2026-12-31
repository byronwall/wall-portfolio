// Studies beside their pictures, ready to attach to a post: node tools/posts.ts <folder> <picture:study…>
import { writeFileSync } from "node:fs"; import { load } from "./node.ts"; import { CREDIT } from "../src/blog.ts"; import { frame, render } from "../src/share.ts"; import { studyBy } from "../src/studies/index.ts";
const [out, ...list] = process.argv.slice(2);
for (const [i, s] of list.entries()) { const [n, id] = s.split(":"), m = await load(`public/samples/${n}.jpg`), q = studyBy(id)!, o = render({ study: q, m, all: [m], framed: true, turn: 0, scale: 1 }), c = frame([m], o.cv, CREDIT); writeFileSync(`${out}/${i + 1}-${n}-${id}.jpg`, (c as never as { toBuffer(t: string, q: number): Buffer }).toBuffer("image/jpeg", 92)); }
