// /api/admin/docs/*  : site content documents with versions and history.
// /api/admin/files*  : uploaded photos, stored in D1 in chunks.
// /api/files/*       : serves an uploaded file (admin previews before a rebuild;
//                      visitors get the static copy made at build time).

import type { Env } from "../index";
import { audit, requireUser } from "../auth";
import { HttpError, body, fail, json } from "../http";
import { sha256 } from "../crypto";

/** The kinds of content the site has. */
export const COLLECTIONS = [
  "site", "home", "contact", "people", "players", "player-lists", "officials", "districts",
  "social", "articles", "article-categories", "updates", "gallery", "gallery-categories", "locks",
] as const;

const ID = /^[a-z0-9][a-z0-9-]{0,99}$/;
const MAX_DOC = 400 * 1024;

function target(collection: string, id?: string) {
  if (!(COLLECTIONS as readonly string[]).includes(collection)) throw new HttpError(404, "Unknown content type.");
  if (id !== undefined && !ID.test(id)) throw new HttpError(400, "Invalid id.");
}

interface DocRow {
  id: string;
  data: string;
  version: number;
  updated_at: number;
  updated_by: string | null;
}
const out = (r: DocRow) => ({ id: r.id, version: r.version, updatedAt: r.updated_at, updatedBy: r.updated_by, data: JSON.parse(r.data) });

export async function content(req: Request, env: Env, path: string): Promise<Response | null> {
  const m = req.method;

  const list = path.match(/^\/api\/admin\/docs\/([a-z-]+)$/);
  if (list && m === "GET") {
    await requireUser(req, env);
    target(list[1]);
    const { results } = await env.DB.prepare("select id, data, version, updated_at, updated_by from docs where collection = ? order by id").bind(list[1]).all<DocRow>();
    return json({ docs: results.map(out) });
  }

  const one = path.match(/^\/api\/admin\/docs\/([a-z-]+)\/([^/]+)$/);
  if (one) {
    const [, collection, id] = one;
    target(collection, id);
    const where = env.DB.prepare("select id, data, version, updated_at, updated_by from docs where collection = ? and id = ?").bind(collection, id);

    if (m === "GET") {
      await requireUser(req, env);
      const row = await where.first<DocRow>();
      return row ? json(out(row)) : fail(404, "Not found.");
    }

    // Save. `version` is the version the editor started from (0 = new). If
    // someone else saved in between, the save is refused instead of overwriting.
    if (m === "PUT") {
      const user = await requireUser(req, env);
      const b = await body<{ data?: unknown; version?: unknown }>(req, MAX_DOC + 1024);
      if (!b.data || typeof b.data !== "object") return fail(400, "Missing data.");
      const data = JSON.stringify(b.data);
      if (data.length > MAX_DOC) return fail(413, "This item is too large.");
      const base = Number(b.version);
      if (!Number.isInteger(base) || base < 0) return fail(400, "Missing version.");
      const now = Date.now();
      const current = await where.first<DocRow>();
      if ((current?.version ?? 0) !== base) {
        return json({ error: `${current?.updated_by ?? "Someone"} saved this in the meantime. Reload to see their changes.`, current: current && out(current) }, 409);
      }
      const stmts = [];
      if (current) {
        stmts.push(env.DB.prepare("insert or replace into doc_history (collection, id, version, data, saved_at, saved_by) values (?, ?, ?, ?, ?, ?)").bind(collection, id, current.version, current.data, current.updated_at, current.updated_by));
        stmts.push(env.DB.prepare("update docs set data = ?, version = version + 1, updated_at = ?, updated_by = ? where collection = ? and id = ? and version = ?").bind(data, now, user.name, collection, id, base));
      } else {
        stmts.push(env.DB.prepare("insert into docs (collection, id, data, version, updated_at, updated_by) values (?, ?, ?, 1, ?, ?)").bind(collection, id, data, now, user.name));
      }
      const res = await env.DB.batch(stmts);
      if (!res.at(-1)?.meta.changes) return fail(409, "Someone saved this in the meantime. Reload to see their changes.");
      await audit(env, user, current ? "doc.update" : "doc.create", `${collection}/${id}`);
      return json({ id, version: base + 1, updatedAt: now });
    }

    if (m === "DELETE") {
      const user = await requireUser(req, env, "admin");
      const current = await where.first<DocRow>();
      if (!current) return fail(404, "Not found.");
      await env.DB.batch([
        env.DB.prepare("insert or replace into doc_history (collection, id, version, data, saved_at, saved_by) values (?, ?, ?, ?, ?, ?)").bind(collection, id, current.version, current.data, current.updated_at, current.updated_by),
        env.DB.prepare("delete from docs where collection = ? and id = ?").bind(collection, id),
      ]);
      await audit(env, user, "doc.delete", `${collection}/${id}`);
      return json({ ok: true });
    }
    return null;
  }

  const hist = path.match(/^\/api\/admin\/history\/([a-z-]+)\/([^/]+)$/);
  if (hist && m === "GET") {
    await requireUser(req, env);
    target(hist[1], hist[2]);
    const { results } = await env.DB.prepare("select version, data, saved_at, saved_by from doc_history where collection = ? and id = ? order by version desc limit 30").bind(hist[1], hist[2]).all<{ version: number; data: string; saved_at: number; saved_by: string }>();
    return json({ versions: results.map((r) => ({ version: r.version, savedAt: r.saved_at, savedBy: r.saved_by, data: JSON.parse(r.data) })) });
  }

  if (path === "/api/admin/files" || path.startsWith("/api/files/")) return files(req, env, path);
  return null;
}

// ---- Files ----

const CHUNK = 1_000_000; // below D1's 2 MB row limit
const MAX_FILE = 15 * 1024 * 1024;
const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", avif: "image/avif", apk: "application/vnd.android.package-archive" };
const FILE_PATH = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_.-]*)*\.[a-z0-9]+$/;

function filePath(p: string | null): { path: string; mime: string } {
  if (!p || p.length > 200 || !FILE_PATH.test(p) || p.includes("..")) throw new HttpError(400, "Invalid file name.");
  const mime = TYPES[p.split(".").pop()!];
  if (!mime) throw new HttpError(400, "This file type isn't allowed.");
  return { path: p, mime };
}

async function files(req: Request, env: Env, path: string): Promise<Response | null> {
  const m = req.method;

  if (path.startsWith("/api/files/") && m === "GET") {
    const { path: p } = filePath(decodeURIComponent(path.slice("/api/files/".length)));
    const meta = await env.DB.prepare("select mime, size, sha256, chunks from files where path = ?").bind(p).first<{ mime: string; size: number; sha256: string; chunks: number }>();
    if (!meta) return fail(404, "Not found.");
    const etag = `"${meta.sha256.slice(0, 32)}"`;
    if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
    const { results } = await env.DB.prepare("select data from file_chunks where path = ? order by idx").bind(p).all<{ data: ArrayBuffer | number[] }>();
    const parts = results.map((r) => (r.data instanceof ArrayBuffer ? new Uint8Array(r.data) : new Uint8Array(r.data)));
    return new Response(new Blob(parts), {
      headers: { "Content-Type": meta.mime, "Content-Length": String(meta.size), ETag: etag, "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" },
    });
  }

  if (path !== "/api/admin/files") return null;
  const url = new URL(req.url);

  if (m === "GET") {
    await requireUser(req, env);
    const prefix = url.searchParams.get("prefix") ?? "";
    const { results } = await env.DB.prepare("select path, mime, size, created_at, created_by from files where path like ? order by path").bind(`${prefix.replace(/[%_]/g, "")}%`).all();
    return json({ files: results });
  }

  if (m === "PUT") {
    const user = await requireUser(req, env);
    const { path: p, mime } = filePath(url.searchParams.get("path"));
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > MAX_FILE) return fail(413, "File too large (max 15 MB).");
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_FILE) return fail(413, "File empty or too large (max 15 MB).");
    const chunks = Math.ceil(bytes.length / CHUNK);
    const stmts = [
      env.DB.prepare("delete from file_chunks where path = ?").bind(p),
      env.DB.prepare("insert or replace into files (path, mime, size, sha256, chunks, created_at, created_by) values (?, ?, ?, ?, ?, ?, ?)").bind(p, mime, bytes.length, await sha256(bytes), chunks, Date.now(), user.name),
    ];
    for (let i = 0; i < chunks; i++) stmts.push(env.DB.prepare("insert into file_chunks (path, idx, data) values (?, ?, ?)").bind(p, i, bytes.slice(i * CHUNK, (i + 1) * CHUNK)));
    await env.DB.batch(stmts);
    await audit(env, user, "file.upload", p, { size: bytes.length });
    return json({ path: p, size: bytes.length, url: `/api/files/${p}` }, 201);
  }

  if (m === "DELETE") {
    const user = await requireUser(req, env, "admin");
    const { path: p } = filePath(url.searchParams.get("path"));
    await env.DB.batch([env.DB.prepare("delete from file_chunks where path = ?").bind(p), env.DB.prepare("delete from files where path = ?").bind(p)]);
    await audit(env, user, "file.delete", p);
    return json({ ok: true });
  }
  return null;
}
