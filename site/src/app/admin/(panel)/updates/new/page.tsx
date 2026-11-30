"use client";

import { UpdateEditor } from "@/components/admin/UpdateEditor";
import { PageHead } from "@/components/admin/Page";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { ListItem } from "@/lib/admin/types";

export default function NewUpdate() {
  const r = useLoad(() => read<ListItem[]>("entries", { collection: "articles" }));
  return (
    <>
      <title>New update — Admin</title>
      <PageHead kicker="Updates" title="New update" />
      {r.loading && !r.data && <Loading />}
      {!r.loading && <UpdateEditor isNew initial={{}} body="" articles={(r.data ?? []).filter((a) => !a.draft).map((a) => ({ slug: a.slug, title: a.title }))} />}
    </>
  );
}
