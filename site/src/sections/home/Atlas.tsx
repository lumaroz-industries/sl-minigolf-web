import Link from "next/link";
import { getDistrictsContent, getOfficialsPageContent, getPlayers, getSectionPlayers } from "@/content/repository";
import { medalTotals, totalMedals } from "@/lib/players";
import s from "./Atlas.module.css";

const TICKER = ["Super Legends", "Mini Golf Association", "Maharashtra", "India", "Beyond the green", "Beyond boundaries"];

/**
 * The homepage after the fall: the association at a glance, counted from the
 * site's own data (nothing typed in by hand, so it grows with the site) and
 * printed as a scorecard.
 */
export async function Atlas() {
  const [players, international, national, officials, districts] = await Promise.all([
    getPlayers(),
    getSectionPlayers("international"),
    getSectionPlayers("national"),
    getOfficialsPageContent(),
    getDistrictsContent(),
  ]);

  const medals = players.reduce((t, p) => t + totalMedals(medalTotals(p)), 0);
  const stats = [
    { n: players.length, label: "Players", sub: "in the player directory", href: "/players#directory-title" },
    { n: international.length, label: "International", sub: "players on the world stage", href: "/players#international" },
    { n: national.length, label: "National", sub: "players for India", href: "/players#national" },
    { n: medals, label: "Medals", sub: "won by our players", href: "/players", gold: true },
    { n: officials.officials.length, label: "Officials", sub: "for India and Maharashtra", href: "/officials" },
    ...(districts.districts.length >= 3 ? [{ n: districts.districts.length, label: "Districts", sub: "with their own page", href: "/players#districts" }] : []),
  ].filter((x) => x.n > 0);

  return (
    <div className={s.atlas}>
      {/* The association's name running past like a stadium board. */}
      <div className={`ticker ${s.ticker}`} aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((k) => (
            <span key={k} className={s.tickerRun}>
              {TICKER.map((w, i) => (
                <span key={i} className={s.tickerItem} data-serif={i % 2 === 1 || undefined}>
                  {w}
                  <i className={s.tickerBall} />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ---------------------------------------------------------- numbers */}
      <section className={s.numbers} data-surface="paper" aria-labelledby="numbers-title">
        <div className="container">
          <header className={s.head}>
            <span className="kicker">Scorecard · Super Legends Mini Golf Association</span>
            <h2 id="numbers-title" className={s.title}>
              At a <em>glance</em>
            </h2>
            <p className={s.lede}>Counted live from the website&apos;s own records — every player, medal and official on the site.</p>
          </header>
          <ul className={s.statGrid} style={{ "--cols": stats.length } as React.CSSProperties}>
            {stats.map((x, i) => (
              <li key={x.label} className={s.cell} style={{ "--i": i } as React.CSSProperties}>
                <Link href={x.href} className={s.stat} data-gold={x.gold || undefined}>
                  <span className={s.statHole}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={s.statLabel}>{x.label}</span>
                  <b className={`num ${s.statNum}`}>{x.n.toLocaleString("en-IN")}</b>
                  <span className={s.statSub}>{x.sub}</span>
                  <span className={s.statGo} aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
