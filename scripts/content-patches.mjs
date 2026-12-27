// Small, repeatable edits to content files in the D1 content store (for
// settings the admin doesn't edit, like site.json). Each patch sets JSON
// fields or adds list items; a file is only written (as one commit) when it
// actually changes, so running this on every deploy is safe.
//
// A patch with "once": "<id>" runs a single time (a marker is kept in D1), so
// later admin edits are never undone. It can also "create" new files (player
// records, photos) from scripts/content-files/: a file is only added when it
// doesn't exist yet, or "remove" files (kept in history). Ops: set, setDefault (only when missing), addToList,
// addToListBy ({ key, items }: adds objects whose key isn't in the list yet).
// "ifEquals": { "<field>": value } only applies the JSON ops while those fields
// still hold those values (e.g. a cut-out only for the photo it was made from);
// otherwise the patch is skipped (and tried again on the next deploy).
// "textPath" with "replaceText": [{ from, to }] edits a text file (an article's
// markdown): each "from" becomes "to" wherever it appears; nothing else changes.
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
const FILES = new URL("./content-files/", import.meta.url);
const at = (obj, dotted) => dotted.split(".").reduce((o, k) => (o[k] ??= {}), obj);
const parentAndKey = (obj, dotted) => {
  const keys = dotted.split(".");
  const last = keys.pop();
  return [keys.length ? at(obj, keys.join(".")) : obj, last];
};
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const MIME = { json: "application/json", md: "text/markdown; charset=utf-8", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
const SAFE = /^(src\/content\/sources\/local|public)\/[A-Za-z0-9._/-]+$/;
const exists = async (p) => (await query("select 1 as x from files where path = ?", [p]))[0].results.length > 0;
const nextCommit = async () => (await query("select coalesce(max(id), 0) + 1 as id from commits"))[0].results[0].id;
const PIECE = 40_000; // bytes per statement (hex doubles it; D1 statements stay under 100 kB)

/** Adds a new file in pieces; the commit row is written by the caller. */
async function addFile(dest, buf) {
  if (!SAFE.test(dest) || dest.includes("..")) throw new Error(`Unsafe path: ${dest}`);
  const n = Math.max(1, Math.ceil(buf.length / PIECE));
  const sha = createHash("sha256").update(buf).digest("hex");
  // The file row first (its pieces point at it), then the pieces.
  await query(`delete from file_chunks where path = ${q(dest)}`);
  await query(`insert or replace into files (path, mime, size, sha256, chunks, created_at, created_by) values (${q(dest)}, ${q(MIME[dest.split(".").pop().toLowerCase()] ?? "application/octet-stream")}, ${buf.length}, ${q(sha)}, ${n}, ${Date.now()}, 'Website update')`);
  try {
    for (let i = 0; i < n; i++) await query(`insert into file_chunks (path, idx, data) values (${q(dest)}, ${i}, X'${buf.subarray(i * PIECE, (i + 1) * PIECE).toString("hex")}')`);
  } catch (e) {
    // Don't leave a half-written file behind: the next deploy retries it.
    await query(`delete from file_chunks where path = ${q(dest)}`).catch(() => {});
    await query(`delete from files where path = ${q(dest)}`).catch(() => {});
    throw e;
  }
}

for (const p of patches) {
  const marker = p.once ? `.patches/${p.once}` : null;
  if (marker && (await exists(marker))) { console.log(`already applied: ${p.once}`); continue; }

  // New files (only when missing).
  const created = [];
  for (const c of p.create ?? []) {
    if (await exists(c.path)) { console.log(`exists, kept: ${c.path}`); continue; }
    await addFile(c.path, readFileSync(new URL(c.from, FILES)));
    created.push(c.path);
  }
  if (created.length) {
    const id = await nextCommit();
    await query(`insert into commits (id, at, user_name, message, paths) values (${id}, ${Date.now()}, 'Website update', ${q(`Website update: ${p.why}`)}, ${q(JSON.stringify(created))})`);
    console.log(`created ${created.length} files (${p.why}), commit ${id}`);
  }

  // Files replaced with a new version (the previous one is kept in history).
  for (const r of p.replace ?? []) {
    const id = await nextCommit();
    if (await exists(r.path)) await query([
      `insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) select ${q(`.history/${id}/${r.path}`)}, mime, size, sha256, chunks, ${Date.now()}, created_by from files where path = ${q(r.path)}`,
      `insert or ignore into file_chunks (path, idx, data) select ${q(`.history/${id}/${r.path}`)}, idx, data from file_chunks where path = ${q(r.path)}`,
    ].join(";\n"));
    await addFile(r.path, readFileSync(new URL(r.from, FILES)));
    await query(`insert into commits (id, at, user_name, message, paths) values (${id}, ${Date.now()}, 'Website update', ${q(`Website update: ${p.why}`)}, ${q(JSON.stringify([r.path]))})`);
    console.log(`replaced: ${r.path} (${p.why}), commit ${id}`);
  }

  // Files removed for good (the previous version is kept in history).
  const removed = [];
  for (const r of p.remove ?? []) {
    if (!(await exists(r))) continue;
    const id = await nextCommit();
    await query([
      `insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) select ${q(`.history/${id}/${r}`)}, mime, size, sha256, chunks, ${Date.now()}, created_by from files where path = ${q(r)}`,
      `insert or ignore into file_chunks (path, idx, data) select ${q(`.history/${id}/${r}`)}, idx, data from file_chunks where path = ${q(r)}`,
      `delete from file_chunks where path = ${q(r)}`,
      `delete from files where path = ${q(r)}`,
      `insert into commits (id, at, user_name, message, paths) values (${id}, ${Date.now()}, 'Website update', ${q(`Website update: ${p.why} (removed)`)}, ${q(JSON.stringify([r]))})`,
    ].join(";\n"));
    removed.push(r);
  }
  if (removed.length) console.log(`removed ${removed.length} files (${p.why})`);

  // Text edits in a file (an article's markdown); the previous version is kept in history.
  if (p.textPath) {
    const rows = (await query("select hex(data) as h from file_chunks where path = ? order by idx", [p.textPath]))[0].results;
    if (!rows.length) { console.log(`skip (missing): ${p.textPath}`); continue; }
    const before = Buffer.concat(rows.map((r) => Buffer.from(r.h, "hex"))).toString("utf8");
    let after = before;
    for (const { from, to } of p.replaceText ?? []) after = after.split(from).join(to);
    if (after === before) console.log(`up to date: ${p.textPath}`);
    else {
      const id = await nextCommit();
      await query([
        `insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) select ${q(`.history/${id}/${p.textPath}`)}, mime, size, sha256, chunks, ${Date.now()}, created_by from files where path = ${q(p.textPath)}`,
        `insert or ignore into file_chunks (path, idx, data) select ${q(`.history/${id}/${p.textPath}`)}, idx, data from file_chunks where path = ${q(p.textPath)}`,
      ].join(";\n"));
      await addFile(p.textPath, Buffer.from(after, "utf8"));
      await query(`insert into commits (id, at, user_name, message, paths) values (${id}, ${Date.now()}, 'Website update', ${q(`Website update: ${p.why}`)}, ${q(JSON.stringify([p.textPath]))})`);
      console.log(`patched: ${p.textPath} (${p.why}), commit ${id}`);
    }
  }
  if (p.path) {
    const rows = (await query("select hex(data) as h from file_chunks where path = ? order by idx", [p.path]))[0].results;
    if (!rows.length) { console.log(`skip (missing): ${p.path}`); continue; }
    const before = Buffer.concat(rows.map((r) => Buffer.from(r.h, "hex"))).toString("utf8");
    const data = JSON.parse(before);
    const read = (o, dotted) => dotted.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
    const changed = Object.entries(p.ifEquals ?? {}).filter(([k, v]) => JSON.stringify(read(data, k)) !== JSON.stringify(v));
    if (changed.length) { console.log(`skip (changed since): ${p.path} — ${changed.map(([k]) => k).join(", ")}`); continue; }
    for (const [k, v] of Object.entries(p.set ?? {})) { const [o, key] = parentAndKey(data, k); o[key] = v; }
    for (const [k, v] of Object.entries(p.setDefault ?? {})) { const [o, key] = parentAndKey(data, k); if (o[key] === undefined) o[key] = v; }
    for (const [k, items] of Object.entries(p.addToList ?? {})) {
      const [o, key] = parentAndKey(data, k);
      const list = Array.isArray(o[key]) ? o[key] : (o[key] = []);
      for (const it of items) if (!list.includes(it)) list.push(it);
    }
    for (const [k, { key: by, items }] of Object.entries(p.addToListBy ?? {})) {
      const [o, key] = parentAndKey(data, k);
      const list = Array.isArray(o[key]) ? o[key] : (o[key] = []);
      for (const it of items) if (!list.some((x) => x && x[by] === it[by])) list.push(it);
    }
    const after = JSON.stringify(data, null, 2) + "\n";
    if (after === before) console.log(`up to date: ${p.path}`);
    else {
      const buf = Buffer.from(after, "utf8");
      if (buf.length > 45_000) throw new Error(`${p.path} is too large for a patch`);
      const sha = createHash("sha256").update(buf).digest("hex");
      const now = Date.now();
      const next = await nextCommit();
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
  }
  if (marker) await query(`insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) values (${q(marker)}, 'text/plain', 0, '', 0, ${Date.now()}, 'Website update')`);
}
