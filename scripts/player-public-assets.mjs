// Only publisher-approved roster photos belong in public build output.
// This works on CI's pulled copy, never the D1 content store.
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const site = fileURLToPath(new URL("../site/", import.meta.url));
const media = path.join(site, "public", "players");
if (process.env.PLAYERS_PUBLIC !== "1") {
  rmSync(media, { recursive: true, force: true });
  process.exit(0);
}
const records = path.join(site, "src/content/sources/local/players");
const allowed = new Set();
if (existsSync(records)) for (const f of readdirSync(records).filter(f => f.endsWith(".json"))) {
  const p = JSON.parse(readFileSync(path.join(records, f), "utf8"));
  if (p.draft === true) continue;
  for (const a of [p.photo, p.intlPhoto, p.cutout]) {
    if (typeof a?.src === "string" && a.src.startsWith("/players/")) allowed.add(a.src);
  }
}
let removed = 0;
function prune(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) prune(f);
    else if (!allowed.has("/" + path.relative(path.join(site, "public"), f).split(path.sep).join("/"))) {
      rmSync(f); removed++;
    }
  }
}
if (existsSync(media)) prune(media);
console.log(`Player photo publication filter: ${allowed.size} approved references; ${removed} private or unreferenced files excluded.`);
