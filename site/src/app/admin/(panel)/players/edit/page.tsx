"use client";

import Link from "next/link";
import { PlayerEditor, type PlayerInitial } from "@/components/admin/PlayerEditor";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { DistrictsData, TopSevenLineup } from "@/lib/admin/types";
import s from "@/components/admin/admin.module.css";

export default function EditPlayer() {
  const q = useQuery();
  const slug = q?.get("slug") ?? "";
  const district = q?.get("district") ?? undefined;
  const r = useLoad(async () => (slug ? Promise.all([read<Record<string, unknown> | null>("player", { slug }), read<TopSevenLineup>("top-seven"), read<DistrictsData>("districts")]) : null), [slug]);
  if (!q || (r.loading && !r.data)) return <Loading />;
  if (r.error) return <SetupNotice>{r.error}</SetupNotice>;
  if (!r.data || !r.data[0]) return <SetupNotice>This player doesn&apos;t exist (it may have been deleted). <Link href="/admin/players">Back to players</Link></SetupNotice>;
  const [player, top, d] = r.data;
  const districts = d.districts.map((x) => x.name);
  const preset = districts.find((x) => x.toLowerCase() === district?.trim().toLowerCase());
  const initial = player as PlayerInitial;
  const inTop = Object.values(top).includes(slug);
  return (
    <>
      <title>{`${initial.name ?? slug} — Admin`}</title>
      <PageHead kicker={inTop ? "Edit player · Top 7" : "Edit player"} title={initial.name ?? slug} />
      <p className={s.help} style={{ margin: "-12px 0 22px" }}>
        {inTop ? "In Maharashtra's Top 7." : "Not in the Top 7 — listed in the player directory."}{" "}
        <Link href="/admin/players/top-7" style={{ color: "var(--gold)", textDecoration: "underline" }}>
          {inTop ? "Change the Top 7" : "Add to the Top 7"}
        </Link>
      </p>
      {preset && (
        <p className={`${s.help} ${s.ok}`} style={{ margin: "-8px 0 18px" }}>
          District set to {preset}. Press Update to show {initial.name ?? "them"} on the {preset} page too (their photo and card stay as they are).
        </p>
      )}
      <PlayerEditor key={slug} isNew={false} initial={{ ...initial, ...(preset ? { district: preset } : {}), slug, draft: initial.draft === true }} districts={districts} />
      {!inTop && (
        <div style={{ marginTop: 40 }}>
          <DeleteButton collection="players" slug={slug} title={initial.name ?? slug} after="/admin/players" />
        </div>
      )}
    </>
  );
}
