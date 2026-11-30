import Image from "next/image";
import Link from "next/link";
import { getArticles, getDistrictsContent, getOfficialsPageContent, getPlayers, getSectionPlayers, getTopSeven, getUpdates, getUpdatesPageContent } from "@/content/repository";
import { medalTotals, totalMedals } from "@/lib/players";
import { formatDate } from "@/lib/format";
import s from "./Atlas.module.css";

/**
 * The homepage after the fall: the association at a glance (numbers counted
 * from the site's own data), Maharashtra's Top 7, and the latest stories.
 * Nothing here is typed in by hand, so it is always up to date.
 */
export async function Atlas() {
  const [players, international, national, officials, districts, top, articles, updates, updatesPage] = await Promise.all([
    getPlayers(),
    getSectionPlayers("international"),
    getSectionPlayers("national"),
    getOfficialsPageContent(),
    getDistrictsContent(),
    getTopSeven(),
    getArticles(),
    getUpdates(),
    getUpdatesPageContent(),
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

  // Top 7 in screen order: left (outer → inner), centre, right (inner → outer).
  const left = top.filter((t) => t.side === "left").sort((a, b) => (b.place ?? 0) - (a.place ?? 0));
  const right = top.filter((t) => t.side === "right").sort((a, b) => (a.place ?? 9) - (b.place ?? 9));
  const lineup = [...left, ...top.filter((t) => t.side === "center"), ...right];

  const latest = [
    ...articles.map((a) => ({ key: `a-${a.slug}`, href: `/articles/${a.slug}`, title: a.title, text: a.excerpt, date: a.publishedAt, label: a.category.label, image: a.cover })),
    ...updates.map((u) => ({ key: `u-${u.slug}`, href: `/updates/${u.slug}`, title: u.title, text: u.summaryText, date: u.publishedAt, label: updatesPage.typeLabels[u.type] ?? "Update", image: u.image })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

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

      {/* ----------------------------------------------------------- top 7 */}
      {lineup.length > 0 && (
        <section className={s.top} aria-labelledby="top7-title">
          <div className="container">
            <header className={`${s.head} ${s.headRow}`}>
              <div>
                <span className="kicker">Players</span>
                <h2 id="top7-title" className={s.title}>
                  Maharashtra&apos;s <em>Top 7</em>
                </h2>
              </div>
              <Link href="/players" className={s.more}>
                Meet every player
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </header>
          </div>
          <ol className={s.lineup}>
            {lineup.map(({ player, side }, i) => (
              <li key={player.slug} data-center={side === "center" || undefined} style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/players/${player.slug}`} className={s.player}>
                  <span className={s.photo}>
                    {player.photo ? (
                      <Image src={player.photo.src} alt="" fill sizes="(max-width: 760px) 44vw, 200px" />
                    ) : (
                      <span className={s.initials}>{player.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                    )}
                  </span>
                  <span className={s.playerText}>
                    <span className={s.playerName}>{player.name}</span>
                    <span className={s.playerMeta}>
                      {player.district ?? "Maharashtra"}
                      {side === "center" && <b>Centre</b>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* ---------------------------------------------------------- latest */}
      {latest.length > 0 && (
        <section className={s.latest} aria-labelledby="latest-title">
          <div className="container">
            <header className={`${s.head} ${s.headRow}`}>
              <div>
                <span className="kicker">News & stories</span>
                <h2 id="latest-title" className={s.title}>
                  The <em>latest</em>
                </h2>
              </div>
              <Link href="/articles" className={s.more}>
                All stories
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </header>
            <ul className={s.stories}>
              {latest.map((x) => (
                <li key={x.key}>
                  <Link href={x.href} className={s.story}>
                    <span className={s.cover}>
                      {x.image ? (
                        <Image src={x.image.src} alt="" fill sizes="(max-width: 760px) 92vw, 420px" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className={s.coverMark} src="/brand/slmga-logo-dark.svg" alt="" />
                      )}
                    </span>
                    <span className={s.storyMeta}>
                      <b>{x.label}</b>
                      <time dateTime={x.date}>{formatDate(x.date)}</time>
                    </span>
                    <span className={s.storyTitle}>{x.title}</span>
                    <span className={s.storyText}>{x.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
