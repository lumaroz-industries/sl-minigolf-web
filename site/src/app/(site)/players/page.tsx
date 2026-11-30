import type { Metadata } from "next";
import { findNavItem } from "@/config/navigation";
import { getDistrictsContent, getPlayers, getPlayersPageContent, getSectionPlayers, getTopSeven, sameDistrict } from "@/content/repository";
import { playerSections, type PlayerSection } from "@/content/schema";

/** Level sections shown on the page, in order. */
const SHOWN: readonly PlayerSection[] = playerSections;
import { PlayerDirectory } from "@/components/players/PlayerDirectory";
import { initialsOf, medalTotals, totalMedals } from "@/lib/players";
import { DistrictSection, LevelSection, TopSevenLineup } from "@/components/players/legend/Sections";
import type { LegendPlayer } from "@/components/players/legend/LegendCard";
import styles from "./page.module.css";

const item = findNavItem("/players");

export const metadata: Metadata = {
  title: item.label,
  description: item.summary,
  alternates: { canonical: "/players" },
};

export default async function PlayersPage() {
  const [content, top, players, districts, ...sectionLists] = await Promise.all([getPlayersPageContent(), getTopSeven(), getPlayers(), getDistrictsContent(), ...SHOWN.map((s) => getSectionPlayers(s))]);
  const topSlugs = new Set(top.map((t) => t.slug));
  const card = (p: (typeof players)[number], photo = p.photo?.src): LegendPlayer => ({
    slug: p.slug,
    name: p.name,
    photo,
    district: p.district,
    level: p.card ?? "state",
    medals: medalTotals(p),
    topSeven: topSlugs.has(p.slug),
  });

  // Top 7 in screen order: left (outer → inner), the centre, right (inner → outer).
  const left = top.filter((t) => t.side === "left").sort((a, b) => (b.place ?? 0) - (a.place ?? 0));
  const right = top.filter((t) => t.side === "right").sort((a, b) => (a.place ?? 9) - (b.place ?? 9));
  const lineup = [...left, ...top.filter((t) => t.side === "center"), ...right].map((t) => ({ ...card(t.player), center: t.side === "center" }));

  const directory = players.map((p) => {
    const medals = medalTotals(p);
    return {
      slug: p.slug,
      name: p.name,
      initials: initialsOf(p.name),
      gender: p.gender,
      district: p.district,
      photo: p.photo?.src,
      medals,
      total: totalMedals(medals),
      level: p.card ?? "state",
      results: p.results.map((r) => ({ level: r.level, year: r.year, medal: r.medal })),
      topSeven: topSlugs.has(p.slug),
    };
  });

  return (
    <div className={styles.page}>
      <TopSevenLineup players={lineup} kicker={content.kicker} heading={content.heading} intro={content.intro} note={content.note} />
      {SHOWN.map((section, i) => (
        <LevelSection
          key={section}
          id={section}
          theme={section}
          kicker={content[section].kicker}
          heading={content[section].heading}
          intro={content[section].intro}
          // The International card can have its own photo.
          players={sectionLists[i].map((p) => card(p, section === "international" ? (p.intlPhoto ?? p.photo)?.src : p.photo?.src))}
        />
      ))}
      <DistrictSection {...districts} districts={districts.districts.map((x) => ({ slug: x.slug, name: x.name, players: players.filter((p) => sameDistrict(p.district, x.name)).length }))} />
      <PlayerDirectory players={directory} {...content.directory} />
    </div>
  );
}
