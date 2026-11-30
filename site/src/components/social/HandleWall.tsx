import type { SocialPlatform } from "@/content/schema";
import { SocialIcon } from "@/components/ui/SocialIcon";
import s from "./HandleWall.module.css";

export interface WallItem {
  id: string;
  name: string;
  handle?: string;
  platform: SocialPlatform;
  finish?: string;
}

/**
 * The hero picture of the Social Media page: every account's handle in rows
 * that glide past (alternating directions), framed like a board. Each row is
 * one strip moved with `transform` (two copies for a seamless loop), so it
 * costs no layout or painting while it moves. Pauses on hover; still with
 * reduced motion.
 */
export function HandleWall({ items }: { items: WallItem[] }) {
  if (!items.length) return null;
  const rows = 3;
  // Spread the accounts over the rows, each row starting at a different place.
  const rowItems = Array.from({ length: rows }, (_, r) => [...items.slice((r * items.length) / rows), ...items.slice(0, (r * items.length) / rows)]);
  return (
    <div className={s.wall} aria-hidden="true">
      {rowItems.map((list, r) => (
        <div key={r} className={s.row} data-dir={r % 2 ? "right" : "left"} style={{ "--dur": `${28 + r * 6}s` } as React.CSSProperties}>
          <div className={s.strip}>
            {[0, 1].map((copy) => (
              <span key={copy} className={s.set}>
                {list.map((it) => (
                  <span key={`${copy}-${it.id}`} className={s.chip} data-finish={it.finish}>
                    <span className={s.icon}>
                      <SocialIcon platform={it.platform} size={15} />
                    </span>
                    <span className={s.text}>
                      <b>{it.handle ? `@${it.handle.replace(/^@/, "")}` : it.name}</b>
                      <span>{it.name}</span>
                    </span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ))}
      <span className={s.caption}>Every account, one community</span>
    </div>
  );
}
