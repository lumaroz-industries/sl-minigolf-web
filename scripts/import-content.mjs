// One-off: turns the old site's content (src/content/sources/local/** and the
// photos in public/{players,officials,gallery,articles,updates}) into SQL for
// the D1 content store. Usage: node import-content.mjs <old-repo-dir> <out.sql>
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error("usage: import-content.mjs <old-repo-dir> <out.sql>");
const ROOTS = ["src/content/sources/local", "public/players", "public/officials", "public/gallery", "public/articles", "public/updates"];
const MIME = { json: "application/json", md: "text/markdown; charset=utf-8", yaml: "text/yaml; charset=utf-8", yml: "text/yaml; charset=utf-8", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", avif: "image/avif", svg: "image/svg+xml" };
const CHUNK = 45_000; // keeps each SQL statement under D1's 100 KB limit

const walk = (dir) => {
  let entries;
  try { entries = readdirSync(dir); } catch { return []; }
  return entries.flatMap((n) => { const p = path.join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
};
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const now = Date.now();
const lines = [];
const paths = [];
for (const r of ROOTS) {
  for (const abs of walk(path.join(root, r))) {
    const rel = path.relative(root, abs).split(path.sep).join("/");
    if (!/^[A-Za-z0-9._/-]+$/.test(rel)) { console.warn("skipped (name):", rel); continue; }
    const ext = rel.split(".").pop().toLowerCase();
    if (!MIME[ext]) { console.warn("skipped (type):", rel); continue; }
    const data = readFileSync(abs);
    const chunks = Math.max(1, Math.ceil(data.length / CHUNK));
    lines.push(`insert into files (path, mime, size, sha256, chunks, created_at, created_by) values (${q(rel)}, ${q(MIME[ext])}, ${data.length}, ${q(createHash("sha256").update(data).digest("hex"))}, ${chunks}, ${now}, 'Import');`);
    for (let i = 0; i < chunks; i++) lines.push(`insert into file_chunks (path, idx, data) values (${q(rel)}, ${i}, X'${data.subarray(i * CHUNK, (i + 1) * CHUNK).toString("hex")}');`);
    paths.push(rel);
  }
}
lines.push(`insert into commits (at, user_name, message, paths) values (${now}, 'Import', 'Imported content from the old website', ${q(JSON.stringify([`${paths.length} files`]))});`);
writeFileSync(out, lines.join("\n") + "\n");
console.log(`${paths.length} files, ${lines.length} statements, ${(statSync(out).size / 1e6).toFixed(1)} MB SQL`);
