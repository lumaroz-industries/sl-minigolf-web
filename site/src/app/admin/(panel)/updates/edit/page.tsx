"use client";

import { UpdateEditor, type UpdateInitial } from "@/components/admin/UpdateEditor";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { Entry, ListItem } from "@/lib/admin/types";

export default function EditUpdate() {
  const q = useQuery();
  const slug = q?.get("slug") ?? "";
  const r = useLoad(async () => (slug ? Promise.all([read<Entry | null>("entry", { collection: "updates", slug }), read<ListItem[]>("entries", { collection: "articles" })]) : null), [slug]);
  if (!q || (r.loading && !r.data)) return <Loading />;
  if (r.error) return <SetupNotice>{r.error}</SetupNotice>;
  if (!r.data || !r.data[0]) return <SetupNotice>This update doesn&apos;t exist (it may have been deleted).</SetupNotice>;
  const [entry, articles] = r.data;
  const initial = entry.data as UpdateInitial;
  return (
    <>
      <title>{`${initial.title ?? slug} — Admin`}</title>
      <PageHead kicker="Edit update" title={initial.title ?? slug} />
      <UpdateEditor key={slug} isNew={false} initial={{ ...initial, slug }} body={entry.body} articles={articles.filter((a) => !a.draft || a.slug === initial.article).map((a) => ({ slug: a.slug, title: a.title }))} />
      <div style={{ marginTop: 40 }}>
        <DeleteButton collection="updates" slug={slug} title={initial.title ?? slug} after="/admin/updates" />
      </div>
    </>
  );
}
