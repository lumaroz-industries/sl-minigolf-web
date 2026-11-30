"use client";

import { PageHead, SetupNotice } from "@/components/admin/Page";
import { CardMaker } from "@/components/admin/CardMaker";
import { read, useLoad, useQuery } from "@/components/admin/data";
import type { PlayerListItem } from "@/lib/admin/types";

export default function CardMakerPage() {
  const q = useQuery();
  const r = useLoad(async () => (await read<PlayerListItem[]>("players")).map((p) => ({ slug: p.slug, name: p.name, photo: p.photo, card: p.card })));
  return (
    <>
      <title>Card Maker — Admin</title>
      <PageHead kicker="Players" title="Card Maker" lede="Turn any portrait into a finished player-card photo: background removed, a studio backdrop, framed for the card." />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {q && <CardMaker key={r.data ? "ready" : "loading"} players={r.data ?? []} initialSlug={q.get("player") ?? undefined} />}
    </>
  );
}
