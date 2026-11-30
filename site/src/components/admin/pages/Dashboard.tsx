"use client";

import Link from "next/link";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import s from "@/components/admin/admin.module.css";
import c from "@/components/admin/credits.module.css";
import { Greeting } from "@/components/admin/Greeting";
import { TeamCard } from "@/components/admin/TeamCard";
import type { TeamMember } from "@/lib/admin/team-shared";
import { api } from "@/components/admin/client";
import { read, useLoad } from "@/components/admin/data";

export function Dashboard({ owner, dev }: { owner: TeamMember; dev: TeamMember }) {
  const counts = useLoad(async () => {
    const [u, a, g, p, o] = await Promise.all([
      read<unknown[]>("entries", { collection: "updates" }),
      read<unknown[]>("entries", { collection: "articles" }),
      read<unknown[]>("albums"),
      read<unknown[]>("players"),
      read<{ officials: unknown[] }>("officials"),
    ]);
    return { updates: u.length, articles: a.length, gallery: g.length, players: p.length, officials: o.officials.length };
  });
  const status = useLoad(async () => (await api("GET", "/api/admin/status")) as { autoBuild?: boolean });
  const tiles = [
    { href: "/admin/updates", title: "Updates", text: "Short news, tournament announcements, results and events.", n: counts.data?.updates, unit: "update" },
    { href: "/admin/articles", title: "Articles", text: "Longer stories with photos, galleries and videos.", n: counts.data?.articles, unit: "article" },
    { href: "/admin/gallery", title: "Gallery", text: "Photo albums from tournaments and players.", n: counts.data?.gallery, unit: "album" },
    { href: "/admin/players", title: "Players", text: "The Maharashtra player directory and every player's results.", n: counts.data?.players, unit: "player" },
    { href: "/admin/officials", title: "Officials", text: "The officials of India and Maharashtra, with their cards.", n: counts.data?.officials, unit: "official" },
    { href: "/admin/card-maker", title: "Card Maker", text: "Turn a portrait into a finished player-card photo.", n: undefined, unit: "tool" },
  ];
  return (
    <>
      <PageHead kicker="SL Mini Golf Association" title="Admin" lede="Write, edit and publish. Everything you publish appears on the website about a minute or two later." />
      <div style={{ marginBottom: 28 }}>
        <Greeting dev={{ name: dev.name, url: dev.instagram?.url }} />
      </div>
      {status.data && !status.data.autoBuild && (
        <SetupNotice>
          <b>Automatic publishing is not switched on yet.</b> Changes are saved, and go live with the next deploy. To make them go live by themselves, add the <code>DISPATCH_TOKEN</code> secret (see the README).
        </SetupNotice>
      )}
      {counts.error && <SetupNotice>{counts.error}</SetupNotice>}
      <div className={s.grid}>
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className={s.tile}>
            <span className={s.tileTop}>
              <span className={s.tileNum}>{t.n === undefined ? "◆" : t.n}</span>
              <span className={s.count}>{t.n === undefined ? (t.unit === "tool" ? "Tool" : "—") : `${t.unit}${t.n === 1 ? "" : "s"}`}</span>
            </span>
            <span className={s.tileTitle}>{t.title}</span>
            <p>{t.text}</p>
            <span className={s.tileGo}>
              Open
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        ))}
      </div>

      <section className={c.team} aria-label="The team">
        <p className={c.teamHead}>The team behind SL Admin</p>
        <TeamCard
          person={dev}
          finish="diamond"
          kicker="Built & maintained by"
          text="Designed and engineered this admin panel and the website. Found a bug or want something new? Message me directly."
        />
        <TeamCard person={owner} finish="gold" kicker="Founder & Owner" text="SL Mini Golf Association — putting Indian mini golf and its players in the spotlight." />
      </section>
    </>
  );
}
