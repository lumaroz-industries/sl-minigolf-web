"use client";

import { useState } from "react";
import { LegendCard } from "./legend/LegendCard";
import d from "./District.module.css";

export interface DistrictPlayer {
  slug: string;
  name: string;
  initials: string;
  level: "international" | "national" | "state";
  photo?: string;
  medals: { gold?: number; silver?: number; bronze?: number };
}

const FILTERS = [
  { id: "all", label: "All players" },
  { id: "international", label: "International" },
  { id: "national", label: "National" },
  { id: "state", label: "State" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

/**
 * A district's players as small cards (photo, name, medals) with a level
 * filter. International and National players open their own page; State
 * players' cards don't link anywhere.
 */
export function DistrictPlayers({ players, district }: { players: DistrictPlayer[]; district: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const count = (f: Filter) => (f === "all" ? players.length : players.filter((p) => p.level === f).length);
  const shown = filter === "all" ? players : players.filter((p) => p.level === filter);

  return (
    <div className={d.players}>
      <div className={d.filters} role="group" aria-label="Show players by level">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={d.filter} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} disabled={f.id !== "all" && count(f.id) === 0}>
            {f.label}
            <span>{count(f.id)}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className={d.empty}>{players.length === 0 ? `${district}'s players will be added here soon.` : "No players at this level yet."}</p>
      ) : (
        <ul className={d.grid}>
          {shown.map((p) => (
            <li key={p.slug}>
              {/* State players have no profile page, so their cards don't link anywhere. */}
              <LegendCard p={{ slug: p.slug, name: p.name, photo: p.photo, district: district, level: p.level, medals: p.medals }} link={p.level !== "state"} sizes="(max-width: 640px) 46vw, 220px" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
