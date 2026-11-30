import Image from "next/image";
import Link from "next/link";
import s from "./LegendCard.module.css";

export type Level = "international" | "national" | "state";

export interface LegendPlayer {
  slug: string;
  name: string;
  photo?: string;
  district?: string;
  level: Level;
  medals: { gold?: number; silver?: number; bronze?: number };
  topSeven?: boolean;
}

export const LEVEL_LABEL: Record<Level, string> = { international: "International", national: "National", state: "State" };

const initialsOf = (name: string) => {
  const w = name.split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
};

/**
 * A player card, built to be light: one photo, text, and medals drawn with
 * plain CSS (no SVG per medal), so a page can hold hundreds of them. The
 * level is always written on the card and sets its edge colour. Hover only
 * lifts the card and moves the photo (transform), nothing is redrawn.
 *   variant "top": the larger, gold Top 7 card.
 */
export function LegendCard({ p, variant = "normal", sizes = "(max-width: 640px) 46vw, 240px", priority = false, link = true }: { p: LegendPlayer; variant?: "normal" | "top"; sizes?: string; priority?: boolean; /** false: a plain card (no profile page). */ link?: boolean }) {
  const words = p.name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : "";
  const total = (p.medals.gold ?? 0) + (p.medals.silver ?? 0) + (p.medals.bronze ?? 0);
  return (
    <Wrap href={`/players/${p.slug}`} link={link} className={s.card} data-level={p.level} data-variant={variant}>
      <span className={s.photo}>
        {p.photo ? <Image src={p.photo} alt="" fill sizes={sizes} priority={priority} /> : <span className={s.initials}>{initialsOf(p.name)}</span>}
        <span className={s.shade} aria-hidden="true" />
        <span className={s.level}>
          <i aria-hidden="true" />
          {LEVEL_LABEL[p.level]}
        </span>
        {variant === "top" && <span className={s.top}>Top 7</span>}
      </span>
      <span className={s.body}>
        <span className={s.name}>
          <span>{words.join(" ")}</span>
          {last && <span className={s.last}>{last}</span>}
        </span>
        <span className={s.meta}>{p.district ?? "Maharashtra"}</span>
        <span className={s.medals} aria-label={`${p.medals.gold ?? 0} gold, ${p.medals.silver ?? 0} silver, ${p.medals.bronze ?? 0} bronze`}>
          <span data-m="gold">{p.medals.gold ?? 0}</span>
          <span data-m="silver">{p.medals.silver ?? 0}</span>
          <span data-m="bronze">{p.medals.bronze ?? 0}</span>
          <b className="num">{total}</b>
        </span>
      </span>
    </Wrap>
  );
}

function Wrap({ link, href, children, ...rest }: { link: boolean; href: string; children: React.ReactNode; className: string; "data-level": string; "data-variant": string }) {
  return link ? (
    <Link href={href} {...rest}>
      {children}
    </Link>
  ) : (
    <div {...rest}>{children}</div>
  );
}
