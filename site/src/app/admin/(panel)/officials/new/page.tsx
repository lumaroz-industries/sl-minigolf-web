"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { OfficialEditor } from "@/components/admin/OfficialEditor";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { OfficialsList } from "@/lib/admin/types";

export default function NewOfficial() {
  const q = useQuery();
  const level = q?.get("level") ?? undefined;
  const r = useLoad(() => read<OfficialsList>("officials"));
  return (
    <>
      <title>New official — Admin</title>
      <PageHead kicker="Officials" title="New official" />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {(!r.data || !q) && !r.error && <Loading />}
      {r.data && q && <OfficialEditor isNew levels={r.data.levels} initial={{ level: level && r.data.levels.some((l) => l.id === level) ? level : undefined }} />}
    </>
  );
}
