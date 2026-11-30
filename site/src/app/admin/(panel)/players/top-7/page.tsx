"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { TopSevenEditor } from "@/components/admin/TopSevenEditor";
import { Loading, read, useLoad } from "@/components/admin/data";
import type { Pins, PlayerListItem, TopSevenLineup } from "@/lib/admin/types";

export default function TopSevenPage() {
  const r = useLoad(async () => {
    const [lineup, players, pins] = await Promise.all([read<TopSevenLineup>("top-seven"), read<PlayerListItem[]>("players"), read<Pins>("pins")]);
    return { lineup, players, pins: pins["top-seven"] };
  });
  return (
    <>
      <title>Top 7 — Admin</title>
      <PageHead kicker="Players" title="Maharashtra's Top 7" lede="Choose who is in the Top 7 line-up on the Players page. Everyone else is listed in the player directory below it." />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && (
        <TopSevenEditor
          pins={r.data.pins}
          initial={r.data.lineup}
          players={r.data.players.map((p) => ({ slug: p.slug, name: p.name, photo: p.photo, district: p.district, draft: p.draft }))}
        />
      )}
    </>
  );
}
