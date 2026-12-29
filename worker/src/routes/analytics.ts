// Visitor analytics (replaces Upstash) and the counted app download.
//   POST /api/track            one ping per page view (3 small writes)
//   GET  /api/admin/analytics  numbers for the admin dashboard
//   GET  /download             counts, then redirects to the newest public app APK on GitHub Releases
//   GET  /download/admin       redirects to the newest SL Admin APK (not counted)

import type { Env } from "../index";
import { requireUser } from "../auth";
import { body, istDay, json } from "../http";

/** The Android apps, served by the website itself (the deploy puts the newest releases there). */
const APK = { app: "/app/SL-Mini-Golf.apk", admin: "/app/SL-Admin.apk" };
/**
 * Until 27 Dec 2026 the apps were downloaded from the old repository's releases,
 * where GitHub counted 108 downloads; from that day the website counts them itself.
 */
const OLD_GITHUB_DOWNLOADS = 108;
const SERVED_HERE_FROM = "2026-12-27";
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
    return Response.redirect(new URL(APK.app, req.url).toString(), 307);
  }

  if (path === "/download/admin" || path === "/download/admin/") {
    return Response.redirect(new URL(APK.admin, req.url).toString(), 307);
  }

  if (path === "/api/admin/analytics" && m === "GET") {
    await requireUser(req, env);
    return json({ ok: true, stats: await stats(env) });
  }
  return null;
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
      `select count(distinct case when day >= ?1 then vid end) as day, count(distinct case when day >= ?2 then vid end) as week, count(distinct case when day >= ?3 then vid end) as month, count(distinct vid) as total
       from visits`,
      since.day, since.week, since.month,
    ),
    one("select coalesce(sum(case when day >= ?1 then views end), 0) as day, coalesce(sum(case when day >= ?2 then views end), 0) as week, coalesce(sum(case when day >= ?3 then views end), 0) as month, coalesce(sum(views), 0) as total from page_views", since.day, since.week, since.month),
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
    visitors: visitors.results[0] as Period,
    views: views.results[0] as Period,
    app: { users: (app.results[0] as { users: number }).users, downloads: Math.max(OLD_GITHUB_DOWNLOADS + (await downloadsSince(env, SERVED_HERE_FROM)), button), button },
    links: { people: linkPeople.results[0] as Period, opens: linkOpens.results[0] as Period },
    daily,
    pages: pages.results as Array<{ path: string; views: number }>,
    at: now,
  };
}

/** App downloads the website counted from a day on (the "Get the app" button). */
async function downloadsSince(env: Env, day: string): Promise<number> {
  const row = await env.DB.prepare("select coalesce(sum(count), 0) as n from downloads where day >= ?").bind(day).first<{ n: number }>();
  return row?.n ?? 0;
}
