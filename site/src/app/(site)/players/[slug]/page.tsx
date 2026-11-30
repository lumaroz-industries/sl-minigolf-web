import { atLeastOne } from "@/lib/static-params";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPlayer, getPlayers, getPlayersPageContent, getTopSeven } from "@/content/repository";
import { PLAYER_LEVEL_LABELS } from "@/content/schema";
import { medalTotals, ordinal, totalMedals } from "@/lib/players";
import { getBaseUrl } from "@/lib/site-url";
import Image from "next/image";
import { LegendCard } from "@/components/players/legend/LegendCard";
import styles from "./page.module.css";

interface Params {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  return atLeastOne("slug", (await getPlayers()).map((p) => p.slug));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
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

export default async function PlayerPage({ params }: Params) {
  const { slug } = await params;
  const [player, content, base, top, everyone] = await Promise.all([getPlayer(slug), getPlayersPageContent(), getBaseUrl(), getTopSeven(), getPlayers()]);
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
  const topSlugs = new Set(top.map((t) => t.slug));

  // More players at the same level: same district first, then the rest by medals.
  const more = everyone
    .filter((p) => p.slug !== player.slug && (p.card ?? "state") === level)
    .sort((a, b) => Number(b.district === player.district) - Number(a.district === player.district) || totalMedals(medalTotals(b)) - totalMedals(medalTotals(a)))
    .slice(0, 4);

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
          <figure className={styles.portrait}>
            {player.photo ? (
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

      {/* --------------------------------------------------- more players */}
      {more.length > 0 && (
        <section className={`container ${styles.more}`} aria-labelledby="more-title">
          <div className={styles.moreHead}>
            <h2 id="more-title" className={styles.h2}>
              More {LEVEL_TEXT[level].split(" ·")[0].toLowerCase()} players
            </h2>
            <Link href={`/players?level=${level}#directory-title`} className={styles.moreLink}>
              See all <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ul className={styles.moreGrid}>
            {more.map((p) => (
              <li key={p.slug}>
                <LegendCard p={{ slug: p.slug, name: p.name, photo: p.photo?.src, district: p.district, level: p.card ?? "state", medals: medalTotals(p), topSeven: topSlugs.has(p.slug) }} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
