import Link from "next/link";
import { visibleNavigation } from "@/config/navigation";
import { getActiveSocialLinks, getPeopleByIds, getPeopleInstagram, getSiteSettings } from "@/content/repository";
import { AppDownload } from "@/components/ui/AppDownload";
import { InstagramHandle } from "@/components/ui/InstagramHandle";
import { Logo } from "@/components/ui/Logo";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { Tape } from "@/components/ui/Tape";
import styles from "./SiteFooter.module.css";

/**
 * Footer: crossing tape, the closing call in giant type, then the facts —
 * about, every page, the ways to reach us — the founder's and the website
 * designer's plates, and SUPER LEGENDS cut off at the bottom of the screen.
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
      <Tape top={["Super Legends", "Mini Golf Association", "Maharashtra", "India"]} bottom={[site.tagline[0], site.tagline[1]]} />

      {/* The closing call. */}
      <div className={`container ${styles.cta}`}>
        <span className="kicker">Super Legends · Mini Golf Association</span>
        <p className={styles.ctaTitle}>
          <span>{site.tagline[0]}</span> <em>{site.tagline[1]}</em>
        </p>
        <div className={styles.ctaActions}>
          <Link href="/contact" className="btn btn-primary">
            Get in touch <span className="btn-ball" aria-hidden="true">→</span>
          </Link>
          <Link href="/social-media" className="btn btn-ghost">
            Follow the community <span className="btn-ball" aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>

      <div className={`container ${styles.grid}`}>
        <div className={styles.about}>
          <Link href="/" aria-label={`${site.name} — home`} className={styles.logoLink}>
            <Logo variant="dark" width={300} />
          </Link>
          <h2 className={styles.heading}>About</h2>
          <p className={styles.description}>{site.description}</p>
        </div>

        <nav className={styles.col} aria-label="Footer">
          <h2 className={styles.heading}>Navigate</h2>
          <ol className={styles.links}>
            {visibleNavigation.map((item, i) => (
              <li key={item.href}>
                <Link href={item.href} className={styles.link}>
                  <span className={styles.linkNo} aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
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
              <span className={styles.emailText}>{email}</span> <span aria-hidden="true">↗</span>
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

      <div className={`container ${styles.credits}`}>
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

      <div className={`container ${styles.bottom}`}>
        <p>
          © {year} {site.copyrightHolder}. All rights reserved.
        </p>
        <p className={styles.studioCredit}>
          {/* Approved LUMAROZ Concept 75 mark, provided by the designer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/lumaroz-concept75-white.svg" alt="" width={28} height={28} />
          <span>Design &amp; engineering by <strong>LUMAROZ</strong></span>
        </p>
        <p className={styles.independent}>An independent mini-golf community platform.</p>
        <a href="#top" className={styles.toTop}>
          Back to top
          <span className={styles.toTopIcon} aria-hidden="true">
            ↑
          </span>
        </a>
      </div>

      <div className={styles.wordmarkWrap} aria-hidden="true">
        <span className={styles.wordmark}>Super Legends</span>
      </div>
    </footer>
  );
}
