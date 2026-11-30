// Small, repeatable edits to content files in the D1 content store (for
// settings the admin doesn't edit, like site.json). Each patch sets JSON
// fields or adds list items; a file is only written (as one commit) when it
// actually changes, so running this on every deploy is safe.
// Env: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, D1_ID.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const { CLOUDFLARE_ACCOUNT_ID: acc, CLOUDFLARE_API_TOKEN: token, D1_ID: id } = process.env;
if (!acc || !token || !id) throw new Error("Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and D1_ID.");
const query = async (sql, params = []) => {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/d1/database/${id}/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
  });
  const j = await res.json();
  if (!j.success) throw new Error(`D1: ${JSON.stringify(j.errors)}`);
  return j.result;
};

const patches = JSON.parse(readFileSync(new URL("./content-patches.json", import.meta.url), "utf8"));
const at = (obj, dotted) => dotted.split(".").reduce((o, k) => (o[k] ??= {}), obj);
const parentAndKey = (obj, dotted) => {
  const keys = dotted.split(".");
  const last = keys.pop();
  return [keys.length ? at(obj, keys.join(".")) : obj, last];
};

for (const p of patches) {
  const rows = (await query("select hex(data) as h from file_chunks where path = ? order by idx", [p.path]))[0].results;
  if (!rows.length) { console.log(`skip (missing): ${p.path}`); continue; }
  const before = Buffer.concat(rows.map((r) => Buffer.from(r.h, "hex"))).toString("utf8");
  const data = JSON.parse(before);
  for (const [k, v] of Object.entries(p.set ?? {})) { const [o, key] = parentAndKey(data, k); o[key] = v; }
  for (const [k, items] of Object.entries(p.addToList ?? {})) {
    const [o, key] = parentAndKey(data, k);
    const list = Array.isArray(o[key]) ? o[key] : (o[key] = []);
    for (const it of items) if (!list.includes(it)) list.push(it);
  }
  const after = JSON.stringify(data, null, 2) + "\n";
  if (after === before) { console.log(`up to date: ${p.path}`); continue; }
  const buf = Buffer.from(after, "utf8");
  if (buf.length > 45_000) throw new Error(`${p.path} is too large for a patch`);
  const sha = createHash("sha256").update(buf).digest("hex");
  const now = Date.now();
  const next = (await query("select coalesce(max(id), 0) + 1 as id from commits"))[0].results[0].id;
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  await query(
    [
      // Keep the previous version (as the admin does).
      `insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) select ${q(`.history/${next}/${p.path}`)}, mime, size, sha256, chunks, ${now}, created_by from files where path = ${q(p.path)}`,
      `insert or ignore into file_chunks (path, idx, data) select ${q(`.history/${next}/${p.path}`)}, idx, data from file_chunks where path = ${q(p.path)}`,
      `delete from file_chunks where path = ${q(p.path)}`,
      `insert into file_chunks (path, idx, data) values (${q(p.path)}, 0, X'${buf.toString("hex")}')`,
      `update files set size = ${buf.length}, sha256 = ${q(sha)}, chunks = 1, created_at = ${now}, created_by = 'Website update' where path = ${q(p.path)}`,
      `insert into commits (id, at, user_name, message, paths) values (${next}, ${now}, 'Website update', ${q(`Website update: ${p.why}`)}, ${q(JSON.stringify([p.path]))})`,
    ].join(";\n"),
  );
  console.log(`patched: ${p.path} (${p.why}), commit ${next}`);
}
