// Writes the content store (D1) out as files for the static build:
//   src/content/sources/local/**  and  public/{players,officials,gallery,articles,updates}/**
// into site/, plus site/public/build.json (which commit this build is from).
//
//   Remote (CI): CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and D1_ID set.
//   Local:       node scripts/pull-content.mjs --sqlite <miniflare sqlite file>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "site");
const CLEAN = ["src/content/sources/local", "public/players", "public/officials", "public/gallery", "public/articles", "public/updates"];
const args = process.argv.slice(2);
const sqliteFile = args[args.indexOf("--sqlite") + 1];

let query;
if (args.includes("--sqlite")) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(sqliteFile, { readOnly: true });
  query = async (sql, params = []) => db.prepare(sql).all(...params);
} else {
  const { CLOUDFLARE_ACCOUNT_ID: acc, CLOUDFLARE_API_TOKEN: token, D1_ID: id } = process.env;
  if (!acc || !token || !id) throw new Error("Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and D1_ID (or use --sqlite).");
  query = async (sql, params = []) => {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/d1/database/${id}/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ sql, params }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.success) return j.result[0].results;
      if (attempt >= 4) throw new Error(`D1 query failed (${res.status}): ${JSON.stringify(j?.errors ?? j)}`);
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  };
}

const files = await query("select path, size, chunks from files where path like 'src/%' or path like 'public/%' order by path");
const commit = (await query("select coalesce(max(id), 0) as id from commits"))[0].id;

for (const d of CLEAN) rmSync(path.join(SITE, d), { recursive: true, force: true });

// Fetch chunk data in batches of about 1.5 MB.
let batch = [], bytes = 0, total = 0;
const flush = async () => {
  if (!batch.length) return;
  const rows = await query(`select path, idx, hex(data) as h from file_chunks where path in (${batch.map(() => "?").join(",")}) order by path, idx`, batch.map((f) => f.path));
  for (const f of batch) {
    const data = Buffer.concat(rows.filter((r) => r.path === f.path).map((r) => Buffer.from(r.h, "hex")));
    if (data.length !== f.size) throw new Error(`${f.path}: expected ${f.size} bytes, got ${data.length}`);
    const dest = path.join(SITE, f.path);
    if (!dest.startsWith(SITE + path.sep) || f.path.includes("..")) throw new Error(`Unsafe path: ${f.path}`);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, data);
    total += data.length;
  }
  batch = []; bytes = 0;
};
for (const f of files) {
  if (bytes + f.size > 1_500_000) await flush();
  batch.push(f); bytes += f.size;
}
await flush();
mkdirSync(path.join(SITE, "src/content/sources/local/gallery"), { recursive: true });
writeFileSync(path.join(SITE, "public/build.json"), JSON.stringify({ commit: String(commit), builtAt: new Date().toISOString() }) + "\n");
console.log(`Pulled ${files.length} files (${(total / 1e6).toFixed(1)} MB), content commit ${commit}.`);
