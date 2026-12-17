"use client";

import { read, useLoad, Loading } from "@/components/admin/data";
import Link from "next/link";
import type { PlayerListItem } from "@/lib/admin/types";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { PageHead, SetupNotice, StatusPill } from "@/components/admin/Page";
import s from "@/components/admin/admin.module.css";
import { PlayersFilter } from "@/components/admin/PlayersFilter";

export default function PlayersList() {
  const r = useLoad(() => read<PlayerListItem[]>("players"));
  return (
    <>
      <title>Players — Admin</title>
      <PageHead kicker="Players" title="Players" lede="Every Maharashtra player in the directory, with their results. Top 7 and the International, National and State sections are marked." action={{ href: "/admin/players/new", label: "+ New player" }} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "-8px 0 24px" }}>
        <Link href="/admin/players/top-7" className={`${s.btn}`}>
          ★ Choose the Top 7
        </Link>
        <Link href="/admin/players/international" className={`${s.btn}`}>
          ◆ International players
        </Link>
        <Link href="/admin/players/national" className={`${s.btn}`}>
          ▮ National players
        </Link>
        <Link href="/admin/players/state" className={`${s.btn}`}>
          ▲ State players
        </Link>
        <Link href="/admin/players/districts" className={`${s.btn}`}>
          ⌂ Districts
        </Link>
        <span className={s.help} style={{ alignSelf: "center" }}>
          {r.data ? `${r.data.filter((p) => p.topSeven).length} of 7 places filled · ${r.data.filter((p) => p.sections.includes("international")).length} International · ${r.data.filter((p) => p.sections.includes("national")).length} National · ${r.data.filter((p) => p.sections.includes("state")).length} State` : ""}
        </span>
      </div>
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && r.data.length === 0 && <div className={s.empty}>No players yet. Click “New player” to add the first one.</div>}
      {r.data && r.data.length > 0 && (
        <PlayersFilter
          counts={{
            all: r.data.length,
            international: r.data.filter((p) => p.card === "international").length,
            national: r.data.filter((p) => p.card === "national").length,
            state: r.data.filter((p) => (p.card ?? "state") === "state").length,
          }}
        >
      <ul className={s.list}>
        {r.data?.map((p) => (
          <li key={p.slug} className={s.row} data-level={p.card ?? "state"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.photo ? <img className={s.rowThumb} src={p.photo} alt="" style={{ width: 48, height: 60 }} /> : <span className={s.rowThumb} style={{ width: 48, height: 60 }} />}
            <div className={s.rowMain}>
              <Link href={`/admin/players/edit?slug=${p.slug}`} className={s.rowTitle}>
                {p.name}
              </Link>
              <div className={s.rowMeta}>
                <StatusPill draft={p.draft} />
                {p.topSeven && <span className={s.pill}>Top 7</span>}
                {p.sections.map((sec) => (
                  <span key={sec} className={s.pill}>
                    {sec === "international" ? "International" : sec === "national" ? "National" : "State"}
                  </span>
                ))}
                {p.district && <span>{p.district}</span>}
                <span>
                  {p.results} result{p.results === 1 ? "" : "s"}
                </span>
              </div>
            </div>
            <div className={s.rowActions}>
              <Link href={`/admin/players/edit?slug=${p.slug}`} className={`${s.btn} ${s.small}`}>
                Edit
              </Link>
              {!p.topSeven && <DeleteButton collection="players" slug={p.slug} title={p.name} />}
            </div>
          </li>
        ))}
      </ul>
        </PlayersFilter>
      )}
    </>
  );
}
