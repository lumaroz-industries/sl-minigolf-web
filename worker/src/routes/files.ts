// Content photos that the latest build doesn't have yet (just published in the
// admin): served straight from the D1 content store until the rebuild is live.
// The Worker only runs here when no static file matched the request.

import type { Env } from "../index";
import { requireUser } from "../auth";
import { mimeOf } from "../admin/storage";

const CONTENT_FILE = /^\/(players|officials|gallery|articles|updates)\/[a-z0-9._/-]+\.(webp|png|jpe?g|avif)$/;

// A newly uploaded raw player photo may be served before the next build,
// but a draft or unreferenced photo remains restricted to signed-in admins.
async function publishedPlayerPhoto(env: Env, path: string): Promise<boolean> {
  if (env.PLAYERS_PUBLIC !== "1") return false;
  const slug = path.split("/")[2];
  if (!/^[a-z0-9-]+$/.test(slug ?? "")) return false;
  const file = `src/content/sources/local/players/${slug}.json`;
  const { results } = await env.DB.prepare("select data from file_chunks where path = ? order by idx").bind(file).all<{ data: ArrayBuffer | number[] }>();
  if (!results.length) return false;
  try {
    const record = JSON.parse(await new Blob(results.map(r => new Uint8Array(r.data instanceof ArrayBuffer ? r.data : r.data))).text());
    return record.slug === slug && record.draft !== true &&
      [record.photo, record.intlPhoto, record.cutout].some(p => p?.src === path);
  } catch { return false; }
}

export async function contentFile(req: Request, env: Env, path: string): Promise<Response | null> {
  if (req.method !== "GET" || !CONTENT_FILE.test(path) || path.includes("..")) return null;
  const privatePlayer = path.startsWith("/players/") && !(await publishedPlayerPhoto(env, path));
  if (privatePlayer) {
    try { await requireUser(req, env); }
    catch { return new Response("Not found", {status: 404, headers: {"Cache-Control": "no-store"}}); }
  }
  const key = `public${path}`;
  const meta = await env.DB.prepare("select sha256 from files where path = ?").bind(key).first<{ sha256: string }>();
  if (!meta) return null;
  const etag = `"${meta.sha256.slice(0, 32)}"`;
  if (!privatePlayer && req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  const { results } = await env.DB.prepare("select data from file_chunks where path = ? order by idx").bind(key).all<{ data: ArrayBuffer | number[] }>();
  const parts = results.map((r) => new Uint8Array(r.data instanceof ArrayBuffer ? r.data : r.data));
  return new Response(new Blob(parts), {
    headers: { "Content-Type": mimeOf(key), ETag: etag, "Cache-Control": privatePlayer ? "private, no-store" : "public, max-age=60", "X-Content-Type-Options": "nosniff" },
  });
}
