"use client";

import { useLoad, read, Loading } from "./data";
import { PageHead, SetupNotice } from "./Page";
import { SectionEditor } from "./SectionEditor";

const TEXT = {
  international: { title: "International players", where: "below the Top 7" },
  national: { title: "National players", where: "below the International players" },
  state: { title: "State players", where: "below the National players" },
} as const;

interface SectionData {
  order: string[];
  players: Array<{ slug: string; name: string; photo?: string; district?: string; draft: boolean; topSeven: boolean; card?: "state" | "national" | "international" }>;
  pins: Record<string, Record<string, number>>;
}

/** The admin page for one level section (International, National or State players). */
export function SectionPage({ section }: { section: "international" | "national" | "state" }) {
  const r = useLoad(() => read<SectionData>("section", { section }), [section]);
  const tx = TEXT[section];
  return (
    <>
      <title>{`${tx.title} — Admin`}</title>
      <PageHead kicker="Players" title={tx.title} lede={`Choose who appears in the ${tx.title} section of the Players page (${tx.where}), and in what order. A player can be in more than one section.`} />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      {r.data && (
        <SectionEditor
          section={section}
          pins={r.data.pins[section] ?? {}}
          initial={r.data.order.filter((slug) => r.data!.players.some((p) => p.slug === slug))}
          players={r.data.players.map((p) => ({ slug: p.slug, name: p.name, photo: p.photo, district: p.district, draft: p.draft, topSeven: p.topSeven, card: p.card }))}
        />
      )}
    </>
  );
}
