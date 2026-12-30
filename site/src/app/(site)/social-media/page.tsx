import Link from "next/link";
import type { ImageAsset } from "@/content/schema";
import type { Metadata } from "next";
import { findNavItem, isLive } from "@/config/navigation";
import { deriveHandle } from "@/config/social-platforms";
import { verifiedSocialAvatar } from "@/config/social-avatars";
import { getActiveSocialLinks, getDistrictsContent, getPeople, getSiteSettings, getSocialPageContent, sameDistrict } from "@/content/repository";
import { AssociationCard } from "@/components/social/AssociationCard";
import assoc from "@/components/social/AssociationCard.module.css";
import type { SocialPlatform } from "@/content/schema";
import { ChannelFeature } from "@/components/social/ChannelFeature";
import { Orbit, type OrbitItem } from "@/components/social/Orbit";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { ProfileCard } from "@/components/social/ProfileCard";
import { Spotlight } from "@/components/social/Spotlight";
import styles from "./page.module.css";
import social from "@/components/social/Social.module.css";

const item = findNavItem("/social-media");

export const metadata: Metadata = {
  title: item.label,
  description: item.summary,
  alternates: { canonical: "/social-media" },
};

type Card = { group: "official" | "organisation" | "person" | "channel" } & (
  | {
      kind: "profile";
      id: string;
      span: "normal" | "half" | "wide" | "full";
      platform: SocialPlatform;
      url: string;
      name: string;
      handle?: string;
      tags: string[];
      detail?: string;
      brand?: boolean;
      spotlight?: "gold" | "diamond" | "silver" | "tricolor" | "maroon" | "orange" | "emerald";
      portrait?: ImageAsset;
      avatar?: ImageAsset;
      wholePhoto?: boolean;
      /** City or district (organisations). */
      place?: string;
    }
  | {
      kind: "channel";
      id: string;
      span: "half" | "full";
      url: string;
      name: string;
      handle?: string;
      owner?: { name: string };
      portrait?: ImageAsset;
      description?: string;
    }
);

/** The association's profile picture (the same one as on its Instagram). */
const OFFICIAL_PICTURE: ImageAsset = { src: "/social/slmga-profile-v2.webp", alt: "SL Mini Golf Association", width: 640, height: 640 };

/** The independent studio's credit, not an official SL channel. */
const STUDIO = {
  name: "LUMAROZ",
  handle: "@lumaroz.official",
  url: "https://www.instagram.com/lumaroz.official/",
  mark: { src: "/social/lumaroz-profile.webp", alt: "LUMAROZ profile picture", width: 512, height: 512 } satisfies ImageAsset,
} as const;

const TYPE_TAG = { organisation: "Organisation", person: "Person", channel: "Channel" } as const;

/** The page is grouped: organisations, people, our own official page, then channels. */
const GROUPS = [
  { id: "organisation", title: "Federation & associations", note: "The bodies running mini golf in India and Maharashtra." },
  { id: "person", title: "The people", note: "The founder, and the designer behind this website." },
  { id: "official", title: "Our channels", note: "Follow Super Legends Mini Golf Association, and watch mini golf on video." },
] as const;

export default async function SocialMediaPage() {
  const [content, site, official, people, districts] = await Promise.all([getSocialPageContent(), getSiteSettings(), getActiveSocialLinks(), getPeople(), getDistrictsContent()]);
  const districtHref = (place?: string) => {
    const d = districts.districts.find((x) => sameDistrict(x.name, place));
    return d && isLive("/players") ? `/players/districts/${d.slug}` : undefined;
  };
  const person = (id?: string) => {
    if (!id) return undefined;
    const p = people.find((x) => x.id === id);
    if (!p) throw new Error(`Social account references unknown person "${id}"`);
    return p;
  };

  // Use each account’s verified picture when available; preserve the full-row
  // spotlight portraits and use neutral platform icons when a picture is missing.
  // The association's own accounts have their own group (before the videos),
  // as full-width cards with the association's profile picture.
  const cards: Card[] = [
    ...official.map<Card>((link) => ({
      kind: "profile",
      group: "official",
      id: `official-${link.platform}`,
      span: "half",
      platform: link.platform,
      url: link.url,
      name: site.name,
      handle: link.handle ?? deriveHandle(link.platform, link.url),
      tags: ["Official"],
      detail: link.description,
      spotlight: "emerald",
      portrait: OFFICIAL_PICTURE,
      avatar: OFFICIAL_PICTURE,
      wholePhoto: true,
    })),
    ...content.accounts.map<Card>((a) => {
      const p = person(a.personId);
      const name = a.name ?? p!.name;
      const handle = a.handle ?? deriveHandle(a.platform, a.url);
      const avatar = a.avatar ?? verifiedSocialAvatar(a.platform, a.url);
      if (a.type === "channel" && a.platform === "youtube") {
        // Videos sit with our official page ("Our channels"), side by side.
        return { kind: "channel", group: "official", id: a.id, span: "half", url: a.url, name, handle, owner: p && { name: p.name }, portrait: avatar, description: a.description };
      }
      return {
        kind: "profile",
        group: a.type,
        id: a.id,
        span: a.span ?? (a.featured ? "wide" : "normal"),
        spotlight: a.spotlight,
        avatar,
        portrait: a.cutout ?? avatar ?? (a.spotlight && a.spotlight !== "tricolor" ? p?.portrait : undefined),
        wholePhoto: Boolean(avatar && !a.cutout),
        platform: a.platform,
        url: a.url,
        name,
        handle,
        tags: [a.type === "person" && p ? p.role : TYPE_TAG[a.type], a.label].filter((t): t is string => Boolean(t)),
        detail: a.description,
        place: a.label,
      };
    }),
  ];

  const planets: OrbitItem[] = cards.map((c) =>
    c.kind === "channel"
      ? { id: c.id, name: c.name, handle: c.handle, platform: "youtube" as const, channel: true, portrait: c.portrait, whole: true }
      : { id: c.id, name: c.name, handle: c.handle, platform: c.platform, finish: c.spotlight, portrait: c.avatar ?? c.portrait, whole: Boolean(c.avatar) || c.wholePhoto },
  );
  // Share the same orbit as the creator and founder without listing the design
  // studio as an association-owned account or creating a duplicate section.
  planets.push({ id: "lumaroz-studio", name: STUDIO.name, handle: STUDIO.handle, platform: "instagram", finish: "studio", portrait: STUDIO.mark, whole: true });

  return (
    <div className={styles.page}>
      <div className={styles.glow} aria-hidden="true" />

      <section className={`container ${styles.hero}`} aria-labelledby="social-title">
        <h1 id="social-title" className={styles.title}>{content.heading}</h1>
        <div className={styles.heroStage}>
          <a className={styles.studioLink} href={STUDIO.url} target="_blank" rel="noopener noreferrer" aria-label="Website design and engineering by LUMAROZ — follow @lumaroz.official on Instagram (opens in a new tab)">
            <span className={styles.studioMark}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={STUDIO.mark.src} alt="" width={STUDIO.mark.width} height={STUDIO.mark.height} />
            </span>
            <span className={styles.studioText}>
              <span className={styles.studioCaption}>Website design &amp; engineering by</span>
              <strong className={styles.studioName}>{STUDIO.name}</strong>
              <span className={styles.studioHandle}>
                <SocialIcon platform="instagram" size={18} /> {STUDIO.handle}
                <svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12 12 4M5 4h7v7" /></svg>
              </span>
            </span>
          </a>
          <div className={styles.orbitWrap}><Orbit items={planets} /></div>
        </div>
      </section>

      <div className={`container ${styles.cards}`}>
        {cards.length > 0 ? (
          GROUPS.filter((g) => cards.some((c) => c.group === g.id)).map((g, gi) => {
            const all = cards.filter((c) => c.group === g.id);
            if (!all.length) return null;
            // Organisations: the national federation as a big card, then every
            // district association in the same compact design.
            const isAssociation = (c: Card) => c.group === "organisation" && c.kind === "profile" && c.spotlight !== "tricolor";
            const list = all.filter((c) => !isAssociation(c));
            const associations = all.filter(isAssociation);
            return (
              <section key={g.id} className={styles.group} aria-labelledby={`group-${g.id}`}>
                <header className={styles.groupHead}>
                  <h2 id={`group-${g.id}`} className={styles.groupTitle}>
                    <span className={styles.groupNo} aria-hidden="true">
                      {String(gi + 1).padStart(2, "0")}
                    </span>
                    {g.title}
                    <span className={styles.groupCount}>{all.length}</span>
                  </h2>
                  <p className={styles.groupNote}>{g.note}</p>
                </header>
                {list.length > 0 && (
                <Spotlight className={social.bento}>
                  {list.map((c, i) => (
                    <li key={c.id} className={social.cell} data-span={c.span} style={{ "--i": i } as React.CSSProperties}>
                      {c.kind === "channel" ? (
                        <ChannelFeature url={c.url} name={c.name} handle={c.handle} owner={c.owner} portrait={c.portrait} description={c.description} />
                      ) : (
                        <ProfileCard {...c} wide={c.span !== "normal"} full={c.span === "full"} />
                      )}
                    </li>
                  ))}
                </Spotlight>
                )}
                {associations.length > 0 && (
                  <ul className={assoc.grid} style={{ marginTop: list.length ? "clamp(12px, 1.6vw, 18px)" : 0 }}>
                    {associations.map((c) =>
                      c.kind === "profile" ? (
                        <li key={c.id}>
                          <AssociationCard name={c.name} place={c.place} url={c.url} handle={c.handle} portrait={c.avatar ?? c.portrait} districtHref={districtHref(c.place)} />
                        </li>
                      ) : null,
                    )}
                  </ul>
                )}
              </section>
            );
          })
        ) : (
          <p className={styles.empty}>{content.emptyState}</p>
        )}
        <aside className={styles.invite}>
          <div>
            <span className={styles.inviteKicker}>Get listed</span>
            <p className={styles.inviteTitle}>Run a mini-golf page or channel in India?</p>
            <p className={styles.inviteBody}>Associations, clubs and players can be added here. Send us the link.</p>
          </div>
          <Link href="/contact" className={styles.inviteBtn}>
            Contact us <span aria-hidden="true">→</span>
          </Link>
        </aside>
        <p className={styles.note}>{content.note}</p>
      </div>
    </div>
  );
}
