"use client";

import { ArticleEditor, type ArticleInitial } from "@/components/admin/ArticleEditor";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { isProtected } from "@/config/protected-content";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { Entry } from "@/lib/admin/types";
import { articleEditorProps } from "../editorProps";

export default function EditArticle() {
  const q = useQuery();
  const slug = q?.get("slug") ?? "";
  const r = useLoad(async () => (slug ? read<Entry | null>("entry", { collection: "articles", slug }) : null), [slug]);
  if (!q || (r.loading && !r.data)) return <Loading />;
  if (r.error) return <SetupNotice>{r.error}</SetupNotice>;
  if (!r.data) return <SetupNotice>This article doesn&apos;t exist (it may have been deleted).</SetupNotice>;
  const initial = r.data.data as ArticleInitial;
  return (
    <>
      <title>{`${initial.title ?? slug} — Admin`}</title>
      <PageHead kicker="Edit article" title={initial.title ?? slug} />
      <ArticleEditor key={slug} isNew={false} initial={{ ...initial, slug }} body={r.data.body} {...articleEditorProps} />
      {!isProtected("articles", slug) && (
        <div style={{ marginTop: 40 }}>
          <DeleteButton collection="articles" slug={slug} title={initial.title ?? slug} after="/admin/articles" />
        </div>
      )}
    </>
  );
}
