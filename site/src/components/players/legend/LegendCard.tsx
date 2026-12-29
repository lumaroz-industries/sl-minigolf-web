import { IntentLink } from "@/components/ui/IntentLink";
import Image from "next/image";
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
/** The short code shown on the card's tag. */
export const LEVEL_CODE: Record<Level, string> = { international: "INT", national: "NAT", state: "ST" };

const initialsOf = (name: string) => {
  const w = name.split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
};

/**
 * A player card, built to be light: one photo, text, and medals drawn with
 * plain CSS (no SVG per medal), so a page can hold hundreds of them. The
 * total medal count sits top left like a rating; the level is a coloured tag
 * and sets the card's edge colour. Hover lifts the card, zooms the photo and
 * runs the level bar along the bottom (transform only).
 *   variant "top": the gold Top 7 card.
 */
export function LegendCard({ p, variant = "normal", sizes = "(max-width: 640px) 46vw, 240px", priority = false, link = true }: { p: LegendPlayer; variant?: "normal" | "top"; sizes?: string; priority?: boolean; /** false: a plain card (no profile page). */ link?: boolean }) {
  const words = p.name.trim().split(/\s+/);
  const last = words.pop();
  const total = (p.medals.gold ?? 0) + (p.medals.silver ?? 0) + (p.medals.bronze ?? 0);
  return (
    <Wrap href={`/players/${p.slug}`} link={link} className={s.card} data-level={p.level} data-variant={variant}>
      <span className={s.photo}>
        {p.photo ? <Image src={p.photo} alt="" fill sizes={sizes} priority={priority} /> : <span className={s.initials}>{initialsOf(p.name)}</span>}
        <span className={s.shade} aria-hidden="true" />
      </span>
      <span className={s.rating}>
        <b className="num">{total}</b>
        <small>{total === 1 ? "Medal" : "Medals"}</small>
      </span>
      <span className={s.tags}>
        <span className={s.level} title={LEVEL_LABEL[p.level]}>
          <span aria-hidden="true">{LEVEL_CODE[p.level]}</span>
          <span className="visually-hidden">{LEVEL_LABEL[p.level]}</span>
        </span>
        {(variant === "top" || p.topSeven) && <span className={s.top}>Top 7</span>}
      </span>
      <span className={s.body}>
        <span className={s.name}>
          {words.length > 0 && <span className={s.first}>{words.join(" ")}</span>}
          <span className={s.last}>{last}</span>
        </span>
        <span className={s.foot}>
          <span className={s.medals} aria-label={`${p.medals.gold ?? 0} gold, ${p.medals.silver ?? 0} silver, ${p.medals.bronze ?? 0} bronze`}>
            <span data-m="gold">{p.medals.gold ?? 0}</span>
            <span data-m="silver">{p.medals.silver ?? 0}</span>
            <span data-m="bronze">{p.medals.bronze ?? 0}</span>
          </span>
          <span className={s.meta}>{p.district ?? "Maharashtra"}</span>
        </span>
      </span>
    </Wrap>
  );
}

function Wrap({ link, href, children, ...rest }: { link: boolean; href: string; children: React.ReactNode; className: string; "data-level": string; "data-variant": string }) {
  return link ? (
    <IntentLink href={href} {...rest}>
      {children}
    </IntentLink>
  ) : (
    <div {...rest}>{children}</div>
  );
}
