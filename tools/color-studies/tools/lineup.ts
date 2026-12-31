// Copies the ranking into the source, so the blog version keeps its order and leaves out what is Terrible: pnpm lineup
import { readFileSync, writeFileSync } from "node:fs";
const { order, bad } = JSON.parse(readFileSync("feedback/ranking.json", "utf8"));
writeFileSync("src/lineup.json", JSON.stringify({ order, bad }, null, 2) + "\n");
console.log(`${order.length} OK, ${bad.length} left out`);
