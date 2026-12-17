import Link from "next/link";
import { LegendCard, type LegendPlayer } from "./LegendCard";
import { SeeAll } from "./SeeAll";
import s from "./Sections.module.css";

/** How many players a level section shows before "See all" (the directory holds everyone). */
export const SECTION_PREVIEW = 12;

function SectionHead({ kicker, heading, intro, count }: { kicker: string; heading: string; intro?: string; count?: number }) {
  const words = heading.trim().split(/\s+/);
  const last = words.pop();
  return (
    <header className={s.head}>
      <span className={s.kicker}>
        <i aria-hidden="true" />
        {kicker}
        {count !== undefined && <b className="num">{count}</b>}
      </span>
      <h2 className={s.title}>
        {words.join(" ")} <em>{last}</em>
      </h2>
      {intro && <p className={s.intro}>{intro}</p>}
    </header>
  );
}

/** Maharashtra's Top 7: a gold line-up, the centre card standing tallest. */
export function TopSevenLineup({ players, kicker, heading, intro, note }: { players: Array<LegendPlayer & { center?: boolean }>; kicker: string; heading: string; intro: string; note?: string }) {
  return (
    <section className={s.section} data-theme="top" aria-labelledby="top-title">
      <div className="container">
        <header className={s.head}>
          <span className={s.kicker}>
            <i aria-hidden="true" />
            {kicker}
          </span>
          <h1 id="top-title" className={s.title}>
            {heading.replace(/\s*\d+$/, "")} <span className={s.seven}>{heading.match(/\d+$/)?.[0] ?? ""}</span>
          </h1>
          <p className={s.intro}>{intro}</p>
        </header>
      </div>
      <ol className={s.lineup}>
        {players.map((p, i) => (
          <li key={p.slug} data-center={p.center || undefined}>
            <LegendCard p={{ ...p, topSeven: true }} variant="top" priority={i < 4} sizes={p.center ? "(max-width: 1100px) 60vw, 280px" : "(max-width: 1100px) 46vw, 210px"} />
          </li>
        ))}
      </ol>
      {note && <p className={`container ${s.note}`}>{note}</p>}
    </section>
  );
}

/** A level section (International, National, State): the first players and a way to see them all. */
export function LevelSection({ id, theme, kicker, heading, intro, players, hole }: { id: string; theme: "international" | "national" | "state"; kicker: string; heading: string; intro?: string; players: LegendPlayer[]; hole?: number }) {
  if (!players.length) return null;
  const shown = players.slice(0, SECTION_PREVIEW);
  return (
    <section className={s.section} data-theme={theme} id={id} aria-labelledby={`${id}-title`} style={hole ? ({ "--hole": `"${String(hole).padStart(2, "0")}"` } as React.CSSProperties) : undefined}>
      <div className="container">
        <div id={`${id}-title`}>
          <SectionHead kicker={kicker} heading={heading} intro={intro} count={players.length} />
        </div>
        <ul className={s.grid}>
          {shown.map((p) => (
            <li key={p.slug}>
              <LegendCard p={p} />
            </li>
          ))}
        </ul>
        {players.length > shown.length && (
          <SeeAll className={s.all} level={theme}>
            See all {players.length} {theme} players
            <span aria-hidden="true">→</span>
          </SeeAll>
        )}
      </div>
    </section>
  );
}

/** Players by district: one link per district. */
export function DistrictSection({ kicker, heading, intro, districts, hole }: { kicker: string; heading: string; intro: string; districts: Array<{ slug: string; name: string; players: number }>; hole?: number }) {
  if (!districts.length) return null;
  return (
    <section className={s.section} data-theme="districts" id="districts" aria-labelledby="districts-title" style={hole ? ({ "--hole": `"${String(hole).padStart(2, "0")}"` } as React.CSSProperties) : undefined}>
      <div className="container">
        <div id="districts-title">
          <SectionHead kicker={kicker} heading={heading} intro={intro} count={districts.length} />
        </div>
        <ul className={s.districts}>
          {districts.map((x) => (
            <li key={x.slug}>
              <Link href={`/players/districts/${x.slug}`} className={s.district}>
                <span className={s.pin} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                </span>
                <span className={s.districtText}>
                  <b>{x.name}</b>
                  <small>
                    {x.players} player{x.players === 1 ? "" : "s"}
                  </small>
                </span>
                <span className={s.arrow} aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
