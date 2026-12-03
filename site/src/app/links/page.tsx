import type { Metadata } from "next";
import { getPeopleByIds, getPeopleInstagram, getPeopleStyle, getSiteSettings } from "@/content/repository";
import { Tracker } from "@/components/analytics/Tracker";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { BrowserEscape } from "@/components/links/BrowserEscape";
import s from "./links.module.css";

export const metadata: Metadata = {
  title: "Links",
  description: "SL Mini Golf Association: the website, the Android app, getting added as a player, and business enquiries.",
  alternates: { canonical: "/links" },
};

/** Line icons in the site's style. */
const Icon = {
  globe: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z" />
    </svg>
  ),
  app: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
      <path d="M12 7.5v6.5m-2.6-2.6L12 14l2.6-2.6M10.5 18.5h3" />
    </svg>
  ),
  join: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="3" width="13" height="18" rx="2.4" />
      <circle cx="10.5" cy="10" r="2.8" />
      <path d="M6.8 17c.7-1.9 2-2.8 3.7-2.8s3 .9 3.7 2.8M19.5 8v5M17 10.5h5" />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="m3.6 6.6 8.4 6.6 8.4-6.6" />
    </svg>
  ),
};

/**
 * The Instagram bio link: the four things people come for, then the two
 * people behind the website. Sized to fit a phone screen without scrolling.
 */
export default async function LinksPage() {
  const site = await getSiteSettings();
  const [[owner, dev], instagram, style] = await Promise.all([getPeopleByIds([site.credits.ownerId, site.credits.developerId]), getPeopleInstagram(), getPeopleStyle()]);
  const links = [
    { href: "/", title: "Website", sub: "Players, medals, updates", icon: Icon.globe, tone: "emerald" },
    { href: "/download", title: "Get the app", sub: "Android · free", icon: Icon.app, tone: "gold" },
    { href: "/contact#join", title: "Get added", sub: "Players: send your details", icon: Icon.join, tone: "ivory" },
    { href: "/contact#business", title: "Business", sub: "Enquiries & partnerships", icon: Icon.mail, tone: "sky" },
  ];
  const people = [
    { p: owner, label: "Founder", finish: "gold" },
    { p: dev, label: "Design · Dev", finish: "diamond" },
  ];

  return (
    <main className={s.page}>
      <Tracker />
      <BrowserEscape />
      <div className={s.glow} aria-hidden="true" />
      <div className={s.grid} aria-hidden="true" />

      <div className={s.wrap}>
        <header className={s.head} style={{ "--i": 0 } as React.CSSProperties}>
          <span className={s.logo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/slmga-icon-dark.svg" alt="" width={44} height={44} />
          </span>
          <p className={s.kicker}>Super Legends · Maharashtra</p>
          <h1 className={s.name}>SL Mini Golf Association</h1>
          <p className={s.tagline}>{site.tagline.join(" ")}</p>
        </header>

        <nav className={s.links} aria-label="Links">
          {links.map((l, i) => (
            <a key={l.href} href={l.href} className={s.card} data-tone={l.tone} style={{ "--i": i + 1 } as React.CSSProperties}>
              <span className={s.icon}>{l.icon}</span>
              <span className={s.text}>
                <b>{l.title}</b>
                <span>{l.sub}</span>
              </span>
              <span className={s.arrow} aria-hidden="true">
                ↗
              </span>
            </a>
          ))}
        </nav>

        <p className={s.divider} style={{ "--i": 5 } as React.CSSProperties}>
          <span>The people behind it</span>
        </p>

        <div className={s.people}>
          {people.map(({ p, label, finish }, i) => {
            const ig = instagram[p.id];
            const photo = style[p.id]?.cutout?.src ?? p.portrait?.src;
            const [first, ...rest] = p.name.split(" ");
            const inner = (
              <>
                {photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={s.photo} src={photo} alt="" loading="eager" />
                )}
                <span className={s.role}>{label}</span>
                <span className={s.pname}>
                  {first}
                  <br />
                  {rest.join(" ")}
                </span>
                {ig && (
                  <span className={s.handle}>
                    <SocialIcon platform="instagram" size={12} />
                    {ig.handle}
                  </span>
                )}
              </>
            );
            return ig ? (
              <a key={p.id} href={ig.url} target="_blank" rel="noopener noreferrer" className={s.person} data-finish={finish} style={{ "--i": i + 6 } as React.CSSProperties} aria-label={`${p.name}, ${label}, on Instagram`}>
                {inner}
              </a>
            ) : (
              <div key={p.id} className={s.person} data-finish={finish} style={{ "--i": i + 6 } as React.CSSProperties}>
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
