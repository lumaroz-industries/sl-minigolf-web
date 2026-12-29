"use client";

import { IntentLink } from "@/components/ui/IntentLink";
import { useEffect, useRef } from "react";
import { isActive, visibleNavigation } from "@/config/navigation";
import type { SocialLink } from "@/content/schema";
import { AppDownload } from "@/components/ui/AppDownload";
import { StudioCredit } from "@/components/ui/StudioCredit";
import { SocialLinks } from "@/components/ui/SocialLinks";
import styles from "./MenuOverlay.module.css";

interface MenuOverlayProps {
  id: string;
  open: boolean;
  pathname: string;
  onNavigate: () => void;
  tagline: [string, string];
  email?: string;
  social: Array<SocialLink & { url: string }>;
}

/**
 * The full menu: every page as a giant line of type. Hover a line and a
 * green band wipes across it (transform only); the page you are on is green.
 * Contact, socials and the app sit in the side column.
 */
export function MenuOverlay({ id, open, pathname, onNavigate, tagline, email, social }: MenuOverlayProps) {
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (open) {
      // Wait for the overlay to become visible before moving focus.
      const t = window.setTimeout(() => firstLinkRef.current?.focus({ preventScroll: true }), 80);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  return (
    <div id={id} className={styles.overlay} data-open={open || undefined} inert={!open}>
      {/* The SL mark, huge and faint, behind everything (static). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.watermark} src="/brand/slmga-icon-dark.svg" alt="" width={840} height={280} aria-hidden="true" />

      <div className={styles.inner}>
        <nav aria-label="Main" className={styles.nav}>
          <p className={styles.navHead} style={{ "--i": 0 } as React.CSSProperties}>
            <span>Menu</span>
            <StudioCredit compact />
          </p>
          <ol className={styles.list}>
            {visibleNavigation.map((item, i) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className={styles.item} style={{ "--i": i + 1 } as React.CSSProperties}>
                  <IntentLink
                    ref={i === 0 ? firstLinkRef : undefined}
                    href={item.href}
                    className={styles.link}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    <span className={styles.index} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={styles.labelClip}>
                      <span className={styles.label}>{item.label}</span>
                    </span>
                    {item.status === "coming-soon" && <span className={styles.soon}>Soon</span>}
                    {active && <span className={styles.here}>You are here</span>}
                    <span className={styles.summary}>{item.summary}</span>
                    <span className={styles.arrow} aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="22" height="22">
                        <path d="M5 19 19 5M8 5h11v11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
                      </svg>
                    </span>
                  </IntentLink>
                </li>
              );
            })}
          </ol>
        </nav>

        <aside className={styles.aside} style={{ "--i": visibleNavigation.length + 1 } as React.CSSProperties}>
          <p className={styles.tagline}>
            {tagline[0]} <em>{tagline[1]}</em>
          </p>
          <p className={styles.note}>Super Legends Mini Golf Association: an independent mini-golf community platform.</p>
          {email && (
            <a className={styles.email} href={`mailto:${email}`}>
              <span className={styles.emailLabel}>Write to us</span>
              <span className={styles.emailAddress}>{email}</span>
            </a>
          )}
          {social.length > 0 && <SocialLinks links={social} className={styles.social} />}
          <AppDownload className={styles.app} />
        </aside>
      </div>
    </div>
  );
}
