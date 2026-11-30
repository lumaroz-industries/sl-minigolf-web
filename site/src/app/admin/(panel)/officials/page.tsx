"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { OfficialsList } from "@/components/admin/OfficialsList";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { OfficialsList as OfficialsData } from "@/lib/admin/types";

export default function OfficialsAdmin() {
  const r = useLoad(() => read<OfficialsData>("officials"));
  return (
    <>
      <title>Officials — Admin</title>
      <PageHead
        kicker="Officials"
        title="Officials"
        lede="The officials on the Officials page, by level. Add, edit or remove them, change their photos, and set the order they appear in."
        action={{ href: "/admin/officials/new", label: "+ New official" }}
      />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && <OfficialsList levels={r.data.levels} initial={r.data.officials} />}
    </>
  );
}
