import Link from "next/link";
import { getDistrictsContent, getOfficialsPageContent, getPlayers, getSectionPlayers } from "@/content/repository";
import { medalTotals, totalMedals } from "@/lib/players";
import s from "./Atlas.module.css";

/**
 * The homepage after the fall: the association at a glance, counted from the
 * site's own data (nothing typed in by hand, so it grows with the site).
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
    { n: international.length, label: "International", sub: "players on the world stage", href: "/players" },
    { n: national.length, label: "National", sub: "players for India", href: "/players" },
    { n: medals, label: "Medals", sub: "won by our players", href: "/players", gold: true },
    { n: officials.officials.length, label: "Officials", sub: "for India and Maharashtra", href: "/officials" },
    ...(districts.districts.length >= 3 ? [{ n: districts.districts.length, label: "Districts", sub: "with their own page", href: "/players" }] : []),
  ].filter((x) => x.n > 0);

  return (
    <div className={s.atlas}>
      {/* ---------------------------------------------------------- numbers */}
      <section className={s.numbers} aria-labelledby="numbers-title">
        <div className="container">
          <header className={s.head}>
            <span className="kicker">Super Legends Mini Golf Association</span>
            <h2 id="numbers-title" className={s.title}>
              At a <em>glance</em>
            </h2>
          </header>
          <ul className={s.statGrid}>
            {stats.map((x, i) => (
              <li key={x.label} style={{ "--i": i } as React.CSSProperties}>
                <Link href={x.href} className={s.stat} data-gold={x.gold || undefined}>
                  <b className="num">{x.n.toLocaleString("en-IN")}</b>
                  <span className={s.statLabel}>{x.label}</span>
                  <span className={s.statSub}>{x.sub}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

    </div>
  );
}
