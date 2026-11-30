"use client";

import { useEffect, useState } from "react";
import { LegendCard, type LegendPlayer } from "./LegendCard";

let pool: Promise<LegendPlayer[]> | null = null;
const loadPool = () => (pool ??= fetch("/players-pool.json").then((r) => (r.ok ? r.json() : [])).catch(() => []));

function pick(list: LegendPlayer[], exclude: string, n: number) {
  const a = list.filter((p) => p.slug !== exclude);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/**
 * Four players picked at random from the whole roster, fresh on every visit,
 * so browsing profiles never loops round the same few. The page ships a
 * starting set (so there is no empty gap), then swaps in a random one.
 */
export function MorePlayers({ initial, exclude, className }: { initial: LegendPlayer[]; exclude: string; className?: string }) {
  const [list, setList] = useState(initial);
  useEffect(() => {
    let live = true;
    loadPool().then((all) => {
      if (live && all.length > initial.length) setList(pick(all, exclude, initial.length));
    });
    return () => {
      live = false;
    };
  }, [exclude, initial.length]);
  return (
    <ul className={className}>
      {list.map((p) => (
        <li key={p.slug}>
          <LegendCard p={p} />
        </li>
      ))}
    </ul>
  );
}
