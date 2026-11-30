"use client";

import Link from "next/link";
import updatesJson from "@/content/sources/local/updates.json";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { formatDate, PageHead, SetupNotice, StatusPill } from "@/components/admin/Page";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { ListItem } from "@/lib/admin/types";
import s from "@/components/admin/admin.module.css";

export default function UpdatesList() {
  const r = useLoad(() => read<ListItem[]>("entries", { collection: "updates" }));
  const labels = updatesJson.typeLabels as Record<string, string>;
  return (
    <>
      <title>Updates — Admin</title>
      <PageHead kicker="Updates" title="Updates" lede="Short news, newest first. Pinned updates stay at the top of the website’s Updates page." action={{ href: "/admin/updates/new", label: "+ New update" }} />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && r.data.length === 0 && <div className={s.empty}>No updates yet. Click “New update” to post the first one.</div>}
      <ul className={s.list}>
        {r.data?.map((u) => (
          <li key={u.slug} className={s.row}>
            <div className={s.rowMain}>
              <Link href={`/admin/updates/edit?slug=${u.slug}`} className={s.rowTitle}>
                {u.title}
              </Link>
              <div className={s.rowMeta}>
                <StatusPill draft={u.draft} invalid={u.invalid} />
                {u.pinned && <span className={s.pill}>Pinned</span>}
                <span>{labels[u.label ?? ""] ?? u.label}</span>
                <span>·</span>
                <span>{formatDate(u.date)}</span>
              </div>
            </div>
            <div className={s.rowActions}>
              <Link href={`/admin/updates/edit?slug=${u.slug}`} className={`${s.btn} ${s.small}`}>
                Edit
              </Link>
              <DeleteButton collection="updates" slug={u.slug} title={u.title} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
