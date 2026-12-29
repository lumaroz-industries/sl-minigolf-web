import type { ImageAsset, SocialPlatform } from "@/content/schema";
import { Avatar } from "./Avatar";
import s from "./Orbit.module.css";

export interface OrbitItem {
  id: string;
  name: string;
  handle?: string;
  platform: SocialPlatform;
  /** The account's colour (the same finish as its card). */
  finish?: string;
  portrait?: ImageAsset;
  /** A ready-made profile picture (show all of it). */
  whole?: boolean;
  /** A video channel: a play button for a planet. */
  channel?: boolean;
}

/** Closest to the sun: our own accounts, the founder, designer and design studio. */
const FAMILY = new Set(["emerald", "gold", "diamond", "studio"]);

/** The two orbits: radius (share of the system's width), seconds per turn, direction, where the first planet starts. */
const RINGS = [
  { r: 23, dur: 80, dir: "normal", start: -90 },
  { r: 41, dur: 130, dir: "reverse", start: -60 },
] as const;

/**
 * The hero picture of the Social Media page: a little solar system. The SL
 * mark is the sun; every account is a planet (photo, logo or platform icon) with
 * its @handle. Our own accounts, the founder and the designer circle close
 * in, along with the design studio; the federation, associations and video channel further out, the two
 * orbits turning slowly in opposite directions, a dashed belt between them.
 * Planets stay upright (each one turns back as its orbit turns). Only
 * `transform` moves, so it never costs layout or painting; it pauses on
 * hover and stands still with reduced motion. Decorative: the cards below
 * list the same accounts as links.
 */
export function Orbit({ items }: { items: OrbitItem[] }) {
  if (!items.length) return null;
  const inner = items.filter((it) => it.finish && FAMILY.has(it.finish));
  const outer = items.filter((it) => !inner.includes(it));
  const orbits = inner.length && outer.length ? [inner, outer] : [items.slice(0, Math.ceil(items.length / 3)), items.slice(Math.ceil(items.length / 3))];
  return (
    <div className={s.system} aria-hidden="true">
      <span className={s.stars} />
      <span className={s.belt} />
      {RINGS.map((ring, r) => (
        <span key={r} className={s.ring} data-ring={r} style={{ "--rad": `${ring.r}cqw`, "--dur": `${ring.dur}s`, "--dir": ring.dir } as React.CSSProperties}>
          <span className={s.track} />
          <span className={s.spin}>
            {orbits[r].map((it, i) => (
              <span key={it.id} className={s.slot} style={{ "--a": `${ring.start + (360 / orbits[r].length) * i}deg` } as React.CSSProperties}>
                <span className={s.upright}>
                  <span className={s.body}>
                    <span className={s.planet} data-finish={it.channel ? "youtube" : it.finish}>
                      {it.channel && !it.portrait ? (
                        <span className={s.play}>
                          <svg viewBox="0 0 24 24" width="22" height="22">
                            <path d="M9 7.5v9l7.5-4.5z" fill="currentColor" />
                          </svg>
                        </span>
                      ) : (
                        <Avatar name={it.name} portrait={it.portrait} whole={it.whole} placeholderPlatform={it.platform} ring={false} size="lg" />
                      )}
                    </span>
                    <span className={s.tag}>{it.handle ? `@${it.handle.replace(/^@/, "")}` : it.name}</span>
                  </span>
                </span>
              </span>
            ))}
          </span>
        </span>
      ))}
      <span className={s.sun}>
        <span className={s.corona} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/slmga-icon-dark.svg" alt="" width={92} height={31} />
      </span>
    </div>
  );
}
