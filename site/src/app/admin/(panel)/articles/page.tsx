"use client";

import Link from "next/link";
import categories from "@/content/sources/local/article-categories.json";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { isProtected } from "@/config/protected-content";
import { formatDate, PageHead, SetupNotice, StatusPill } from "@/components/admin/Page";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { ListItem } from "@/lib/admin/types";
import s from "@/components/admin/admin.module.css";

export default function ArticlesList() {
  const r = useLoad(() => read<ListItem[]>("entries", { collection: "articles" }));
  return (
    <>
      <title>Articles — Admin</title>
      <PageHead kicker="Articles" title="Articles" lede="Longer stories: player journeys, tournament reports, guides and community news." action={{ href: "/admin/articles/new", label: "+ New article" }} />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && r.data.length === 0 && <div className={s.empty}>No articles yet. Click “New article” to write the first one.</div>}
      <ul className={s.list}>
        {r.data?.map((a) => (
          <li key={a.slug} className={s.row}>
            <div className={s.rowMain}>
              <Link href={`/admin/articles/edit?slug=${a.slug}`} className={s.rowTitle}>
                {a.title}
              </Link>
              <div className={s.rowMeta}>
                <StatusPill draft={a.draft} invalid={a.invalid} />
                <span>{categories.find((c) => c.id === a.label)?.label ?? a.label}</span>
                <span>·</span>
                <span>{formatDate(a.date)}</span>
              </div>
            </div>
            <div className={s.rowActions}>
              <Link href={`/admin/articles/edit?slug=${a.slug}`} className={`${s.btn} ${s.small}`}>
                Edit
              </Link>
              {isProtected("articles", a.slug) ? (
                <span className={`${s.pill} ${s.pillLive}`} title="Can only be removed in the source code">
                  Protected
                </span>
              ) : (
                <DeleteButton collection="articles" slug={a.slug} title={a.title} />
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
