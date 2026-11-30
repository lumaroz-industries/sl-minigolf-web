import type { Metadata } from "next";
import { findNavItem } from "@/config/navigation";
import { getDistrictsContent, getPlayers, getPlayersPageContent, getSectionPlayers, getTopSeven, sameDistrict } from "@/content/repository";
import { playerSections, type PlayerSection } from "@/content/schema";

/** Level sections shown on the page, in order. */
const SHOWN: readonly PlayerSection[] = playerSections;
import { PlayerDirectory } from "@/components/players/PlayerDirectory";
import { initialsOf, medalTotals, totalMedals } from "@/lib/players";
import { DistrictSection, LevelSection } from "@/components/players/legend/Sections";
import ls from "@/components/players/legend/Sections.module.css";
import { MedalDefs } from "@/components/players/MedalDefs";
import { TopSeven } from "@/components/players/TopSeven";
import { buildSlots } from "@/components/players/slots";
import type { LegendPlayer } from "@/components/players/legend/LegendCard";
import styles from "./page.module.css";

const item = findNavItem("/players");

export const metadata: Metadata = {
  title: item.label,
  description: item.summary,
  alternates: { canonical: "/players" },
};

/** Wraps a trailing number in the heading (e.g. "Top 7") for the foil treatment. */
function Heading({ text }: { text: string }) {
  const m = text.match(/^(.*?)(\d+)$/);
  if (!m) return <>{text}</>;
  return (
    <>
      {m[1]}
      <span className={styles.foilNumber}>{m[2]}</span>
    </>
  );
}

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

  const slots = buildSlots(top);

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
      {/* Maharashtra's Top 7: the original line-up and its animation, on the gold section. */}
      <section className={`${ls.section} ${styles.featured}`} data-theme="top" aria-labelledby="top-title">
        <header className={`container ${styles.header}`}>
          <span className={styles.kicker}>{content.kicker}</span>
          <h1 id="top-title" className={styles.title}>
            <Heading text={content.heading} />
          </h1>
          <p className={styles.intro}>{content.intro}</p>
        </header>
        <div className={styles.stageWrap}>
          <TopSeven slots={slots} revealLabel={content.revealLabel} />
        </div>
        <p className={`container ${styles.note}`}>{content.note}</p>
      </section>
      <MedalDefs />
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
