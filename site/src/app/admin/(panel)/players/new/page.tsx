"use client";

import { PlayerEditor } from "@/components/admin/PlayerEditor";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { DistrictsData, PlayerListItem } from "@/lib/admin/types";

export default function NewPlayer() {
  const q = useQuery();
  const r = useLoad(() => Promise.all([read<PlayerListItem[]>("players"), read<DistrictsData>("districts")]));
  const districts = r.data?.[1].districts.map((x) => x.name) ?? [];
  const district = q?.get("district") ?? undefined;
  const preset = districts.find((x) => x.toLowerCase() === district?.trim().toLowerCase());
  return (
    <>
      <title>New player — Admin</title>
      <PageHead kicker="Players" title="New player" />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {(!r.data || !q) && !r.error && <Loading />}
      {r.data && q && (
        <PlayerEditor isNew initial={preset ? { district: preset } : {}} districts={districts} existing={r.data[0].map((p) => ({ slug: p.slug, name: p.name, card: p.card, district: p.district }))} />
      )}
    </>
  );
}
