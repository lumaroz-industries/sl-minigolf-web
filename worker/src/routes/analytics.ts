// Visitor analytics (replaces Upstash) and the counted app download.
//   POST /api/track            one ping per page view (3 small writes)
//   GET  /api/admin/analytics  numbers for the admin dashboard
//   GET  /download             counts, then redirects to the APK on GitHub Releases

import type { Env } from "../index";
import { requireUser } from "../auth";
import { body, istDay, json } from "../http";

export const APK_URL = "https://github.com/lumaroz-industries/sl-mini-golf-association/releases/download/sl-app-v2/SL-Mini-Golf.apk";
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
    if (b?.k === "ping") {
      await env.DB.prepare("insert into live (vid, seen_at, app) values (?, ?, ?) on conflict(vid) do update set seen_at = excluded.seen_at, app = excluded.app").bind(vid, now, app).run();
      return new Response(null, { status: 204 });
    }
    const day = istDay();
    await env.DB.batch([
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
    return Response.redirect(APK_URL, 307);
  }

  if (path === "/api/admin/analytics" && m === "GET") {
    await requireUser(req, env);
    const now = Date.now();
    const day = (n: number) => istDay(now - n * 86400_000);
    const since = { day: day(0), week: day(6), month: day(29) };
    const one = (sql: string, ...args: unknown[]) => env.DB.prepare(sql).bind(...args);
    const [live, visitors, views, series, pages, downloads, cleanup] = await env.DB.batch([
      one("select count(*) as live, coalesce(sum(app), 0) as app from live where seen_at > ?", now - LIVE_MS),
      one(
        `select count(distinct case when day >= ?1 then vid end) as day, count(distinct case when day >= ?2 then vid end) as week,
                count(distinct vid) as month, count(distinct case when app = 1 then vid end) as appMonth from visits where day >= ?3`,
        since.day, since.week, since.month,
      ),
      one("select coalesce(sum(case when day >= ?1 then views end), 0) as day, coalesce(sum(case when day >= ?2 then views end), 0) as week, coalesce(sum(views), 0) as month from page_views where day >= ?3", since.day, since.week, since.month),
      one("select v.day, count(*) as visitors, (select coalesce(sum(views), 0) from page_views p where p.day = v.day) as views from visits v where v.day >= ? group by v.day order by v.day", since.month),
      one("select path, sum(views) as views from page_views where day >= ? group by path order by views desc limit 15", since.week),
      one("select coalesce(sum(count), 0) as total, coalesce(sum(case when day >= ? then count end), 0) as week from downloads", since.week),
      one("delete from live where seen_at < ?", now - LIVE_MS),
    ]);
    void cleanup;
    return json({
      live: live.results[0],
      visitors: visitors.results[0],
      views: views.results[0],
      daily: series.results,
      topPages: pages.results,
      downloads: downloads.results[0],
    });
  }
  return null;
}
