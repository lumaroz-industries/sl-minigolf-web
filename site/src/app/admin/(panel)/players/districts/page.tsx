"use client";

import { districtLevel } from "@/content/schema";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { DistrictsEditor } from "@/components/admin/DistrictsEditor";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { DistrictsData, OfficialsList, PlayerListItem } from "@/lib/admin/types";

export default function DistrictsAdmin() {
  const r = useLoad(async () => {
    const [d, players, officials] = await Promise.all([read<DistrictsData>("districts"), read<PlayerListItem[]>("players"), read<OfficialsList>("officials")]);
    return {
      rows: d.districts.map((x) => ({
        slug: x.slug,
        name: x.name,
        official: x.official ?? "",
        players: players.filter((p) => !p.draft && p.district?.trim().toLowerCase() === x.name.toLowerCase()).length,
        own: officials.officials.find((o) => o.level === districtLevel(x.slug)),
      })),
      officials: officials.officials.filter((o) => !o.draft).map((o) => ({ id: o.id, name: o.name, role: o.role })),
    };
  });
  return (
    <>
      <title>Districts — Admin</title>
      <PageHead
        kicker="Players"
        title="Districts"
        lede="Each district gets a button on the Players page and its own page: its main official on top, then its players. A player shows on a district's page when their District is set to it (in their profile)."
      />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && <DistrictsEditor initial={r.data.rows} officials={r.data.officials} />}
    </>
  );
}
