"use client";

import { useEffect, useState } from "react";
import { api } from "./client";
import a from "./analytics.module.css";

type Period = { day: number; week: number; month: number; total: number };
/** Numbers from GET /api/admin/analytics. All calendar periods use IST. */
export interface Stats {
  live: number;
  liveApp: number;
  visitors: Period;
  views: Period;
  app: { users: number; downloads: number; button: number };
  /** The bio link page (/links): distinct browsers and total opens. */
  links?: { people: Period; opens: Period };
  daily: Array<{ day: string; visitors: number; views: number }>;
  pages: Array<{ path: string; views: number }>;
  at: number;
}

const PERIODS = [
  { id: "day", label: "Today" },
  { id: "week", label: "Last 7 days" },
  { id: "month", label: "Last 30 days" },
  { id: "total", label: "Lifetime" },
] as const;
type Range = "week" | "month";
const RANGES: Array<{ id: Range; label: string }> = [
  { id: "week", label: "Last 7 days" },
  { id: "month", label: "Last 30 days" },
];

const fmt = (n: number | undefined) => typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-IN") : "—";
const date = (d: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${d}T00:00:00+05:30`).toLocaleDateString("en-IN", { ...options, timeZone: "Asia/Kolkata" });
const dateLabel = (d: string) => date(d, { weekday: "short", day: "numeric", month: "short" });
const PAGE_NAMES: Record<string, string> = { "/links": "Bio link", "/": "Home", "/players": "Players", "/officials": "Officials", "/articles": "Articles", "/updates": "Updates", "/gallery": "Gallery", "/social-media": "Social Media", "/contact": "Contact" };
const pageName = (p: string) => PAGE_NAMES[p] ?? p;

/** The Analytics page's numbers, refreshed every 15 seconds. */
export function AnalyticsBoard({ initial }: { initial: Stats }) {
  const [s, setS] = useState(initial);
  const [range, setRange] = useState<Range>("week");
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let alive = true;
    let loading = false;
    const load = async () => {
      if (document.visibilityState !== "visible" || loading) return;
      loading = true;
      const r = await api("GET", "/api/admin/analytics");
      loading = false;
      if (!alive) return;
      if (r.ok && r.stats) (setS(r.stats as Stats), setStale(false));
      else setStale(true);
    };
    const t = window.setInterval(load, 15_000);
    document.addEventListener("visibilitychange", load);
    return () => ((alive = false), window.clearInterval(t), document.removeEventListener("visibilitychange", load));
  }, []);

  const shown = range === "week" ? s.daily.slice(-7) : s.daily;
  const max = Math.max(1, ...shown.map((d) => d.visitors));
  const today = s.daily.at(-1)?.day;

  return (
    <div className={a.board}>
      <section className={a.overview} aria-labelledby="traffic-title">
        <div className={a.overviewHeading}>
          <h2 id="traffic-title" className={a.sectionTitle}>Website traffic</h2>
          <span className={a.calendar}>Indian Standard Time (IST)</span>
        </div>
        <div className={a.periodGrid}>
          {PERIODS.map(({ id, label }) => (
            <article key={id} className={`${a.card} ${a.periodCard}`} data-period={id}>
              <h3 className={a.label}>{label}</h3>
              {id === "day" && today && <p className={a.periodDate}>{date(today, { day: "numeric", month: "short", year: "numeric" })}</p>}
              {id === "total" && <p className={a.periodDate}>Since Cloudflare tracking began</p>}
              <dl className={a.periodMetrics}>
                <div>
                  <dt>Unique visitors</dt>
                  <dd>{fmt(s.visitors[id])}</dd>
                </div>
                <div>
                  <dt>Page views</dt>
                  <dd>{fmt(s.views[id])}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
        <p className={a.note}>Visitors are deduplicated by anonymous browser ID within each period. A returning visitor can appear on multiple days, but counts only once in each period's total.</p>
      </section>

      <section className={`${a.card} ${a.visits}`} aria-labelledby="trend-title">
        <div className={a.trendHead}>
          <div>
            <h2 id="trend-title" className={a.sectionTitle}>Daily traffic</h2>
            <p className={a.sub}>Unique visitors per day</p>
          </div>
          <div className={a.tabs} role="group" aria-label="Daily traffic range">
            {RANGES.map((r) => (
              <button key={r.id} type="button" aria-pressed={range === r.id} className={a.tab} onClick={() => setRange(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className={a.chart} data-range={range} aria-hidden="true">
          {shown.map((d, i) => (
            <div key={d.day} className={a.barWrap} title={`${dateLabel(d.day)}: ${fmt(d.visitors)} visitors, ${fmt(d.views)} page views`}>
              {range === "week" && <span className={a.barCount}>{fmt(d.visitors)}</span>}
              <span className={a.barTrack}><span className={a.bar} data-zero={d.visitors === 0 || undefined} style={{ height: `${(d.visitors / max) * 100}%` }} /></span>
              {(range === "week" || (i % 7 === 0 && i < shown.length - 4) || i === shown.length - 1) && (
                <span className={a.barLabel}>{date(d.day, { day: "numeric", month: range === "week" ? undefined : "short" })}</span>
              )}
            </div>
          ))}
        </div>
        <div className={a.tableWrap}>
          <table className={a.dailyTable}>
            <caption>{range === "week" ? "Exact counts · last 7 days" : "Exact counts · last 30 days"}</caption>
            <thead>
              <tr><th scope="col">Date (IST)</th><th scope="col">Visitors</th><th scope="col">Page views</th></tr>
            </thead>
            <tbody>
              {[...shown].reverse().map((d) => (
                <tr key={d.day} data-today={d.day === today || undefined}>
                  <th scope="row"><time dateTime={d.day}>{dateLabel(d.day)}</time>{d.day === today && <span className={a.todayTag}>Today</span>}</th>
                  <td>{fmt(d.visitors)}</td>
                  <td>{fmt(d.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${a.card} ${a.live}`} aria-live="polite">
        <span className={a.dot} aria-hidden="true" />
        <div>
          <p className={a.label}>Live now</p>
          <p className={a.big}>{fmt(s.live)}</p>
          <p className={a.sub}>
            {s.live === 1 ? "visitor" : "visitors"} in the last three minutes{s.liveApp ? ` · ${fmt(s.liveApp)} in the app` : ""}
          </p>
        </div>
      </section>

      <section className={`${a.card} ${a.app}`}>
        <p className={a.label}>Android app</p>
        <dl className={a.split}>
          <div>
            <dt>Opened the app</dt>
            <dd>{fmt(s.app.users)}</dd>
          </div>
          <div>
            <dt>APK downloads · all time</dt>
            <dd>{fmt(s.app.downloads)}</dd>
          </div>
        </dl>
        <p className={a.note}>
          Opened the app: phones that have opened the app, each counted once (counting restarted on 3 Dec 2026). APK downloads include the previous GitHub release downloads and downloads recorded here.
        </p>
      </section>

      {s.links && (
        <section className={`${a.card} ${a.bio}`}>
          <p className={a.label}>Bio link · /links</p>
          <p className={a.sub}>Visitors who opened the Instagram bio link page</p>
          <dl className={a.bioGrid}>
            {PERIODS.map(({ label, id }) => (
              <div key={id}>
                <dt>{label}</dt>
                <dd>
                  <b>{fmt(s.links!.people[id])}</b>
                  <span>
                    {fmt(s.links!.opens[id])} {s.links!.opens[id] === 1 ? "open" : "opens"}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className={`${a.card} ${a.pages}`}>
        <p className={a.label}>Most visited pages · last 7 days</p>
        {s.pages.length === 0 ? (
          <p className={a.sub}>No visits recorded yet.</p>
        ) : (
          <ol className={a.list}>
            {s.pages.map((p) => (
              <li key={p.path}>
                <span>{pageName(p.path)}</span>
                <b>{fmt(p.views)}</b>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className={a.foot}>
        Updated {new Date(s.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" })} IST
        {stale ? " · couldn't refresh, retrying" : ""}. Analytics counts are anonymous.
      </p>
      <p className={a.foot}>
        Lifetime totals cover visits recorded since the move to Cloudflare. Earlier visits from the old website are not included.
      </p>
    </div>
  );
}
