import Link from "next/link";
import { navigation } from "@/config/navigation";
import { getActiveSocialLinks, getPeopleByIds, getPeopleInstagram, getSiteSettings } from "@/content/repository";
import { AppDownload } from "@/components/ui/AppDownload";
import { InstagramHandle } from "@/components/ui/InstagramHandle";
import { Logo } from "@/components/ui/Logo";
import { SocialLinks } from "@/components/ui/SocialLinks";
import styles from "./SiteFooter.module.css";

/**
 * Footer: a closing call on the night course, then the official scorecard —
 * every page as a hole, the ways to reach us, and the founder's and the
 * website designer's plaques — with SUPER LEGENDS printed across the foot.
 */
export async function SiteFooter() {
  const site = await getSiteSettings();
  const social = await getActiveSocialLinks();
  const [owner, developer] = await getPeopleByIds([site.credits.ownerId, site.credits.developerId]);
  const instagram = await getPeopleInstagram();
  const year = new Date().getFullYear();
  const email = site.contact.email;
  // Gmail compose: a plain mailto: link does nothing on computers without a mail app.
  const gmail = email ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}` : "";

  return (
    <footer id="site-footer" className={styles.footer}>
      {/* Closing call to action, under the floodlights. */}
      <div className={styles.cta}>
        <div className="container">
          <span className="kicker">Super Legends · Mini Golf Association</span>
          <p className={styles.ctaTitle}>
            {site.tagline[0]} <em>{site.tagline[1]}</em>
          </p>
          <div className={styles.ctaActions}>
            <Link href="/contact" className="btn btn-gold">
              Get in touch <span className="btn-ball" aria-hidden="true">→</span>
            </Link>
            <Link href="/social-media" className="btn btn-ghost">
              Follow the community <span className="btn-ball" aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>

      {/* The official scorecard. */}
      <div className={styles.card} data-surface="paper">
        <div className={`container ${styles.cardInner}`}>
          <div className={styles.cardHead}>
            <Link href="/" aria-label={`${site.name} — home`} className={styles.logoLink}>
              <Logo variant="light" width={230} />
            </Link>
            <span className={styles.stamp}>
              Official scorecard <b className="num">{year}</b>
            </span>
          </div>

          <div className={styles.top}>
            <div className={styles.brand}>
              <span className={styles.heading}>About</span>
              <p className={styles.description}>{site.description}</p>
            </div>

            <nav className={styles.col} aria-label="Footer">
              <span className={styles.heading} aria-hidden="true">
                <span>Hole</span>
                <span>Page</span>
              </span>
              <h2 className="visually-hidden">Navigate</h2>
              <ol className={styles.links}>
                {navigation.map((item, i) => (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.link}>
                      <span className={styles.hole}>{String(i + 1).padStart(2, "0")}</span>
                      <span className={styles.linkLabel}>{item.label}</span>
                      <span className={styles.linkArrow} aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>

            <div className={styles.col}>
              <h2 className={styles.heading}>Connect</h2>
              {email && (
                <a className={styles.email} href={gmail} target="_blank" rel="noopener noreferrer">
                  {email} <span aria-hidden="true">↗</span>
                  <span className="visually-hidden"> — write in Gmail (opens in a new tab)</span>
                </a>
              )}
              <SocialLinks links={social} />
              <div className={styles.app}>
                <AppDownload />
              </div>
              {!email && social.length === 0 && <p className={styles.pending}>Official contact and social channels will be listed here soon.</p>}
            </div>
          </div>

          <div className={styles.credits}>
            {[owner, developer].map((person) => (
              <div key={person.id} className={styles.credit} data-finish={person.id === developer.id ? "diamond" : "gold"}>
                <span className={styles.creditRole}>{person.role}</span>
                <span className={styles.creditName}>{person.name}</span>
                {instagram[person.id] && (
                  <span className={styles.creditHandle}>
                    <InstagramHandle {...instagram[person.id]} name={person.name} size="sm" />
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className={styles.bottom}>
            <p>
              © {year} {site.copyrightHolder}. All rights reserved.
            </p>
            <p className={styles.independent}>An independent mini-golf community platform.</p>
            <a href="#top" className={styles.toTop}>
              Back to top
              <span className={styles.ball} aria-hidden="true" />
            </a>
          </div>
        </div>

        <span className={styles.wordmark} aria-hidden="true">
          Super Legends
        </span>
      </div>
    </footer>
  );
}
