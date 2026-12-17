"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { isActive, navigation } from "@/config/navigation";
import type { SocialLink } from "@/content/schema";
import { AppDownload } from "@/components/ui/AppDownload";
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
 * The full menu: the site laid out as a course — every page is a hole on the
 * card, with the scorecard (contact, socials, app) beside it.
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
      <div className={styles.glow} aria-hidden="true" />
      {/* The course: a putt line winding past every hole (drawn once, static). */}
      <div className={styles.grid} aria-hidden="true">
        <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className={styles.course}>
          <path d="M-20 690 C 180 690 220 520 380 520 S 600 640 720 560 S 860 300 1010 330 S 1180 470 1240 240" className={styles.path} />
          <path d="M-20 160 C 160 120 300 260 470 210 S 760 60 900 120 S 1120 200 1240 90" className={styles.path} />
          {[
            [380, 520],
            [720, 560],
            [1010, 330],
            [470, 210],
            [900, 120],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`} className={styles.cup}>
              <circle r="15" />
              <circle r="5" />
            </g>
          ))}
        </svg>
      </div>

      <div className={styles.inner}>
        <nav aria-label="Main" className={styles.nav}>
          <p className={styles.navHead} style={{ "--i": 0 } as React.CSSProperties}>
            <span>Hole</span>
            <span>Course · {navigation.length} holes</span>
          </p>
          <ol className={styles.list}>
            {navigation.map((item, i) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className={styles.item} style={{ "--i": i + 1 } as React.CSSProperties}>
                  <Link
                    ref={i === 0 ? firstLinkRef : undefined}
                    href={item.href}
                    className={styles.link}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    <span className={styles.meta}>
                      <span className={styles.index} aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {item.status === "coming-soon" && <span className={styles.soon}>Soon</span>}
                    </span>
                    <span className={styles.label} data-text={item.label}>
                      {item.label}
                    </span>
                    <span className={styles.summary}>{item.summary}</span>
                    {active && <span className={styles.here}>You are here</span>}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <aside className={styles.aside} data-surface="paper" style={{ "--i": navigation.length + 1 } as React.CSSProperties}>
          <p className={styles.cardHead}>
            <span>Scorecard</span>
            <span>SL · MGA</span>
          </p>
          <p className={styles.tagline}>
            {tagline[0]}
            <br />
            <em>{tagline[1]}</em>
          </p>
          <p className={styles.note}>Super Legends Mini Golf Association: an independent mini-golf community platform.</p>
          {email && (
            <a className={styles.email} href={`mailto:${email}`}>
              <span className={styles.emailLabel}>Write to us</span>
              {email}
            </a>
          )}
          {social.length > 0 && <SocialLinks links={social} className={styles.social} />}
          <AppDownload className={styles.app} />
        </aside>
      </div>
    </div>
  );
}
