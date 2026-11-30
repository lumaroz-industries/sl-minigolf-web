// Writes worker/wrangler.json, creating the D1 database and R2 bucket on the
// first deploy (and reusing them afterwards). Runs in GitHub Actions.
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const sh = (c) => execSync(c, { cwd: "worker", encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const DB = "sl-minigolf-db", BUCKET = "sl-minigolf-files", NAME = "sl-minigolf";
let dbs = JSON.parse(sh("npx wrangler d1 list --json"));
let db = dbs.find((d) => d.name === DB);
if (!db) { sh(`npx wrangler d1 create ${DB}`); db = JSON.parse(sh("npx wrangler d1 list --json")).find((d) => d.name === DB); }
const buckets = sh("npx wrangler r2 bucket list");
if (!buckets.includes(BUCKET)) sh(`npx wrangler r2 bucket create ${BUCKET}`);
const config = {
  $schema: "node_modules/wrangler/config-schema.json",
  name: NAME,
  main: "src/index.ts",
  compatibility_date: "2026-11-01",
  assets: { directory: process.env.ASSETS_DIR || "./public", binding: "ASSETS", run_worker_first: ["/api/*", "/download", "/download/*"] },
  d1_databases: [{ binding: "DB", database_name: DB, database_id: db.uuid, migrations_dir: "migrations" }],
  r2_buckets: [{ binding: "FILES", bucket_name: BUCKET }],
  observability: { enabled: true },
};
writeFileSync("worker/wrangler.json", JSON.stringify(config, null, 2));
console.log("wrangler.json ready; D1", db.uuid);
