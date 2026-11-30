"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { OfficialEditor, type OfficialInitial } from "@/components/admin/OfficialEditor";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { OfficialsList } from "@/lib/admin/types";

export default function EditOfficial() {
  const q = useQuery();
  const id = q?.get("id") ?? "";
  const r = useLoad(async () => (id ? Promise.all([read<Record<string, unknown> | null>("official", { slug: id }), read<OfficialsList>("officials")]) : null), [id]);
  if (!q || (r.loading && !r.data)) return <Loading />;
  if (r.error) return <SetupNotice>{r.error}</SetupNotice>;
  const initial = r.data?.[0] as OfficialInitial | null | undefined;
  if (!r.data || !initial) return <SetupNotice>This official doesn&apos;t exist (they may have been deleted).</SetupNotice>;
  return (
    <>
      <title>{`${initial.name ?? id} — Admin`}</title>
      <PageHead kicker="Edit official" title={initial.name ?? id} />
      <OfficialEditor isNew={false} levels={r.data[1].levels} initial={initial} />
    </>
  );
}
