import { atLeastOne } from "@/lib/static-params";
import { findNavItem, isLive } from "@/config/navigation";
import { ComingSoon } from "@/components/placeholder/ComingSoon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPlayer, getPlayers, getPlayersPageContent, getTopSeven } from "@/content/repository";
import { PLAYER_LEVEL_LABELS } from "@/content/schema";
import { medalTotals, ordinal, totalMedals } from "@/lib/players";
import { getBaseUrl } from "@/lib/site-url";
import Image from "next/image";
import styles from "./page.module.css";

interface Params {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  if (!isLive("/players")) return atLeastOne("slug", []);
  return atLeastOne("slug", (await getPlayers()).map((p) => p.slug));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  if (!isLive("/players")) return { title: "Players", robots: { index: false, follow: false } };
  const [player, top, content] = await Promise.all([getPlayer((await params).slug), getTopSeven(), getPlayersPageContent()]);
  if (!player) return {};
  const inTop = top.some((t) => t.slug === player.slug);
  const description = inTop ? `${player.name} — one of ${content.heading}.` : `${player.name} — mini-golf player from ${player.district ? `${player.district}, ` : ""}Maharashtra.`;
  return {
    title: player.name,
    description,
    alternates: { canonical: `/players/${player.slug}` },
    openGraph: { title: player.name, description, ...(player.photo ? { images: [{ url: player.photo.src, alt: player.photo.alt }] } : {}) },
  };
}

const LEVEL_TEXT = { international: "International", national: "National · India", state: "State · Maharashtra" } as const;
const LEVEL_ORDER = ["international", "national", "state", "district"];

/** Widths (in em) of the capitals in the surname's cut (display face, Black,
 *  125% wide, −0.05em tracking), measured in the browser. Their sum sizes the
 *  surname so it always fits across the page: font-size = width / --em. */
const SURNAME_EM: Record<string, number> = {
  A: 0.956, B: 0.837, C: 0.901, D: 0.885, E: 0.77, F: 0.751, G: 0.925, H: 0.933, I: 0.732, J: 0.496, K: 0.903, L: 0.719, M: 1.124,
  N: 0.923, O: 0.936, P: 0.814, Q: 0.936, R: 0.88, S: 0.798, T: 0.826, U: 0.877, V: 0.963, W: 1.243, X: 0.988, Y: 0.907, Z: 0.794,
  "'": 0.184, "-": 0.377, ".": 0.246,
};
const surnameEm = (s: string) => [...s.toUpperCase()].reduce((t, c) => t + (SURNAME_EM[c] ?? 0.95), 0) * 1.01;

export default async function PlayerPage({ params }: Params) {
  // The Players section is hidden for now: the placeholder, not the profile.
  if (!isLive("/players")) return <ComingSoon item={findNavItem("/players")} />;
  const { slug } = await params;
  const [player, content, base, top] = await Promise.all([getPlayer(slug), getPlayersPageContent(), getBaseUrl(), getTopSeven()]);
  if (!player) notFound();
  const inTop = top.some((t) => t.slug === player.slug);
  const level = player.card ?? "state";
  const medals = medalTotals(player);
  const known = medals.gold !== undefined || medals.silver !== undefined || medals.bronze !== undefined;
  const total = totalMedals(medals);
  const years = [...new Set(player.results.map((r) => r.year))].sort((a, b) => b - a);
  const paragraphs = player.bio?.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) ?? [];
  const words = player.name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : "";
  const cutout = player.photo && player.cutout ? { src: player.cutout.src, alt: player.photo.alt } : undefined;
  // The surname, enormous, sized to fit across the page: behind the player's
  // head when there's a cut-out, otherwise across the top of the hero.
  const surname = (
    <span className={styles.bgName} aria-hidden="true" style={{ "--em": surnameEm(last || words[0]).toFixed(3) } as React.CSSProperties}>
      {last || words[0]}
    </span>
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: player.name,
    url: new URL(`/players/${player.slug}`, base).toString(),
    ...(player.photo ? { image: new URL(player.photo.src, base).toString() } : {}),
    knowsAbout: "Mini golf",
    homeLocation: { "@type": "Place", name: "Maharashtra, India" },
  };

  return (
    <div className={styles.page} data-level={level}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* ---------------------------------------------------------- hero */}
      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          {!cutout && surname}
          {/* The cut-out stands on the page itself (the surname behind its head); without one, the card photo. */}
          <figure className={styles.portrait} data-cutout={cutout ? "" : undefined}>
            {cutout && surname}
            {cutout ? (
              <Image src={cutout.src} alt={cutout.alt} fill sizes="(max-width: 900px) 90vw, 560px" priority />
            ) : player.photo ? (
              <Image src={player.photo.src} alt={player.photo.alt} fill sizes="(max-width: 900px) 90vw, 460px" priority />
            ) : (
              <span className={styles.initials}>{player.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
            )}
            <span className={styles.ribbon}>
              <i aria-hidden="true" />
              {LEVEL_TEXT[level]}
            </span>
          </figure>

          <div className={styles.intro}>
            <Link href={inTop ? "/players" : "/players#directory-title"} className={styles.back}>
              <span aria-hidden="true">←</span> {inTop ? content.heading : content.directory.heading}
            </Link>
            <div className={styles.badges}>
              {inTop && <span className={styles.top7}>Top 7</span>}
              <span className={styles.levelBadge}>{LEVEL_TEXT[level]}</span>
            </div>
            <h1 className={styles.name}>
              <span>{words.join(" ")}</span>
              {last && <span className={styles.last}>{last}</span>}
            </h1>
            <p className={styles.where}>{[player.district, "Maharashtra"].filter(Boolean).join(", ")}</p>

            {/* Medal scoreboard */}
            <dl className={styles.board} aria-label="Medal tally">
              {(["gold", "silver", "bronze"] as const).map((k) => (
                <div key={k} data-m={k}>
                  <dt>
                    <i aria-hidden="true" />
                    {k[0].toUpperCase() + k.slice(1)}
                  </dt>
                  <dd className="num">{known ? (medals[k] ?? 0) : "–"}</dd>
                </div>
              ))}
              <div data-m="total">
                <dt>Total</dt>
                <dd className="num">{known ? total : "–"}</dd>
              </div>
            </dl>

            {/* Facts, all from the profile */}
            <dl className={styles.facts}>
              <div>
                <dt>Level</dt>
                <dd>{LEVEL_TEXT[level]}</dd>
              </div>
              {player.gender && (
                <div>
                  <dt>Category</dt>
                  <dd>{player.gender === "female" ? "Women" : "Men"}</dd>
                </div>
              )}
              <div>
                <dt>{player.district ? "District" : "State"}</dt>
                <dd>{player.district ?? "Maharashtra"}</dd>
              </div>
              {player.results.length > 0 && (
                <div>
                  <dt>Results</dt>
                  <dd className="num">{player.results.length}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- bio & results */}
      {(paragraphs.length > 0 || years.length > 0) && (
        <section className={`container ${styles.details}`}>
          {paragraphs.length > 0 && (
            <div className={styles.bio}>
              <h2 className={styles.h2}>About</h2>
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {years.length > 0 && (
            <div className={styles.results} aria-labelledby="results-title">
              <h2 id="results-title" className={styles.h2}>
                Results
              </h2>
              {years.map((y) => (
                <div key={y} className={styles.year}>
                  <span className={styles.yearLabel}>{y}</span>
                  <ul className={styles.resultList}>
                    {player.results
                      .filter((r) => r.year === y)
                      .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level))
                      .map((r, i) => (
                        <li key={i} className={styles.result}>
                          <span className={styles.resultMain}>
                            <span className={styles.resultEvent}>{r.event}</span>
                            <span className={styles.resultMeta}>{[r.category, r.place].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className={styles.resultLevel} data-level={r.level}>
                            {PLAYER_LEVEL_LABELS[r.level]}
                          </span>
                          <span className={styles.resultOutcome} data-m={r.medal}>
                            {r.medal ? r.medal[0].toUpperCase() + r.medal.slice(1) : r.position ? ordinal(r.position) : "Participated"}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

    </div>
  );
}
