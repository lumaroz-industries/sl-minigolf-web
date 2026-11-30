// The admin's content API: same paths and answers as the old site's
// /api/admin/* routes, now backed by the D1 content store.

import { Buffer } from "node:buffer";
import type { Env } from "../index";
import { type User, audit, requireUser } from "../auth";
import { HttpError, body, fail, json } from "../http";
import { isHex } from "../crypto";
import { StorageError, d1Storage, withStorage } from "./storage";
import * as C from "./content";
import { assertSectionPins, assertTopSevenPins, checkLockPassword, isPinned, lockPasswordSet, lockSalt, readPins, setLockVerifier, setPin, useLockDb } from "./locks";
import { playerSections } from "@/content/schema";

const ok = (data: Record<string, unknown> = {}) => json({ ok: true, ...data });

function failure(e: unknown): Response {
  if (e instanceof C.ContentError) return fail(400, e.message, { issues: e.issues });
  if (e instanceof StorageError) return fail(502, e.message);
  throw e;
}

/** Asks GitHub to rebuild the public site (needs the DISPATCH_TOKEN secret). */
export async function requestBuild(env: Env, reason: string) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return false;
  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/deploy.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "sl-minigolf-admin", "X-GitHub-Api-Version": "2022-11-28" },
    body: JSON.stringify({ ref: "main", inputs: { reason: reason.slice(0, 100) } }),
  });
  if (!res.ok) console.error("build request failed", res.status, await res.text());
  return res.ok;
}

export async function adminContent(req: Request, env: Env, path: string, ctx: ExecutionContext): Promise<Response | null> {
  if (!path.startsWith("/api/admin/")) return null;
  const rest = path.slice("/api/admin/".length).split("/").map(decodeURIComponent);
  const known = ["content", "districts", "locks", "lock-password", "sections", "top-seven", "upload", "status", "read", "build"];
  if (!known.includes(rest[0])) return null;

  const m = req.method;
  const user: User = await requireUser(req, env, m === "DELETE" || rest[0] === "lock-password" ? (rest[0] === "lock-password" ? "owner" : "admin") : "editor");
  useLockDb(env.DB);
  const storage = d1Storage(env.DB, user.name);

  // After a successful change: log it and rebuild the public site.
  const done = async (data: Record<string, unknown>, action: string, target?: string) => {
    await audit(env, user, action, target, data.commit ? { commit: data.commit } : undefined);
    if (data.commit) ctx.waitUntil(requestBuild(env, `${action} ${target ?? ""}`));
    return ok(data);
  };

  return withStorage(storage, async () => {
    try {
      const [kind, a, b] = rest;
      const url = new URL(req.url);
      const q = (k: string) => url.searchParams.get(k) ?? "";

      if (kind === "read" && m === "GET") return ok({ data: await read(a, q) });

      if (kind === "content" && a && !b && m === "PUT") {
        const input = await body<Record<string, unknown>>(req, 2 * 1024 * 1024);
        if (a === "updates" || a === "articles") return done(await C.saveEntry(a, input as unknown as C.SaveEntryInput), `${a}.save`, String((input.data as { slug?: string })?.slug ?? ""));
        if (a === "gallery") return done(await C.saveAlbum(input as unknown as C.SaveAlbumInput), "gallery.save", String(input.slug ?? ""));
        if (a === "players") return done(await C.savePlayer(input as never), "players.save", String((input.data as { slug?: string })?.slug ?? ""));
        if (a === "officials") return done(input.order ? await C.reorderOfficials(input.order) : await C.saveOfficial(input as never), input.order ? "officials.reorder" : "officials.save");
        return fail(404, "Not found.");
      }

      if (kind === "content" && a && b && m === "DELETE") {
        if (a === "updates" || a === "articles") return done({ commit: await C.deleteEntry(a, b) }, `${a}.delete`, b);
        if (a === "gallery") return done({ commit: await C.deleteAlbum(b) }, "gallery.delete", b);
        if (a === "players") {
          if (await isPinned(b)) throw new C.ContentError("This player's position is locked. Unlock it first (lock password needed).");
          return done({ commit: await C.deletePlayer(b) }, "players.delete", b);
        }
        if (a === "officials") return done({ commit: await C.deleteOfficial(b) }, "officials.delete", b);
        return fail(404, "Not found.");
      }

      if (kind === "districts" && m === "PUT") {
        const input = await body<{ districts?: unknown; players?: unknown }>(req);
        return a ? done(await C.saveDistrictOrder(a, input.players), "districts.order", a) : done(await C.saveDistricts(input.districts), "districts.save");
      }

      if (kind === "sections" && a && m === "PUT") {
        if (!C.isPlayerSection(a)) return fail(404, "Not found.");
        const input = await body<{ players?: unknown }>(req);
        await assertSectionPins(a, input.players);
        return done(await C.saveSection(a, input.players), "sections.save", a);
      }

      if (kind === "top-seven" && m === "PUT") {
        const input = await body<{ lineup?: Record<string, unknown> }>(req);
        await assertTopSevenPins(input.lineup ?? {});
        return done(await C.saveTopSeven(input.lineup ?? {}), "top-seven.save");
      }

      if (kind === "locks") {
        if (m === "GET") return ok({ pins: await readPins(), salt: await lockSalt(), passwordSet: await lockPasswordSet() });
        const input = await body<{ section?: unknown; key?: unknown; locked?: unknown; password?: unknown }>(req);
        if (m === "POST") return (await checkLockPassword(input.password)) ? ok() : fail(403, "Wrong lock password.");
        if (m === "PUT") {
          const [lists, topSeven] = await Promise.all([Promise.all(playerSections.map((s) => C.readSection(s))), C.readTopSeven()]);
          const sections = Object.fromEntries(playerSections.map((s, i) => [s, lists[i]])) as Parameters<typeof setPin>[1]["sections"];
          return done(await setPin(input, { sections, topSeven }), input.locked ? "locks.lock" : "locks.unlock", String(input.key ?? ""));
        }
      }

      // Owners set (or change) the lock password: the browser sends the stretched value.
      if (kind === "lock-password" && m === "POST") {
        const input = await body<{ verifier?: unknown }>(req);
        if (!isHex(input.verifier, 64)) return fail(400, "Invalid password data.");
        await setLockVerifier(input.verifier);
        await audit(env, user, "locks.password");
        return ok();
      }

      if (kind === "upload" && m === "POST") {
        const size = Number(req.headers.get("content-length") ?? 0);
        if (size > 4 * 1024 * 1024) throw new C.ContentError("This photo is too large.");
        const data = Buffer.from(await req.arrayBuffer());
        if (!data.length) throw new C.ContentError("The photo was empty.");
        const collection = q("collection");
        if (collection === "updates" || collection === "articles" || collection === "players" || collection === "officials")
          return ok(await C.processImage(collection, q("slug"), q("name") || "photo.jpg", data, Number(q("width")), Number(q("height"))));
        if (collection === "gallery") return ok(await C.processGalleryVariant(q("slug"), q("id"), Number(q("w")), data));
        if (collection === "gallery-og") return ok(await C.processGalleryPreview(data));
        return fail(404, "Not found.");
      }

      // Which commit the live site was built from, and the newest one.
      if (kind === "status" && m === "GET") {
        const latest = await env.DB.prepare("select coalesce(max(id), 0) as id from commits").first<{ id: number }>();
        const built = await env.ASSETS.fetch(new Request(new URL("/build.json", req.url))).then((r) => (r.ok ? r.json<{ commit?: string }>() : null)).catch(() => null);
        return ok({ commit: built?.commit ?? null, latest: String(latest?.id ?? 0), autoBuild: !!env.GITHUB_TOKEN });
      }

      // Rebuild by hand (admins).
      if (kind === "build" && m === "POST") {
        if (user.role === "editor") return fail(403, "Your account can't do this.");
        const started = await requestBuild(env, "manual");
        await audit(env, user, "build.request");
        return started ? ok() : fail(503, "Automatic publishing isn't set up yet.");
      }
      return fail(404, "Not found.");
    } catch (e) {
      if (e instanceof HttpError) throw e;
      return failure(e);
    }
  });
}

/** Read-only data for the admin pages. */
async function read(name: string, q: (k: string) => string): Promise<unknown> {
  switch (name) {
    case "entries": {
      const c = q("collection");
      if (c !== "updates" && c !== "articles") break;
      return C.listEntries(c);
    }
    case "entry": {
      const c = q("collection");
      if (c !== "updates" && c !== "articles") break;
      return C.readEntry(c, q("slug"));
    }
    case "albums":
      return C.listAlbums();
    case "album":
      return C.readAlbum(q("slug"));
    case "players":
      return C.listPlayers();
    case "player":
      return C.readPlayer(q("slug"));
    case "top-seven":
      return C.readTopSeven();
    case "section": {
      const s = q("section");
      if (!C.isPlayerSection(s)) break;
      const [players, order, pins] = await Promise.all([C.listPlayers(), C.readSection(s), readPins()]);
      return { players, order, pins };
    }
    case "districts":
      return C.readDistricts();
    case "officials":
      return C.listOfficials();
    case "official":
      return C.readOfficial(q("slug"));
    case "pins":
      return readPins();
  }
  throw new HttpError(404, "Not found.");
}
