import type { Metadata } from "next";
import { findNavItem } from "@/config/navigation";
import { ComingSoon } from "@/components/placeholder/ComingSoon";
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
  // Hidden for now: kept out of search results until it's shown again.
  ...(item.status === "live" ? {} : { robots: { index: false, follow: false } }),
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
  // Hidden (or not ready): the placeholder instead of the page; nothing is removed.
  if (item.status !== "live") return <ComingSoon item={item} />;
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

  // Buttons under the Top 7 that jump to each level section shown on the page, then the districts.
  const LABELS: Record<PlayerSection, string> = { international: "International", national: "National", state: "State" };
  // Each section shown is a hole on the course, numbered in page order (the Top 7 is hole 01).
  const holeOf = (id: string) => 2 + jumps.findIndex((j) => j.id === id);
  const jumps = [
    ...SHOWN.map((s, i) => ({ id: s, label: LABELS[s], count: `${sectionLists[i].length} players` })).filter((_, i) => sectionLists[i].length > 0),
    ...(districts.districts.length ? [{ id: "districts", label: "District", count: `${districts.districts.length} districts` }] : []),
  ];
  // The number in the heading ("Top 7"), drawn huge behind the line-up.
  const topNumber = content.heading.match(/(\d+)\s*$/)?.[1];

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
      <div className={`container ${styles.launchpad}`}>
        <div className={styles.launchLead}>
          <span className="kicker">SL Mini Golf Association</span>
          <h1>Meet the <em>players.</em></h1>
          <p>Find the people representing the sport, from local districts to the international stage.</p>
          <a className={styles.launchAction} href="#directory-title">Search player directory</a>
        </div>
        <div className={styles.launchStats}>
          <div><b>{players.length}</b><span>Players</span></div>
          <div><b>{districts.districts.length}</b><span>Districts</span></div>
          <div><b>{players.reduce((n,p)=>n+totalMedals(medalTotals(p)),0)}</b><span>Medals</span></div>
          <a href="#top-title">Featured line-up</a>
        </div>
      </div>
      {/* Maharashtra's Top 7: the original line-up and its animation, on the gold section. */}
      <section className={`${ls.section} ${styles.featured}`} data-theme="top" aria-labelledby="top-title">
        {topNumber && (
          <span className={styles.giant} aria-hidden="true">
            {topNumber}
          </span>
        )}
        <header className={`container ${styles.header}`}>
          <span className={styles.kicker}>{content.kicker}</span>
          <h2 id="top-title" className={styles.title}>
            <Heading text={content.heading} />
          </h2>
          <p className={styles.intro}>{content.intro}</p>
        </header>
        <div className={styles.stageWrap}>
          <TopSeven slots={slots} revealLabel={content.revealLabel} />
        </div>
        <p className={`container ${styles.note}`}>{content.note}</p>
        {jumps.length > 0 && (
          <nav className={`container ${styles.jump}`} aria-label="Jump to a section" style={{ "--n": jumps.length } as React.CSSProperties}>
            {jumps.map((j, i) => (
              <a key={j.id} href={`#${j.id}`} className={styles.jumpLink} data-theme={j.id}>
                <span className={styles.jumpNo} aria-hidden="true">
                  {String(i + 2).padStart(2, "0")}
                </span>
                <span className={styles.jumpLabel}>{j.label}</span>
                <span className={styles.jumpCount}>{j.count}</span>
                <span className={styles.jumpArrow} aria-hidden="true">
                  ↓
                </span>
              </a>
            ))}
          </nav>
        )}
      </section>
      <MedalDefs />
      <PlayerDirectory players={directory} {...content.directory} />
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
          hole={holeOf(section)}
        />
      ))}
      <DistrictSection {...districts} hole={holeOf("districts")} districts={districts.districts.map((x) => ({ slug: x.slug, name: x.name, players: players.filter((p) => sameDistrict(p.district, x.name)).length }))} />
    </div>
  );
}
