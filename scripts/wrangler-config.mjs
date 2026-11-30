// Writes worker/wrangler.json, creating the D1 database on the
// first deploy (and reusing them afterwards). Runs in GitHub Actions.
import { execSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
const sh = (c) => execSync(c, { cwd: "worker", encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const DB = "sl-minigolf-db", NAME = "sl-minigolf";
let dbs = JSON.parse(sh("npx wrangler d1 list --json"));
let db = dbs.find((d) => d.name === DB);
if (!db) { sh(`npx wrangler d1 create ${DB}`); db = JSON.parse(sh("npx wrangler d1 list --json")).find((d) => d.name === DB); }
// Register the account's free workers.dev subdomain on the first deploy.
const api = (path, init = {}) => fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}${path}`, { ...init, headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" } }).then((r) => r.json());
const sub = await api("/workers/subdomain");
if (!sub.result?.subdomain) {
  const made = await api("/workers/subdomain", { method: "PUT", body: JSON.stringify({ subdomain: process.env.WORKERS_SUBDOMAIN || "sl-minigolf-association" }) });
  if (!made.success) { console.error("workers.dev subdomain:", JSON.stringify(made.errors)); process.exit(1); }
  console.log("workers.dev subdomain:", made.result.subdomain);
} else console.log("workers.dev subdomain:", sub.result.subdomain);
const config = {
  $schema: "node_modules/wrangler/config-schema.json",
  name: NAME,
  main: "src/index.ts",
  compatibility_date: "2026-11-01",
  compatibility_flags: ["nodejs_compat"],
  // The built site (site/out). The Worker runs first only for the API and downloads;
  // other paths reach it only when no static file matched.
  assets: { directory: process.env.ASSETS_DIR || "../site/out", binding: "ASSETS", run_worker_first: ["/api/*", "/download", "/download/*"] },
  vars: { GITHUB_REPO: process.env.GITHUB_REPOSITORY || "lumaroz-industries/sl-minigolf-web" },
  d1_databases: [{ binding: "DB", database_name: DB, database_id: db.uuid, migrations_dir: "migrations" }],
  workers_dev: true,
  observability: { enabled: true },
};
writeFileSync("worker/wrangler.json", JSON.stringify(config, null, 2));
if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `D1_ID=${db.uuid}\n`);
console.log("wrangler.json ready; D1", db.uuid);
