"use client";

import { setUrlFilters } from "@/components/ui/useUrlState";

/**
 * "See all N international players": opens the player directory on this page
 * with that level already selected (and any search cleared).
 */
export function SeeAll({ level, className, children }: { level: "international" | "national" | "state"; className: string; children: React.ReactNode }) {
  return (
    <a
      className={className}
      href={`/players?level=${level}#directory-title`}
      onClick={(e) => {
        e.preventDefault();
        setUrlFilters({ level, q: "", gender: "" });
        document.getElementById("directory-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {children}
    </a>
  );
}
