import Link from "next/link";
import { isLive } from "@/config/navigation";
import { getDistrictsContent, getOfficialsPageContent, getPlayers, getSectionPlayers } from "@/content/repository";
import { medalTotals, totalMedals } from "@/lib/players";
import { CountUp } from "@/components/ui/CountUp";
import s from "./Atlas.module.css";

/** One scorecard row: a link into its section, or a plain row while that section is hidden. */
function Tile({ href, children, ...rest }: { href: string; children: React.ReactNode; className?: string; "data-gold"?: true }) {
  return isLive(href.split(/[?#]/)[0]) ? (
    <Link href={href} {...rest}>
      {children}
    </Link>
  ) : (
    <div {...rest} data-static="">
      {children}
    </div>
  );
}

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
      {/* The association's name running past, huge, like a stadium board. */}
      <div className={`ticker ${s.ticker}`} aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((k) => (
            <span key={k} className={s.tickerRun}>
              {TICKER.map((w, i) => (
                <span key={i} className={s.tickerItem} data-alt={i % 2 === 1 || undefined}>
                  {w}
                  <i className={s.tickerStar}>✦</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ---------------------------------------------------------- numbers */}
      <section className={s.numbers} aria-labelledby="numbers-title">
        <div className="container">
          <header className={s.head}>
            <span className="kicker">Scorecard · Super Legends Mini Golf Association</span>
            <h2 id="numbers-title" className={s.title}>
              At a <em>glance</em>
            </h2>
            <p className={s.lede}>Counted live from the website&apos;s own records — every player, medal and official on the site.</p>
          </header>
          {/* A leaderboard: one row per number, the number huge on the right. */}
          <ol className={s.board}>
            {stats.map((x, i) => (
              <li key={x.label} className={s.row}>
                <Tile href={x.href} className={s.stat} data-gold={x.gold || undefined}>
                  <span className={s.statHole}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={s.statText}>
                    <span className={s.statLabel}>{x.label}</span>
                    <span className={s.statSub}>{x.sub}</span>
                  </span>
                  <CountUp value={x.n} className={`num ${s.statNum}`} />
                  <span className={s.statGo} aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22">
                      <path d="M5 19 19 5M8 5h11v11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
                    </svg>
                  </span>
                </Tile>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
