"use client";

import { useEffect, useRef, useState } from "react";
import t from "./ContactSwitch.module.css";

/**
 * The Contact page's two ways in, as two big buttons right under the title
 * (nothing chosen at first): Business email, or Get added to the website.
 * The chosen form opens below them. /contact#join and /contact#business open
 * that form directly (used by the bio link page and shared links).
 */
export function ContactSwitch({ header, business, join }: { header: React.ReactNode; business: React.ReactNode; join: React.ReactNode }) {
  const [tab, setTab] = useState<"business" | "join">("business");
  const panel = useRef<HTMLDivElement>(null);
  const choose = (v: "business" | "join") => {
    setTab(v);
    // Bring the form into view (mainly for phones, where it opens below the buttons).
    requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  useEffect(() => {
    const open = () => {
      const h = window.location.hash.slice(1);
      if (h === "join" || h === "business") choose(h);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return (
    <>
      {header}
      <div className={t.workspace}>
        <div className={t.choices} role="group" aria-label="What would you like to do?">
          <button type="button" aria-pressed={tab === "business"} className={t.choice} onClick={() => choose("business")}>
            <span className={t.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3.5 6.5 8.5 7 8.5-7" />
              </svg>
            </span>
            <span className={t.text}>
              <b>Business email</b>
              <span>Enquiries, partnerships, events and media</span>
            </span>
            <span className={t.arrow} aria-hidden="true">
              →
            </span>
          </button>
          <button type="button" aria-pressed={tab === "join"} className={t.choice} onClick={() => choose("join")}>
            <span className={t.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="3" width="14" height="18" rx="2.5" />
                <circle cx="12" cy="10" r="3" />
                <path d="M8 17c.8-2 2.2-3 4-3s3.2 1 4 3" />
              </svg>
            </span>
            <span className={t.text}>
              <b>Get added to the website</b>
              <span>Players: send your details and photo for your player card</span>
            </span>
            <span className={t.arrow} aria-hidden="true">
              →
            </span>
          </button>
        </div>
      <div ref={panel} className={t.panel} data-open={tab ? "" : undefined}>
        {tab === "business" && business}
        {tab === "join" && join}
      </div>
      </div>
    </>
  );
}
