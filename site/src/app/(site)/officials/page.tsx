import type { Metadata } from "next";
import { findNavItem } from "@/config/navigation";
import { getOfficialsPageContent } from "@/content/repository";
import { OutlinedTitle } from "@/components/hero/OutlinedTitle";
import { OfficialCard } from "@/components/officials/OfficialCard";
import { OfficialTile } from "@/components/officials/OfficialTile";
import s from "@/components/officials/Officials.module.css";

const item = findNavItem("/officials");

export const metadata: Metadata = {
  title: item.label,
  description: item.summary,
  alternates: { canonical: "/officials" },
};

export default async function OfficialsPage() {
  const content = await getOfficialsPageContent();
  const levels = content.levels.map((lv) => {
    const list = content.officials.filter((o) => o.level === lv.id);
    return { ...lv, list, count: list.length };
  });

  return (
    <div className={s.page}>
      <div className={s.glow} aria-hidden="true" />

      <div className={`container ${s.hero}`}>
        <header className={s.header}>
          <span className="kicker">{content.kicker}</span>
          <OutlinedTitle text={content.heading} className={s.title} />
          <p className={s.intro}>{content.intro}</p>
        </header>
        {/* The levels at a glance: one panel per level, jumping to its section. */}
        <nav className={s.levelsPanel} aria-label="Officials by level">
          {levels.map((lv, li) => (
            <a key={lv.id} href={`#level-${lv.id}`} className={s.levelLink} data-accent={lv.accent}>
              <span className={s.levelLinkNo}>{String(li + 1).padStart(2, "0")}</span>
              <span className={s.levelLinkText}>
                <span className={s.levelLinkSub}>{lv.subtitle}</span>
                <span className={s.levelLinkTitle}>
                  <i aria-hidden="true" />
                  {lv.title}
                </span>
              </span>
              <span className={s.levelLinkCount}>
                <b>{lv.count}</b>
                {lv.count === 1 ? "official" : "officials"}
              </span>
            </a>
          ))}
        </nav>
      </div>

      {levels.map((lv, li) => (
        <section key={lv.id} id={`level-${lv.id}`} className={s.level} data-accent={lv.accent} aria-labelledby={`level-title-${lv.id}`}>
          <div className="container">
            <header className={s.levelHead}>
              <span className={s.levelNo} aria-hidden="true">
                {String(li + 1).padStart(2, "0")}
              </span>
              <div>
                <span className={s.levelSub}>{lv.subtitle}</span>
                <h2 id={`level-title-${lv.id}`} className={s.levelTitle}>
                  {lv.title}
                </h2>
                {lv.note && <p className={s.levelNote}>{lv.note}</p>}
                {lv.organisation &&
                  (lv.organisation.url ? (
                    <a className={s.orgBadge} href={lv.organisation.url} target="_blank" rel="noopener noreferrer">
                      {lv.organisation.short && <b>{lv.organisation.short}</b>}
                      {lv.organisation.name} <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <span className={s.orgBadge}>
                      {lv.organisation.short && <b>{lv.organisation.short}</b>}
                      {lv.organisation.name}
                    </span>
                  ))}
              </div>
              <span className={s.levelBand} aria-hidden="true" />
            </header>

            {/* The lead official (first in the arranged order) on the full credential card, the rest as a committee grid. */}
            {lv.list.length > 0 && (
              <div className={s.lead}>
                <OfficialCard official={lv.list[0]} revealLabel={content.revealLabel} levelName={lv.title} orgShort={lv.list[0].organisation && lv.list[0].organisation === lv.organisation?.name ? lv.organisation.short : undefined} />
              </div>
            )}
            <ul className={lv.list.length > 0 ? s.committee : s.grid}>
              {lv.list.length > 0
                ? lv.list.slice(1).map((o, i) => (
                    <li key={o.id} style={{ "--i": i } as React.CSSProperties}>
                      <OfficialTile official={o} levelName={lv.title} accent={lv.accent} orgShort={o.organisation && o.organisation === lv.organisation?.name ? lv.organisation.short : undefined} />
                    </li>
                  ))
                : // One full-width "to be announced" card is enough to hold the place.
                  Array.from({ length: Math.min(1, lv.placeholders) }, (_, i) => (
                    <li key={i} style={{ "--i": i } as React.CSSProperties} aria-hidden={i > 0 || undefined}>
                      <OfficialCard revealLabel={content.revealLabel} role="Official" levelName={lv.title} orgShort={lv.organisation?.short} />
                    </li>
                  ))}
            </ul>
          </div>
        </section>
      ))}

      {content.note && <p className={`container ${s.note}`}>{content.note}</p>}
    </div>
  );
}
