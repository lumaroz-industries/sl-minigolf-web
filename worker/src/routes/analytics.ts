// Visitor analytics (replaces Upstash) and the counted app download.
//   POST /api/track            one ping per page view (3 small writes)
//   GET  /api/admin/analytics  numbers for the admin dashboard
//   GET  /download             counts, then redirects to the newest public app APK on GitHub Releases
//   GET  /download/admin       redirects to the newest SL Admin APK (not counted)

import type { Env } from "../index";
import { requireUser } from "../auth";
import { body, istDay, json } from "../http";

const REPO = "lumaroz-industries/sl-mini-golf-association";
/** Used only if GitHub can't be reached and nothing is cached yet. */
const FALLBACK = {
  app: `https://github.com/${REPO}/releases/download/sl-app-v5/SL-Mini-Golf.apk`,
  admin: `https://github.com/${REPO}/releases/download/sl-admin-v6/SL-Admin.apk`,
};
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|python|curl|wget|httpclient/i;
const LIVE_MS = 3 * 60_000; // pages ping every 90 s while visible

export async function analytics(req: Request, env: Env, path: string): Promise<Response | null> {
  const m = req.method;

  if (path === "/api/track" && m === "POST") {
    if (BOT.test(req.headers.get("user-agent") ?? "")) return new Response(null, { status: 204 });
    const b = await body(req, 2048).catch(() => null);
    // Body from the site's Tracker: { v: visitor id, p: path, a: in the app, k: "view" | "ping" }
    const vid = typeof b?.v === "string" && /^[a-z0-9-]{8,40}$/i.test(b.v) ? b.v : null;
    const page = typeof b?.p === "string" && /^\/[\w\-/.]{0,120}$/.test(b.p) ? b.p.replace(/\/+$/, "") || "/" : null;
    if (!vid || !page || page.startsWith("/admin")) return new Response(null, { status: 204 });
    const app = b?.a === true ? 1 : 0;
    const now = Date.now();
    const day = istDay();
    // Each phone that opens the app is counted once, forever.
    const device = env.DB.prepare("insert or ignore into app_devices (vid, first_day) values (?, ?)").bind(vid, day);
    if (b?.k === "ping") {
      await env.DB.batch([
        env.DB.prepare("insert into live (vid, seen_at, app) values (?, ?, ?) on conflict(vid) do update set seen_at = excluded.seen_at, app = excluded.app").bind(vid, now, app),
        ...(app ? [device] : []),
      ]);
      return new Response(null, { status: 204 });
    }
    await env.DB.batch([
      ...(app ? [device] : []),
      ...(page === "/links" ? [env.DB.prepare("insert into link_visits (day, vid, opens) values (?, ?, 1) on conflict(day, vid) do update set opens = opens + 1").bind(day, vid)] : []),
      env.DB.prepare("insert into visits (day, vid, app) values (?, ?, ?) on conflict(day, vid) do update set app = max(app, excluded.app)").bind(day, vid, app),
      env.DB.prepare("insert into page_views (day, path, views) values (?, ?, 1) on conflict(day, path) do update set views = views + 1").bind(day, page),
      env.DB.prepare("insert into live (vid, seen_at, app) values (?, ?, ?) on conflict(vid) do update set seen_at = excluded.seen_at, app = excluded.app").bind(vid, now, app),
    ]);
    return new Response(null, { status: 204 });
  }

  if (path === "/download" || path === "/download/") {
    if (!BOT.test(req.headers.get("user-agent") ?? "")) {
      await env.DB.prepare("insert into downloads (day, count) values (?, 1) on conflict(day) do update set count = count + 1").bind(istDay()).run();
    }
    return Response.redirect(await latestApk(env, "app"), 307);
  }

  if (path === "/download/admin" || path === "/download/admin/") {
    return Response.redirect(await latestApk(env, "admin"), 307);
  }

  if (path === "/api/admin/analytics" && m === "GET") {
    await requireUser(req, env);
    return json({ ok: true, stats: await stats(env) });
  }
  return null;
}

/**
 * The newest APK of an app on GitHub Releases (tags sl-app-vN / sl-admin-vN),
 * so a new release needs no code change. Cached for 10 minutes.
 */
async function latestApk(env: Env, kind: "app" | "admin"): Promise<string> {
  const key = `apk_${kind}`;
  const cached = await env.DB.prepare("select value from meta where key = ?").bind(key).first<{ value: string }>();
  const [url, at] = (cached?.value ?? "|0").split("|");
  if (url && Date.now() - Number(at) < 600_000) return url;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { "User-Agent": "sl-minigolf-download", Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(String(res.status));
    const releases = await res.json<Array<{ tag_name: string; draft: boolean; assets: Array<{ name: string; browser_download_url: string }> }>>();
    const version = (t: string) => Number(t.match(/-v(\d+)$/)?.[1] ?? -1);
    const best = releases
      .filter((r) => !r.draft && r.tag_name.startsWith(`sl-${kind}-v`))
      .sort((a, b) => version(b.tag_name) - version(a.tag_name))
      .map((r) => r.assets.find((a) => a.name.endsWith(".apk")))
      .find(Boolean);
    if (!best) throw new Error("no release");
    await env.DB.prepare("insert or replace into meta (key, value) values (?, ?)").bind(key, `${best.browser_download_url}|${Date.now()}`).run();
    return best.browser_download_url;
  } catch {
    return url || FALLBACK[kind];
  }
}

/** All-time APK downloads counted by GitHub (cached for an hour). */
async function githubDownloads(env: Env): Promise<number> {
  const cached = await env.DB.prepare("select value from meta where key = 'gh_downloads'").first<{ value: string }>();
  const [count, at] = (cached?.value ?? "0|0").split("|").map(Number);
  if (Date.now() - at < 3600_000) return count;
  try {
    const res = await fetch("https://api.github.com/repos/lumaroz-industries/sl-mini-golf-association/releases?per_page=100", { headers: { "User-Agent": "sl-minigolf-analytics", Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(String(res.status));
    const releases = await res.json<Array<{ assets: Array<{ name: string; download_count: number }> }>>();
    const n = releases.flatMap((r) => r.assets).filter((a) => a.name.endsWith(".apk")).reduce((t, a) => t + a.download_count, 0);
    await env.DB.prepare("insert or replace into meta (key, value) values ('gh_downloads', ?)").bind(`${n}|${Date.now()}`).run();
    return n;
  } catch {
    return count;
  }
}

type Period = { day: number; week: number; month: number; total: number };

/** The admin's Analytics numbers (same shape as the old site's). */
async function stats(env: Env) {
  const now = Date.now();
  const day = (n: number) => istDay(now - n * 86400_000);
  const since = { day: day(0), week: day(6), month: day(29) };
  const one = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args);
  const [live, visitors, views, perDay, viewsPerDay, pages, app, downloads, linkPeople, linkOpens] = await env.DB.batch([
    one("select count(*) as n, coalesce(sum(app), 0) as app from live where seen_at > ?", now - LIVE_MS),
    one(
      `select count(distinct case when day >= ?1 then vid end) as day, count(distinct case when day >= ?2 then vid end) as week, count(distinct vid) as month
       from visits where day >= ?3`,
      since.day, since.week, since.month,
    ),
    one("select coalesce(sum(case when day >= ?1 then views end), 0) as day, coalesce(sum(case when day >= ?2 then views end), 0) as week, coalesce(sum(views), 0) as month from page_views where day >= ?3", since.day, since.week, since.month),
    one("select day, count(*) as visitors from visits where day >= ? group by day", since.month),
    one("select day, sum(views) as views from page_views where day >= ? group by day", since.month),
    one("select path, sum(views) as views from page_views where day >= ? group by path order by views desc limit 12", since.week),
    one("select count(*) as users from app_devices"),
    one("select coalesce(sum(count), 0) as total from downloads"),
    one(
      `select count(distinct case when day >= ?1 then vid end) as day, count(distinct case when day >= ?2 then vid end) as week,
              count(distinct case when day >= ?3 then vid end) as month, count(distinct vid) as total from link_visits`,
      since.day, since.week, since.month,
    ),
    one(
      `select coalesce(sum(case when day >= ?1 then opens end), 0) as day, coalesce(sum(case when day >= ?2 then opens end), 0) as week,
              coalesce(sum(case when day >= ?3 then opens end), 0) as month, coalesce(sum(opens), 0) as total from link_visits`,
      since.day, since.week, since.month,
    ),
  ]);
  const v = new Map((perDay.results as Array<{ day: string; visitors: number }>).map((r) => [r.day, r.visitors]));
  const pv = new Map((viewsPerDay.results as Array<{ day: string; views: number }>).map((r) => [r.day, r.views]));
  const daily = Array.from({ length: 30 }, (_, i) => day(29 - i)).map((d) => ({ day: d, visitors: v.get(d) ?? 0, views: pv.get(d) ?? 0 }));
  const l = live.results[0] as { n: number; app: number };
  const button = (downloads.results[0] as { total: number }).total;
  return {
    live: l.n,
    liveApp: l.app,
    visitors: visitors.results[0] as { day: number; week: number; month: number },
    views: views.results[0] as { day: number; week: number; month: number },
    app: { users: (app.results[0] as { users: number }).users, downloads: Math.max(await githubDownloads(env), button), button },
    links: { people: linkPeople.results[0] as Period, opens: linkOpens.results[0] as Period },
    daily,
    pages: pages.results as Array<{ path: string; views: number }>,
    at: now,
  };
}
